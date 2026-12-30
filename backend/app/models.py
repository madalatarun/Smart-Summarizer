from datetime import datetime, timezone
import uuid

from sqlalchemy import DateTime, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _uuid() -> str:
    return str(uuid.uuid4())


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)

    summaries: Mapped[list["SummaryRecord"]] = relationship(
        "SummaryRecord",
        back_populates="user",
        cascade="all, delete-orphan",
    )


class SummaryRecord(Base):
    __tablename__ = "summaries"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str | None] = mapped_column(
        String(36),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )
    client_id: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)

    source_type: Mapped[str] = mapped_column(String(20), nullable=False)  # youtube|url|text|pdf
    source_label: Mapped[str | None] = mapped_column(Text, nullable=True)  # URL or filename
    title: Mapped[str | None] = mapped_column(String(500), nullable=True)
    summary_length: Mapped[str] = mapped_column(String(20), nullable=False, default="medium")

    summary: Mapped[str] = mapped_column(Text, nullable=False)
    important_points: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    key_takeaways: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    keywords: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    timestamps: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    sections: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    definitions: Mapped[list] = mapped_column(JSON, nullable=False, default=list)

    original_word_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    summary_word_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    reading_time_minutes: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    original_reading_time_minutes: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    model_used: Mapped[str | None] = mapped_column(String(120), nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, index=True)

    user: Mapped[User | None] = relationship("User", back_populates="summaries")


class PasswordResetToken(Base):
    __tablename__ = "password_reset_tokens"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    token_hash: Mapped[str] = mapped_column(String(64), nullable=False, unique=True, index=True)
    code_hash: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    used_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
