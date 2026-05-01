from datetime import datetime
from typing import Optional
from pydantic import BaseModel


class ShiftRequestOut(BaseModel):
    id: int
    shift_id: int
    worker_id: int
    worker_name: str
    status: str
    requested_at: datetime
    approved_at: Optional[datetime]
    approved_by: Optional[int]

    model_config = {"from_attributes": True}


class ApproveRequestPayload(BaseModel):
    worker_id: int
