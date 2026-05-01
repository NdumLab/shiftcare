from datetime import datetime
from typing import Optional
from pydantic import BaseModel


class ProgramCreate(BaseModel):
    name: str
    care_model_type: Optional[str] = None


class ProgramUpdate(BaseModel):
    name: Optional[str] = None
    care_model_type: Optional[str] = None
    status: Optional[str] = None


class ProgramOut(BaseModel):
    id: int
    organization_id: int
    name: str
    care_model_type: Optional[str]
    status: str
    created_at: datetime

    model_config = {"from_attributes": True}
