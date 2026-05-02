from datetime import datetime
from typing import Optional
from pydantic import BaseModel, field_validator


def normalize_optional_text(value: Optional[str]) -> Optional[str]:
    if value is None:
        return None
    normalized = value.strip()
    return normalized or None


class LocationCreate(BaseModel):
    program_id: Optional[int] = None
    name: str
    location_type: Optional[str] = None
    region: Optional[str] = None

    @field_validator("name", "location_type", "region", mode="before")
    @classmethod
    def strip_text(cls, value):
        return normalize_optional_text(value)


class LocationUpdate(BaseModel):
    name: Optional[str] = None
    location_type: Optional[str] = None
    region: Optional[str] = None
    status: Optional[str] = None
    program_id: Optional[int] = None

    @field_validator("name", "location_type", "region", "status", mode="before")
    @classmethod
    def strip_text(cls, value):
        return normalize_optional_text(value)


class LocationOut(BaseModel):
    id: int
    organization_id: int
    program_id: Optional[int]
    name: str
    location_type: Optional[str]
    region: Optional[str]
    status: str
    created_at: datetime

    model_config = {"from_attributes": True}
