from datetime import datetime
from typing import Optional
from pydantic import BaseModel, model_validator


class ShiftCreate(BaseModel):
    location_id: int
    program_id: Optional[int] = None
    person_served_id: Optional[int] = None
    starts_at: datetime
    ends_at: datetime
    timezone: str = "America/New_York"
    required_worker_type: Optional[str] = None
    required_certification_id: Optional[int] = None

    @model_validator(mode="after")
    def validate_times(self):
        if self.ends_at <= self.starts_at:
            raise ValueError("ends_at must be after starts_at")
        return self


class ShiftUpdate(BaseModel):
    location_id: Optional[int] = None
    program_id: Optional[int] = None
    starts_at: Optional[datetime] = None
    ends_at: Optional[datetime] = None
    timezone: Optional[str] = None
    required_worker_type: Optional[str] = None
    required_certification_id: Optional[int] = None


class ShiftOut(BaseModel):
    id: int
    organization_id: int
    program_id: Optional[int]
    location_id: Optional[int]
    location_name: Optional[str]
    person_served_id: Optional[int]
    starts_at: datetime
    ends_at: datetime
    timezone: str
    status: str
    required_worker_type: Optional[str]
    posted_by: Optional[int]
    approved_worker_id: Optional[int]
    eligible_worker_count: int = 0
    request_count: int = 0
    created_at: datetime

    model_config = {"from_attributes": True}
