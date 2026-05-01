from datetime import datetime
from typing import Optional
from pydantic import BaseModel, EmailStr


class WorkerCreate(BaseModel):
    name: str
    email: str
    phone: Optional[str] = None
    password: str
    worker_type: Optional[str] = None
    region: Optional[str] = None
    max_weekly_hours: Optional[int] = None


class WorkerUpdate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    worker_type: Optional[str] = None
    region: Optional[str] = None
    max_weekly_hours: Optional[int] = None
    active: Optional[bool] = None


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
