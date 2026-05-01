from datetime import datetime
from typing import Optional
from pydantic import BaseModel


class LocationCreate(BaseModel):
    program_id: Optional[int] = None
    name: str
    location_type: Optional[str] = None
    region: Optional[str] = None


class LocationUpdate(BaseModel):
    name: Optional[str] = None
    location_type: Optional[str] = None
    region: Optional[str] = None
    status: Optional[str] = None
    program_id: Optional[int] = None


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
