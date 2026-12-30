import smtplib
import ssl
from email.message import EmailMessage

from app.config import Settings


class EmailDeliveryError(Exception):
    """Raised when an outgoing email cannot be sent."""


def send_password_reset_email(
    settings: Settings,
    to_email: str,
    user_name: str,
    reset_code: str,
    reset_link: str,
) -> None:
    """Send a password reset email containing both a 6-digit code and a clickable reset link."""
    if not settings.smtp_configured:
        raise EmailDeliveryError("SMTP email service is not configured.")

    sender = settings.smtp_from_email.strip() or settings.smtp_username.strip()
    display_name = (user_name or "there").strip()

    msg = EmailMessage()
    msg["Subject"] = "Reset your SmartSummarizer password"
    msg["From"] = f"SmartSummarizer <{sender}>"
    msg["To"] = to_email

    plain_body = (
        f"Hi {display_name},\n\n"
        "We received a request to reset your SmartSummarizer password.\n\n"
        f"Your 6-digit reset code: {reset_code}\n\n"
        f"Or reset directly using this link:\n{reset_link}\n\n"
        "This code and link expire in 15 minutes.\n"
        "If you did not request a password reset, you can safely ignore this email.\n"
    )
    html_body = f"""
    <div style="font-family:Inter,Segoe UI,Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#f7faff;border-radius:16px;color:#0f172a;">
      <div style="background:#ffffff;border:1px solid #dbeafe;border-radius:16px;padding:28px;">
        <h2 style="margin:0 0 8px;color:#2563eb;font-size:20px;">SmartSummarizer</h2>
        <p style="margin:0 0 16px;font-size:15px;">Hi {display_name},</p>
        <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#334155;">
          We received a request to reset your password. Enter the verification code below on the
          Reset Password screen, or click the button to continue directly:
        </p>
        <div style="text-align:center;margin:20px 0;padding:14px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:12px;">
          <span style="font-size:28px;font-weight:700;letter-spacing:6px;color:#1d4ed8;">{reset_code}</span>
        </div>
        <div style="text-align:center;margin:22px 0;">
          <a href="{reset_link}" style="display:inline-block;padding:12px 24px;background:#2563eb;color:#ffffff;text-decoration:none;border-radius:10px;font-weight:600;font-size:14px;">
            Reset Password
          </a>
        </div>
        <p style="margin:18px 0 0;font-size:12px;color:#64748b;line-height:1.5;">
          This code and link expire in <strong>15 minutes</strong>. If you did not request this,
          you can safely ignore this email.
        </p>
      </div>
    </div>
    """

    msg.set_content(plain_body)
    msg.add_alternative(html_body, subtype="html")

    try:
        context = ssl.create_default_context()
        if settings.smtp_port == 465 and not settings.smtp_use_tls:
            with smtplib.SMTP_SSL(settings.smtp_host.strip(), settings.smtp_port, context=context, timeout=15) as server:
                server.login(settings.smtp_username.strip(), settings.smtp_password)
                server.send_message(msg)
        else:
            with smtplib.SMTP(settings.smtp_host.strip(), settings.smtp_port, timeout=15) as server:
                if settings.smtp_use_tls:
                    server.starttls(context=context)
                server.login(settings.smtp_username.strip(), settings.smtp_password)
                server.send_message(msg)
    except Exception as exc:
        raise EmailDeliveryError(f"Could not deliver password reset email ({type(exc).__name__}).") from exc
