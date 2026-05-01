from __future__ import annotations
from datetime import datetime, timezone, timedelta
from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import get_db, get_current_user, require_supervisor, require_admin
from app.models.shift import Shift, ShiftRequest
from app.models.location import Location
from app.models.worker import Worker
from app.models.certification import WorkerCertification
from app.models.audit_log import AuditLog
from app.models.user import User
from app.schemas.report import (
    SupervisorReport, ShiftsByLocationItem,
    AdminReport, WorkerCertStatusItem,
    AuditLogPage, AuditLogItem,
)

router = APIRouter(prefix="/api/reports", tags=["reports"])


def _week_bounds() -> tuple[datetime, datetime]:
    now = datetime.now(timezone.utc)
    start = now - timedelta(days=now.weekday())
    week_start = start.replace(hour=0, minute=0, second=0, microsecond=0)
    week_end = week_start + timedelta(days=7)
    return week_start, week_end


@router.get("/supervisor", response_model=SupervisorReport)
def supervisor_report(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_supervisor),
):
    org_id = current_user.organization_id
    week_start, week_end = _week_bounds()

    open_shifts = db.query(Shift).filter(
        Shift.organization_id == org_id,
        Shift.status == "open",
        Shift.deleted_at.is_(None),
    ).count()

    filled_this_week = db.query(Shift).filter(
        Shift.organization_id == org_id,
        Shift.status == "filled",
        Shift.deleted_at.is_(None),
        Shift.starts_at >= week_start,
        Shift.starts_at < week_end,
    ).count()

    unfilled_this_week = db.query(Shift).filter(
        Shift.organization_id == org_id,
        Shift.status == "open",
        Shift.deleted_at.is_(None),
        Shift.starts_at >= week_start,
        Shift.starts_at < week_end,
    ).count()

    # Average time to fill: from shift created_at to request approved_at
    filled_shifts = db.query(Shift).filter(
        Shift.organization_id == org_id,
        Shift.status == "filled",
        Shift.deleted_at.is_(None),
    ).all()

    fill_times: list[float] = []
    for s in filled_shifts:
        approved_req = db.query(ShiftRequest).filter(
            ShiftRequest.shift_id == s.id,
            ShiftRequest.status == "approved",
        ).first()
        if approved_req and approved_req.approved_at:
            delta = approved_req.approved_at - s.created_at
            fill_times.append(delta.total_seconds() / 3600)

    avg_hours = sum(fill_times) / len(fill_times) if fill_times else None

    # Shifts by location
    locations = db.query(Location).filter(
        Location.organization_id == org_id,
        Location.deleted_at.is_(None),
    ).all()

    by_location: list[ShiftsByLocationItem] = []
    for loc in locations:
        base = db.query(Shift).filter(
            Shift.organization_id == org_id,
            Shift.location_id == loc.id,
            Shift.deleted_at.is_(None),
        )
        by_location.append(ShiftsByLocationItem(
            location_id=loc.id,
            location_name=loc.name,
            total=base.count(),
            filled=base.filter(Shift.status == "filled").count(),
            open=base.filter(Shift.status == "open").count(),
            cancelled=base.filter(Shift.status == "cancelled").count(),
        ))

    return SupervisorReport(
        open_shifts=open_shifts,
        filled_this_week=filled_this_week,
        unfilled_this_week=unfilled_this_week,
        avg_hours_to_fill=round(avg_hours, 2) if avg_hours is not None else None,
        shifts_by_location=by_location,
    )


@router.get("/admin/workers", response_model=AdminReport)
def admin_worker_report(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    org_id = current_user.organization_id
    now = datetime.now(timezone.utc)

    workers = db.query(Worker).filter(
        Worker.organization_id == org_id,
        Worker.deleted_at.is_(None),
    ).all()

    items: list[WorkerCertStatusItem] = []
    for w in workers:
        certs = db.query(WorkerCertification).filter(
            WorkerCertification.worker_id == w.id,
        ).all()
        total = len(certs)
        expired = sum(1 for c in certs if c.expires_at and c.expires_at < now)
        items.append(WorkerCertStatusItem(
            worker_id=w.id,
            worker_name=w.user.name,
            email=w.user.email,
            active=w.active,
            total_certs=total,
            expired_certs=expired,
            valid_certs=total - expired,
        ))

    return AdminReport(worker_cert_status=items)


@router.get("/admin/audit", response_model=AuditLogPage)
def audit_log(
    action: Optional[str] = Query(None),
    actor_user_id: Optional[int] = Query(None),
    date_from: Optional[datetime] = Query(None),
    date_to: Optional[datetime] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    org_id = current_user.organization_id
    q = db.query(AuditLog).filter(AuditLog.organization_id == org_id)

    if action:
        q = q.filter(AuditLog.action == action)
    if actor_user_id:
        q = q.filter(AuditLog.actor_user_id == actor_user_id)
    if date_from:
        q = q.filter(AuditLog.created_at >= date_from)
    if date_to:
        q = q.filter(AuditLog.created_at <= date_to)

    total = q.count()
    logs = q.order_by(AuditLog.created_at.desc()).offset((page - 1) * page_size).limit(page_size).all()

    actor_cache: dict[int, str] = {}

    def actor_name(user_id: Optional[int]) -> Optional[str]:
        if user_id is None:
            return None
        if user_id not in actor_cache:
            u = db.query(User).filter(User.id == user_id).first()
            actor_cache[user_id] = u.name if u else f"user#{user_id}"
        return actor_cache[user_id]

    items = [
        AuditLogItem(
            id=log.id,
            actor_user_id=log.actor_user_id,
            actor_name=actor_name(log.actor_user_id),
            action=log.action,
            entity_type=log.entity_type,
            entity_id=log.entity_id,
            log_metadata=log.log_metadata,
            created_at=log.created_at,
        )
        for log in logs
    ]

    return AuditLogPage(items=items, total=total, page=page, page_size=page_size)
