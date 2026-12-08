from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class LeadCreate(BaseModel):
    name: str
    email: EmailStr
    company: str | None = None
    phone: str | None = None

    source: str | None = None

    stage: str = "new"

    response: str | None = None

    follow_up_reason: str | None = None

    contact_attempts: int = 0

    last_contacted_at: datetime | None = None

    next_follow_up_at: datetime | None = None

    notes: str | None = None

    marketing_email_opt_in: bool = False

    marketing_sms_opt_in: bool = False

class WebsiteEnquiry(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    name: str = Field(min_length=1, max_length=150)
    email: EmailStr = Field(max_length=255)
    company: str | None = Field(default=None, max_length=150)
    phone: str = Field(pattern=r"^[0-9+\- ()]{10,20}$")
    service: str = Field(min_length=1, max_length=150)
    message: str = Field(min_length=20, max_length=10000)
