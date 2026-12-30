from datetime import datetime, timedelta, timezone
import hashlib
import hmac
import secrets
from urllib.parse import quote

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.auth import create_access_token, get_current_user, hash_password, verify_password
from app.config import Settings, get_settings
from app.database import get_db
from app.models import PasswordResetToken, User
from app.schemas import (
    AuthTokenResponse,
    ForgotPasswordRequest,
    MessageResponse,
    ResetPasswordRequest,
    UserLoginRequest,
    UserRegisterRequest,
    UserResponse,
)
from app.services.email_service import EmailDeliveryError, send_password_reset_email

router = APIRouter(prefix="/api/auth", tags=["Authentication"])

RESET_TOKEN_TTL_MINUTES = 15


def _sha256(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def _as_utc(dt: datetime) -> datetime:
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt


@router.post("/register", response_model=AuthTokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: UserRegisterRequest, db: Session = Depends(get_db)):
    email = payload.email.lower().strip()
    existing = db.query(User).filter(User.email == email).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists. Please sign in instead.",
        )

    user = User(
        name=payload.name,
        email=email,
        password_hash=hash_password(payload.password),
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token(user.id, user.email)
    return AuthTokenResponse(access_token=token, user=UserResponse.model_validate(user))


@router.post("/login", response_model=AuthTokenResponse)
def login(payload: UserLoginRequest, db: Session = Depends(get_db)):
    email = payload.email.lower().strip()
    user = db.query(User).filter(User.email == email).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    token = create_access_token(user.id, user.email)
    return AuthTokenResponse(access_token=token, user=UserResponse.model_validate(user))


@router.post("/forgot-password", response_model=MessageResponse)
def forgot_password(
    payload: ForgotPasswordRequest,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    if not settings.smtp_configured:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Password reset email service is not configured on the server yet. "
                "Please set SMTP_HOST, SMTP_USERNAME, SMTP_PASSWORD, and SMTP_FROM_EMAIL."
            ),
        )

    email = payload.email.lower().strip()
    generic_msg = (
        "If an account exists with that email, a 6-digit reset code and reset link have been sent."
    )

    user = db.query(User).filter(User.email == email).first()
    if not user:
        return MessageResponse(message=generic_msg)

    now = datetime.now(timezone.utc)
    # Invalidate any previously issued unused reset tokens for this user
    (
        db.query(PasswordResetToken)
        .filter(PasswordResetToken.user_id == user.id, PasswordResetToken.used_at.is_(None))
        .update({"used_at": now}, synchronize_session=False)
    )

    raw_token = secrets.token_urlsafe(32)
    reset_code = f"{secrets.randbelow(1_000_000):06d}"

    reset_entry = PasswordResetToken(
        user_id=user.id,
        token_hash=_sha256(raw_token),
        code_hash=_sha256(reset_code),
        expires_at=now + timedelta(minutes=RESET_TOKEN_TTL_MINUTES),
    )
    db.add(reset_entry)
    db.commit()

    base_url = settings.frontend_url.strip().rstrip("/")
    reset_link = f"{base_url}/?reset_token={quote(raw_token)}"

    try:
        send_password_reset_email(
            settings=settings,
            to_email=user.email,
            user_name=user.name,
            reset_code=reset_code,
            reset_link=reset_link,
        )
    except EmailDeliveryError as exc:
        # Remove unusable token if email delivery failed
        db.delete(reset_entry)
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Could not send the password reset email right now. Please try again later.",
        ) from exc

    return MessageResponse(message=generic_msg)


@router.post("/reset-password", response_model=MessageResponse)
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    now = datetime.now(timezone.utc)
    token_record: PasswordResetToken | None = None
    user: User | None = None

    if payload.token and payload.token.strip():
        token_hash = _sha256(payload.token.strip())
        token_record = (
            db.query(PasswordResetToken)
            .filter(
                PasswordResetToken.token_hash == token_hash,
                PasswordResetToken.used_at.is_(None),
            )
            .first()
        )
        if not token_record or _as_utc(token_record.expires_at) <= now:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="This password reset link is invalid or has expired. Please request a new one.",
            )
        user = db.query(User).filter(User.id == token_record.user_id).first()
    elif payload.email and payload.code and payload.code.strip():
        email = payload.email.lower().strip()
        user = db.query(User).filter(User.email == email).first()
        if not user:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid or expired reset code. Please request a new one.",
            )
        code_hash = _sha256(payload.code.strip())
        candidates = (
            db.query(PasswordResetToken)
            .filter(
                PasswordResetToken.user_id == user.id,
                PasswordResetToken.used_at.is_(None),
            )
            .order_by(PasswordResetToken.created_at.desc())
            .all()
        )
        for cand in candidates:
            if _as_utc(cand.expires_at) > now and hmac.compare_digest(cand.code_hash, code_hash):
                token_record = cand
                break
        if not token_record:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid or expired reset code. Please request a new one.",
            )
    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please provide your email and 6-digit reset code, or open the link sent to your email.",
        )

    if not user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Account not found for this reset request.",
        )

    user.password_hash = hash_password(payload.new_password)
    # Mark all active reset tokens for this user as used
    (
        db.query(PasswordResetToken)
        .filter(PasswordResetToken.user_id == user.id, PasswordResetToken.used_at.is_(None))
        .update({"used_at": now}, synchronize_session=False)
    )
    db.commit()

    return MessageResponse(message="Password reset successfully! Please log in with your new password.")


@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)):
    return UserResponse.model_validate(current_user)
