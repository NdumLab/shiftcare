from datetime import datetime
from typing import Optional
from pydantic import BaseModel


class NotificationOut(BaseModel):
    id: int
    organization_id: int
    user_id: int
    notification_type: str
    title: str
    message: Optional[str]
    related_shift_id: Optional[int]
    read_at: Optional[datetime]
    created_at: datetime

    model_config = {"from_attributes": True}


class NotificationBadge(BaseModel):
    unread_count: int
