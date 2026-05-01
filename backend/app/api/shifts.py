from __future__ import annotations
from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import exists, select
from sqlalchemy.orm import Session

from app.api.deps import get_db, get_current_user, require_supervisor
from app.models.shift import Shift, ShiftRequirement, ShiftEligibleWorker, ShiftRequest
from app.models.notification import Notification
from app.models.user import User
from app.models.worker import Worker
from app.schemas.shift import ShiftCreate, ShiftUpdate, ShiftOut
from app.schemas.shift_request import ShiftRequestOut, ApproveRequestPayload
from app.services.audit import log_action
from app.services.eligibility import build_eligible_snapshot, check_worker_eligible_now

router = APIRouter(prefix="/api/shifts", tags=["shifts"])


def _get_shift(shift_id: int, org_id: int, db: Session) -> Shift:
    s = db.query(Shift).filter(
        Shift.id == shift_id,
        Shift.organization_id == org_id,
        Shift.deleted_at.is_(None),
    ).first()
    if not s:
        raise HTTPException(status_code=404, detail="Shift not found")
    return s


def _build_out(shift: Shift, db: Session) -> ShiftOut:
    eligible_count = db.query(ShiftEligibleWorker).filter(
        ShiftEligibleWorker.shift_id == shift.id
    ).count()
    request_count = db.query(ShiftRequest).filter(
        ShiftRequest.shift_id == shift.id,
        ShiftRequest.status == "requested",
    ).count()
    return ShiftOut(
        id=shift.id,
        organization_id=shift.organization_id,
        program_id=shift.program_id,
        location_id=shift.location_id,
        location_name=shift.location.name if shift.location else None,
        person_served_id=shift.person_served_id,
        starts_at=shift.starts_at,
        ends_at=shift.ends_at,
        timezone=shift.timezone,
        status=shift.status,
        required_worker_type=shift.required_worker_type,
        posted_by=shift.posted_by,
        approved_worker_id=shift.approved_worker_id,
        eligible_worker_count=eligible_count,
        request_count=request_count,
        created_at=shift.created_at,
    )


def _get_required_cert_id(shift: Shift) -> Optional[int]:
    for req in shift.requirements:
        if req.requirement_type == "certification":
            return int(req.requirement_value)
    return None


@router.post("", response_model=ShiftOut, status_code=status.HTTP_201_CREATED)
def create_shift(
    payload: ShiftCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_supervisor),
):
    shift = Shift(
        organization_id=current_user.organization_id,
        program_id=payload.program_id,
        location_id=payload.location_id,
        person_served_id=payload.person_served_id,
        starts_at=payload.starts_at,
        ends_at=payload.ends_at,
        timezone=payload.timezone,
        status="draft",
        required_worker_type=payload.required_worker_type,
        posted_by=current_user.id,
    )
    db.add(shift)
    db.flush()

    if payload.required_certification_id:
        db.add(ShiftRequirement(
            shift_id=shift.id,
            requirement_type="certification",
            requirement_value=str(payload.required_certification_id),
        ))

    log_action(db, current_user.organization_id, current_user.id,
               "shift_posted", "shift", shift.id,
               {"program_id": payload.program_id, "location_id": payload.location_id,
                "starts_at": payload.starts_at.isoformat(), "ends_at": payload.ends_at.isoformat()})
    db.commit()
    db.refresh(shift)
    return _build_out(shift, db)


@router.get("", response_model=list[ShiftOut])
def list_all_shifts(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_supervisor),
    status: Optional[str] = None,
    skip: int = 0,
    limit: int = 100,
):
    """Supervisors/admins see all non-deleted shifts for their org."""
    q = db.query(Shift).filter(
        Shift.organization_id == current_user.organization_id,
        Shift.deleted_at.is_(None),
    )
    if status:
        q = q.filter(Shift.status == status)
    shifts = q.order_by(Shift.starts_at.desc()).offset(skip).limit(min(limit, 500)).all()
    return [_build_out(s, db) for s in shifts]


@router.post("/expire-past", status_code=200)
def expire_past_shifts(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_supervisor),
):
    """Mark open/draft shifts whose end time has passed as 'expired'."""
    now = datetime.now(timezone.utc)
    expired = db.query(Shift).filter(
        Shift.organization_id == current_user.organization_id,
        Shift.status.in_(["open", "draft"]),
        Shift.ends_at < now,
        Shift.deleted_at.is_(None),
    ).all()
    for s in expired:
        s.status = "expired"
    db.commit()
    return {"expired_count": len(expired)}


@router.get("/open", response_model=list[ShiftOut])
def list_open_shifts(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Workers see only shifts they are eligible for. Supervisors/admins see all open shifts."""
    if current_user.role == "worker":
        worker = db.query(Worker).filter(
            Worker.user_id == current_user.id,
            Worker.organization_id == current_user.organization_id,
        ).first()
        if not worker:
            return []
        eligible_shift_ids = select(ShiftEligibleWorker.shift_id).filter(
            ShiftEligibleWorker.worker_id == worker.id
        )
        shifts = db.query(Shift).filter(
            Shift.id.in_(eligible_shift_ids),
            Shift.status == "open",
            Shift.deleted_at.is_(None),
            ~exists().where(
                ShiftRequest.shift_id == Shift.id,
                ShiftRequest.worker_id == worker.id,
                ShiftRequest.status.in_(["requested", "approved"]),
            ),
        ).all()
    else:
        shifts = db.query(Shift).filter(
            Shift.organization_id == current_user.organization_id,
            Shift.status == "open",
            Shift.deleted_at.is_(None),
        ).all()
    return [_build_out(s, db) for s in shifts]


@router.get("/my-requests", response_model=list[ShiftRequestOut])
def list_my_requests(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Worker: get all of their own shift requests."""
    if current_user.role != "worker":
        raise HTTPException(status_code=403, detail="Only workers can view their own requests")
    worker = _get_worker_for_user(current_user, db)
    requests = db.query(ShiftRequest).filter(
        ShiftRequest.worker_id == worker.id,
    ).order_by(ShiftRequest.requested_at.desc()).all()
    return [
        ShiftRequestOut(
            id=r.id, shift_id=r.shift_id, worker_id=r.worker_id,
            worker_name=worker.user.name, status=r.status,
            requested_at=r.requested_at, approved_at=r.approved_at,
            approved_by=r.approved_by,
        )
        for r in requests
    ]


@router.get("/{shift_id}", response_model=ShiftOut)
def get_shift(
    shift_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    shift = _get_shift(shift_id, current_user.organization_id, db)
    return _build_out(shift, db)


@router.patch("/{shift_id}", response_model=ShiftOut)
def update_shift(
    shift_id: int,
    payload: ShiftUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_supervisor),
):
    shift = _get_shift(shift_id, current_user.organization_id, db)
    if shift.status not in ("draft", "open"):
        raise HTTPException(status_code=400, detail=f"Cannot edit a shift with status '{shift.status}'")

    changes = {}
    for field, value in payload.model_dump(exclude_unset=True).items():
        if field == "required_certification_id":
            continue
        changes[field] = {"old": getattr(shift, field, None), "new": value}
        setattr(shift, field, value)

    if payload.required_certification_id is not None:
        db.query(ShiftRequirement).filter(
            ShiftRequirement.shift_id == shift.id,
            ShiftRequirement.requirement_type == "certification",
        ).delete()
        if payload.required_certification_id:
            db.add(ShiftRequirement(
                shift_id=shift.id,
                requirement_type="certification",
                requirement_value=str(payload.required_certification_id),
            ))

    log_action(db, current_user.organization_id, current_user.id,
               "shift_updated", "shift", shift.id, changes)
    db.commit()
    db.refresh(shift)
    return _build_out(shift, db)


@router.post("/{shift_id}/publish", response_model=ShiftOut)
def publish_shift(
    shift_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_supervisor),
):
    shift = _get_shift(shift_id, current_user.organization_id, db)
    if shift.status != "draft":
        raise HTTPException(status_code=400, detail="Only draft shifts can be published")

    required_cert_id = _get_required_cert_id(shift)
    eligible_workers = build_eligible_snapshot(db, shift, required_cert_id)

    shift.status = "open"
    log_action(db, current_user.organization_id, current_user.id,
               "shift_published", "shift", shift.id,
               {"eligible_worker_count": len(eligible_workers)})
    db.commit()
    db.refresh(shift)
    return _build_out(shift, db)


@router.post("/{shift_id}/cancel", response_model=ShiftOut)
def cancel_shift(
    shift_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_supervisor),
):
    shift = _get_shift(shift_id, current_user.organization_id, db)
    if shift.status in ("filled", "cancelled"):
        raise HTTPException(status_code=400, detail=f"Cannot cancel a shift with status '{shift.status}'")

    from app.models.notification import Notification

    # Cancel all pending requests and notify those workers
    pending = db.query(ShiftRequest).filter(
        ShiftRequest.shift_id == shift.id,
        ShiftRequest.status == "requested",
    ).all()
    for req in pending:
        req.status = "cancelled"
        worker = req.worker
        db.add(Notification(
            organization_id=shift.organization_id,
            user_id=worker.user_id,
            notification_type="shift_cancelled",
            title="Shift Cancelled",
            message="A shift you requested has been cancelled.",
            related_shift_id=shift.id,
        ))

    shift.status = "cancelled"
    log_action(db, current_user.organization_id, current_user.id,
               "shift_cancelled", "shift", shift.id,
               {"pending_requests_cancelled": len(pending)})
    db.commit()
    db.refresh(shift)
    return _build_out(shift, db)


# ---------------------------------------------------------------------------
# Shift requests
# ---------------------------------------------------------------------------

def _get_worker_for_user(user: User, db: Session) -> Worker:
    w = db.query(Worker).filter(
        Worker.user_id == user.id,
        Worker.organization_id == user.organization_id,
        Worker.active.is_(True),
        Worker.deleted_at.is_(None),
    ).first()
    if not w:
        raise HTTPException(status_code=403, detail="No active worker profile for this user")
    return w


@router.post("/{shift_id}/request", response_model=ShiftRequestOut)
def request_shift(
    shift_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role != "worker":
        raise HTTPException(status_code=403, detail="Only workers can request shifts")

    shift = _get_shift(shift_id, current_user.organization_id, db)
    if shift.status != "open":
        raise HTTPException(status_code=400, detail="Shift is not open for requests")

    worker = _get_worker_for_user(current_user, db)

    # Verify eligibility snapshot
    in_snapshot = db.query(ShiftEligibleWorker).filter(
        ShiftEligibleWorker.shift_id == shift.id,
        ShiftEligibleWorker.worker_id == worker.id,
    ).first()
    if not in_snapshot:
        raise HTTPException(status_code=403, detail="You are not eligible for this shift")

    # Re-run live conflict check
    required_cert_id = _get_required_cert_id(shift)
    eligible, reason = check_worker_eligible_now(db, shift, worker, required_cert_id)
    if not eligible:
        raise HTTPException(status_code=409, detail=reason)

    # Prevent duplicate request
    existing = db.query(ShiftRequest).filter(
        ShiftRequest.shift_id == shift.id,
        ShiftRequest.worker_id == worker.id,
        ShiftRequest.status == "requested",
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="You have already requested this shift")

    req = ShiftRequest(
        shift_id=shift.id,
        worker_id=worker.id,
        status="requested",
    )
    db.add(req)
    db.flush()
    log_action(db, current_user.organization_id, current_user.id,
               "shift_request_created", "shift_request", req.id,
               {"worker_id": worker.id, "shift_id": shift.id})

    # Notify all admins and supervisors in the org
    staff = db.query(User).filter(
        User.organization_id == current_user.organization_id,
        User.role.in_(["admin", "supervisor"]),
        User.status == "active",
    ).all()
    for staff_user in staff:
        db.add(Notification(
            organization_id=current_user.organization_id,
            user_id=staff_user.id,
            notification_type="shift_request_created",
            title="New shift request",
            message=f"{current_user.name} requested shift #{shift.id}.",
            related_shift_id=shift.id,
        ))

    db.commit()
    db.refresh(req)
    return ShiftRequestOut(
        id=req.id, shift_id=req.shift_id, worker_id=req.worker_id,
        worker_name=worker.user.name, status=req.status,
        requested_at=req.requested_at, approved_at=req.approved_at,
        approved_by=req.approved_by,
    )


@router.post("/{shift_id}/withdraw-request", response_model=ShiftRequestOut)
def withdraw_request(
    shift_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role != "worker":
        raise HTTPException(status_code=403, detail="Only workers can withdraw requests")

    shift = _get_shift(shift_id, current_user.organization_id, db)
    worker = _get_worker_for_user(current_user, db)

    req = db.query(ShiftRequest).filter(
        ShiftRequest.shift_id == shift.id,
        ShiftRequest.worker_id == worker.id,
        ShiftRequest.status == "requested",
    ).first()
    if not req:
        raise HTTPException(status_code=404, detail="No active request found for this shift")

    req.status = "withdrawn"
    log_action(db, current_user.organization_id, current_user.id,
               "shift_request_withdrawn", "shift_request", req.id,
               {"worker_id": worker.id, "shift_id": shift.id})
    db.commit()
    db.refresh(req)
    return ShiftRequestOut(
        id=req.id, shift_id=req.shift_id, worker_id=req.worker_id,
        worker_name=worker.user.name, status=req.status,
        requested_at=req.requested_at, approved_at=req.approved_at,
        approved_by=req.approved_by,
    )


@router.get("/{shift_id}/requests", response_model=list[ShiftRequestOut])
def list_requests(
    shift_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_supervisor),
):
    shift = _get_shift(shift_id, current_user.organization_id, db)
    requests = db.query(ShiftRequest).filter(
        ShiftRequest.shift_id == shift.id,
        ShiftRequest.status.in_(["requested", "approved", "not_selected", "withdrawn"]),
    ).all()
    return [
        ShiftRequestOut(
            id=r.id, shift_id=r.shift_id, worker_id=r.worker_id,
            worker_name=r.worker.user.name, status=r.status,
            requested_at=r.requested_at, approved_at=r.approved_at,
            approved_by=r.approved_by,
        )
        for r in requests
    ]


@router.post("/{shift_id}/approve-request", response_model=ShiftOut)
def approve_request(
    shift_id: int,
    payload: ApproveRequestPayload,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_supervisor),
):
    shift = _get_shift(shift_id, current_user.organization_id, db)
    if shift.status != "open":
        raise HTTPException(status_code=400, detail=f"Cannot approve a request on a shift with status '{shift.status}'")

    worker = db.query(Worker).filter(
        Worker.id == payload.worker_id,
        Worker.organization_id == current_user.organization_id,
    ).first()
    if not worker:
        raise HTTPException(status_code=404, detail="Worker not found")

    req = db.query(ShiftRequest).filter(
        ShiftRequest.shift_id == shift.id,
        ShiftRequest.worker_id == worker.id,
        ShiftRequest.status == "requested",
    ).first()
    if not req:
        raise HTTPException(status_code=404, detail="No active request from this worker")

    # Final conflict check before approving
    required_cert_id = _get_required_cert_id(shift)
    eligible, reason = check_worker_eligible_now(db, shift, worker, required_cert_id)
    if not eligible:
        raise HTTPException(
            status_code=409,
            detail=f"Cannot approve: {reason}. Please select a different worker.",
        )

    now = datetime.now(timezone.utc)

    # Approve the selected request
    req.status = "approved"
    req.approved_at = now
    req.approved_by = current_user.id

    # Mark all other requested → not_selected and notify
    other_requests = db.query(ShiftRequest).filter(
        ShiftRequest.shift_id == shift.id,
        ShiftRequest.worker_id != worker.id,
        ShiftRequest.status == "requested",
    ).all()
    not_selected_ids = []
    for other in other_requests:
        other.status = "not_selected"
        not_selected_ids.append(other.worker_id)
        db.add(Notification(
            organization_id=shift.organization_id,
            user_id=other.worker.user_id,
            notification_type="not_selected",
            title="Shift No Longer Available",
            message="Another worker was selected for a shift you requested.",
            related_shift_id=shift.id,
        ))

    # Notify the approved worker
    db.add(Notification(
        organization_id=shift.organization_id,
        user_id=worker.user_id,
        notification_type="shift_approved",
        title="Shift Approved",
        message=f"You have been approved for a shift at {shift.location.name if shift.location else 'your location'}.",
        related_shift_id=shift.id,
    ))

    shift.status = "filled"
    shift.approved_worker_id = worker.id

    log_action(db, current_user.organization_id, current_user.id,
               "shift_request_approved", "shift", shift.id,
               {"approved_worker_id": worker.id, "not_selected_worker_ids": not_selected_ids})
    log_action(db, current_user.organization_id, current_user.id,
               "shift_filled", "shift", shift.id,
               {"approved_worker_id": worker.id,
                "starts_at": shift.starts_at.isoformat(),
                "ends_at": shift.ends_at.isoformat()})

    db.commit()
    db.refresh(shift)
    return _build_out(shift, db)


@router.post("/{shift_id}/unapprove", response_model=ShiftOut)
def unapprove_request(
    shift_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_supervisor),
):
    shift = _get_shift(shift_id, current_user.organization_id, db)
    if shift.status != "filled":
        raise HTTPException(status_code=400, detail="Only filled shifts can be unapproved")

    # Revert approved request → requested
    approved_req = db.query(ShiftRequest).filter(
        ShiftRequest.shift_id == shift.id,
        ShiftRequest.status == "approved",
    ).first()
    if approved_req:
        approved_worker_user_id = approved_req.worker.user_id
        approved_req.status = "requested"
        approved_req.approved_at = None
        approved_req.approved_by = None
        db.add(Notification(
            organization_id=shift.organization_id,
            user_id=approved_worker_user_id,
            notification_type="shift_unapproved",
            title="Shift Approval Revoked",
            message=f"Your approval for shift #{shift.id} has been revoked. The shift is open again.",
            related_shift_id=shift.id,
        ))

    # Revert not_selected requests → requested so they can still be considered
    db.query(ShiftRequest).filter(
        ShiftRequest.shift_id == shift.id,
        ShiftRequest.status == "not_selected",
    ).update({"status": "requested"})

    shift.status = "open"
    shift.approved_worker_id = None

    log_action(db, current_user.organization_id, current_user.id,
               "shift_unapproved", "shift", shift.id,
               {"previously_approved_worker_id": approved_req.worker_id if approved_req else None})

    db.commit()
    db.refresh(shift)
    return _build_out(shift, db)
