from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, EmailStr, Field, field_validator


Category = Literal["3M", "5KM", "10KM"]
Gender = Literal["Male", "Female", "Other"]


class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=1, max_length=200)
    role: Literal["admin", "volunteer"]


class ParticipantImport(BaseModel):
    uid: str = Field(min_length=1, max_length=80)
    email: EmailStr
    name: str = Field(min_length=1, max_length=160)
    category: Category
    gender: Gender

    @field_validator("uid", "name", mode="before")
    @classmethod
    def trim_text(cls, value: str) -> str:
        return value.strip() if isinstance(value, str) else value


class CheckInRequest(BaseModel):
    email: EmailStr
    stage: Literal["checkin", "finish"] = "checkin"


class ParticipantResponse(BaseModel):
    uid: str
    email: str
    name: str
    category: Category
    gender: Gender
    checked_in_at: Optional[datetime] = None
    finished_at: Optional[datetime] = None


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: Literal["admin", "volunteer"]
    username: str
