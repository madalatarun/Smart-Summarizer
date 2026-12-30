from datetime import datetime
from typing import List, Literal, Optional

from pydantic import BaseModel, EmailStr, Field, field_validator

SourceType = Literal["youtube", "url", "text", "pdf"]
SummaryLength = Literal["short", "medium", "detailed"]


class TimestampItem(BaseModel):
    time: str = Field(..., description="Formatted timestamp e.g. 02:15")
    seconds: int = Field(0, ge=0)
    topic: str = Field(..., description="Brief description of what is discussed")


class SectionSummaryItem(BaseModel):
    heading: str
    summary: str
    key_points: List[str] = Field(default_factory=list)


class DefinitionItem(BaseModel):
    term: str
    definition: str


# --- Summarization Requests ---

class YouTubeSummarizeRequest(BaseModel):
    url: str = Field(..., min_length=10, max_length=500)
    length: SummaryLength = "medium"

    @field_validator("url")
    @classmethod
    def strip_url(cls, v: str) -> str:
        return v.strip()


class UrlSummarizeRequest(BaseModel):
    url: str = Field(..., min_length=8, max_length=2000)
    length: SummaryLength = "medium"

    @field_validator("url")
    @classmethod
    def strip_url(cls, v: str) -> str:
        return v.strip()


class TextSummarizeRequest(BaseModel):
    text: str = Field(..., min_length=30, max_length=120000)
    title: Optional[str] = Field(default=None, max_length=250)
    length: SummaryLength = "medium"

    @field_validator("text")
    @classmethod
    def strip_text(cls, v: str) -> str:
        cleaned = v.strip()
        if len(cleaned) < 30:
            raise ValueError("Please provide at least 30 characters of text to summarize.")
        return cleaned


# --- Summary Response ---

class SummaryResponse(BaseModel):
    id: str
    source_type: SourceType
    source_label: Optional[str] = None
    title: Optional[str] = None
    summary_length: SummaryLength
    summary: str
    important_points: List[str] = Field(default_factory=list)
    key_takeaways: List[str] = Field(default_factory=list)
    keywords: List[str] = Field(default_factory=list)
    timestamps: List[TimestampItem] = Field(default_factory=list)
    sections: List[SectionSummaryItem] = Field(default_factory=list)
    definitions: List[DefinitionItem] = Field(default_factory=list)
    original_word_count: int = 0
    summary_word_count: int = 0
    reading_time_minutes: int = 1
    original_reading_time_minutes: int = 1
    time_saved_percent: int = 0
    model_used: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class ExportRequest(BaseModel):
    title: Optional[str] = "SmartSummarizer Summary"
    source_type: SourceType = "text"
    source_label: Optional[str] = None
    summary_length: SummaryLength = "medium"
    summary: str = Field(..., min_length=1)
    important_points: List[str] = Field(default_factory=list)
    key_takeaways: List[str] = Field(default_factory=list)
    keywords: List[str] = Field(default_factory=list)
    timestamps: List[TimestampItem] = Field(default_factory=list)
    sections: List[SectionSummaryItem] = Field(default_factory=list)
    definitions: List[DefinitionItem] = Field(default_factory=list)
    reading_time_minutes: int = 1


# --- Auth ---

class UserRegisterRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)

    @field_validator("name")
    @classmethod
    def clean_name(cls, v: str) -> str:
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("Name must be at least 2 characters long.")
        return cleaned


class UserLoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    email: Optional[EmailStr] = None
    token: Optional[str] = Field(default=None, max_length=256)
    code: Optional[str] = Field(default=None, max_length=12)
    new_password: str = Field(..., min_length=8, max_length=128)


class MessageResponse(BaseModel):
    message: str


class UserResponse(BaseModel):
    id: str
    name: str
    email: EmailStr
    created_at: datetime

    model_config = {"from_attributes": True}


class AuthTokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class HistoryListResponse(BaseModel):
    items: List[SummaryResponse]
    total: int


class HealthResponse(BaseModel):
    status: str
    version: str
    gemini_configured: bool
    gemini_model: str
    database_dialect: str
