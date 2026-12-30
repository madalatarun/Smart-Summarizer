from functools import lru_cache
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables or backend/.env."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "SmartSummarizer API"
    app_version: str = "1.0.0"

    # Gemini AI
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"

    # Auth / Security
    jwt_secret_key: str = "dev-only-insecure-secret-change-in-production-32bytes"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 60 * 24 * 7  # 7 days

    # Database (SQLite by default; PostgreSQL works with no code changes)
    database_url: str = "sqlite:///./smartsummarizer.db"

    # CORS
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173,https://smart-summarizer-inky.vercel.app"
    frontend_url: str = "https://smart-summarizer-inky.vercel.app"

    # SMTP Email (required for forgot-password email delivery)
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_username: str = ""
    smtp_password: str = ""
    smtp_from_email: str = ""
    smtp_use_tls: bool = True

    # Extraction & safety limits
    max_pdf_size_mb: int = 20
    max_pdf_pages: int = 150
    max_text_chars: int = 120000
    max_url_fetch_seconds: int = 20

    @property
    def cors_origin_list(self) -> List[str]:
        origins = [o.strip().rstrip("/") for o in self.cors_origins.split(",") if o.strip()]
        # Always allow the deployed first-party frontend even if a stale CORS_ORIGINS env var is set
        trusted = ["https://smart-summarizer-inky.vercel.app"]
        for origin in trusted:
            if origin not in origins:
                origins.append(origin)
        return origins

    @property
    def gemini_configured(self) -> bool:
        key = self.gemini_api_key.strip()
        return bool(key) and key != "your_gemini_api_key_here"

    @property
    def smtp_configured(self) -> bool:
        return bool(
            self.smtp_host.strip()
            and self.smtp_username.strip()
            and self.smtp_password.strip()
            and (self.smtp_from_email.strip() or self.smtp_username.strip())
        )


@lru_cache
def get_settings() -> Settings:
    return Settings()
