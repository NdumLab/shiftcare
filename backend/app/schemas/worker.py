from datetime import datetime
from typing import Optional
from pydantic import BaseModel, EmailStr, field_validator


def normalize_optional_text(value: Optional[str]) -> Optional[str]:
    if value is None:
        return None
    normalized = value.strip()
    return normalized or None


class WorkerCreate(BaseModel):
    name: str
    email: str
    phone: Optional[str] = None
    password: str
    worker_type: Optional[str] = None
    region: Optional[str] = None
    max_weekly_hours: Optional[int] = None

    @field_validator("name", "phone", "worker_type", "region", mode="before")
    @classmethod
    def strip_text(cls, value):
        return normalize_optional_text(value)


class WorkerUpdate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    worker_type: Optional[str] = None
    region: Optional[str] = None
    max_weekly_hours: Optional[int] = None
    active: Optional[bool] = None

    @field_validator("name", "phone", "worker_type", "region", mode="before")
    @classmethod
    def strip_text(cls, value):
        return normalize_optional_text(value)


class CertificationAssign(BaseModel):
    certification_id: int
    expires_at: Optional[datetime] = None


class WorkerCertOut(BaseModel):
    id: int
    certification_id: int
    certification_name: str
    expires_at: Optional[datetime]

    model_config = {"from_attributes": True}


class WorkerOut(BaseModel):
    id: int
    user_id: int
    organization_id: int
    name: str
    email: str
    phone: Optional[str]
    worker_type: Optional[str]
    region: Optional[str]
    max_weekly_hours: Optional[int]
    active: bool
    certifications: list[WorkerCertOut] = []

    model_config = {"from_attributes": True}
