"""
Eligibility engine — determines which workers can see/request a given shift.

Run on:
  1. Shift publish  — builds shift_eligible_workers snapshot + sends notifications
  2. Shift request  — re-checks before accepting a worker's request
  3. Shift approval — re-checks before supervisor approval is finalized
"""
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy.orm import Session
from sqlalchemy import and_, exists

from app.models.worker import Worker
from app.models.certification import WorkerCertification
from app.models.shift import Shift, ShiftEligibleWorker, ShiftRequest
from app.models.notification import Notification


def _has_time_conflict(db: Session, worker_id: int, starts_at: datetime, ends_at: datetime, exclude_shift_id: int = None) -> bool:
    """True if worker has an approved shift overlapping the given time range."""
    q = db.query(ShiftRequest).join(Shift).filter(
        ShiftRequest.worker_id == worker_id,
        ShiftRequest.status == "approved",
        Shift.starts_at < ends_at,
        Shift.ends_at > starts_at,
        Shift.deleted_at.is_(None),
    )
    if exclude_shift_id:
        q = q.filter(Shift.id != exclude_shift_id)
    return q.first() is not None


def _holds_cert(db: Session, worker_id: int, certification_id: Optional[int], as_of: datetime) -> bool:
    """True if no cert required, or worker holds it and it hasn't expired by as_of."""
    if not certification_id:
        return True
    wc = db.query(WorkerCertification).filter(
        WorkerCertification.worker_id == worker_id,
        WorkerCertification.certification_id == certification_id,
        WorkerCertification.removed_at.is_(None),
    ).first()
    if not wc:
        return False
    if wc.expires_at and wc.expires_at < as_of:
        return False
    return True


def run_eligibility(db: Session, shift: Shift, required_certification_id: Optional[int] = None) -> list[Worker]:
    """
    Returns the list of eligible workers for a shift.
    Does NOT write to the database — callers decide what to do with the result.
    """
    workers = db.query(Worker).filter(
        Worker.organization_id == shift.organization_id,
        Worker.active.is_(True),
        Worker.deleted_at.is_(None),
    ).all()

    location = shift.location
    region = location.region if location else None

    eligible = []
    for w in workers:
        reasons = []

        # Region match (skip check if shift has no region requirement)
        if region:
            if w.region != region:
                continue
            reasons.append("region_match")

        # Worker type match
        if shift.required_worker_type:
            if w.worker_type != shift.required_worker_type:
                continue
            reasons.append("worker_type_match")

        # Certification check
        if not _holds_cert(db, w.id, required_certification_id, shift.starts_at):
            continue
        if required_certification_id:
            reasons.append("cert_match")

        # Conflict check
        if _has_time_conflict(db, w.id, shift.starts_at, shift.ends_at, exclude_shift_id=shift.id):
            continue
        reasons.append("no_conflict")

        w._eligibility_reason = ", ".join(reasons) if reasons else "basic_match"
        eligible.append(w)

    return eligible


def build_eligible_snapshot(db: Session, shift: Shift, required_certification_id: Optional[int] = None):
    """
    Called on publish. Writes shift_eligible_workers rows and creates notifications.
    """
    eligible_workers = run_eligibility(db, shift, required_certification_id)

    for w in eligible_workers:
        row = ShiftEligibleWorker(
            organization_id=shift.organization_id,
            shift_id=shift.id,
            worker_id=w.id,
            eligibility_reason=getattr(w, "_eligibility_reason", ""),
        )
        db.add(row)

        notif = Notification(
            organization_id=shift.organization_id,
            user_id=w.user_id,
            notification_type="new_open_shift",
            title="New Open Shift Available",
            message=f"A new shift is available at {shift.location.name if shift.location else 'your location'}.",
            related_shift_id=shift.id,
        )
        db.add(notif)

    return eligible_workers


def check_worker_eligible_now(db: Session, shift: Shift, worker: Worker, required_certification_id: Optional[int] = None) -> tuple[bool, str]:
    """
    Used on request and approval. Returns (is_eligible, reason_if_not).
    """
    if not worker.active or worker.deleted_at:
        return False, "Worker is no longer active"

    location = shift.location
    region = location.region if location else None
    if region and worker.region != region:
        return False, "Worker region does not match shift region"

    if shift.required_worker_type and worker.worker_type != shift.required_worker_type:
        return False, "Worker type does not match shift requirement"

    if not _holds_cert(db, worker.id, required_certification_id, shift.starts_at):
        return False, "Worker does not hold required certification or it has expired"

    if _has_time_conflict(db, worker.id, shift.starts_at, shift.ends_at, exclude_shift_id=shift.id):
        return False, "Worker has a conflicting approved shift during this time"

    return True, ""
