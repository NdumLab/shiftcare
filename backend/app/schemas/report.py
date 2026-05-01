from datetime import datetime
from typing import Optional
from pydantic import BaseModel


class ShiftsByLocationItem(BaseModel):
    location_id: Optional[int]
    location_name: Optional[str]
    total: int
    filled: int
    open: int
    cancelled: int


class SupervisorReport(BaseModel):
    open_shifts: int
    filled_this_week: int
    unfilled_this_week: int
    avg_hours_to_fill: Optional[float]
    shifts_by_location: list[ShiftsByLocationItem]


class WorkerCertStatusItem(BaseModel):
    worker_id: int
    worker_name: str
    email: str
    active: bool
    total_certs: int
    expired_certs: int
    valid_certs: int


class AuditLogItem(BaseModel):
    id: int
    actor_user_id: Optional[int]
    actor_name: Optional[str]
    action: str
    entity_type: Optional[str]
    entity_id: Optional[int]
    log_metadata: Optional[dict]
    created_at: datetime

    model_config = {"from_attributes": True}


class AdminReport(BaseModel):
    worker_cert_status: list[WorkerCertStatusItem]


class AuditLogPage(BaseModel):
    items: list[AuditLogItem]
    total: int
    page: int
    page_size: int
