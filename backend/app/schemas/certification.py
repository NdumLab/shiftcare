from datetime import datetime
from typing import Optional
from pydantic import BaseModel


class CertificationCreate(BaseModel):
    name: str
    expiration_required: bool = False


class CertificationUpdate(BaseModel):
    name: Optional[str] = None
    expiration_required: Optional[bool] = None


class CertificationOut(BaseModel):
    id: int
    organization_id: int
    name: str
    expiration_required: bool
    created_at: datetime

    model_config = {"from_attributes": True}
