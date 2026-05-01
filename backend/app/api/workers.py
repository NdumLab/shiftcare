from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_admin
from app.core.security import hash_password
from app.models.user import User
from app.models.worker import Worker
from app.models.certification import Certification, WorkerCertification
from app.schemas.worker import WorkerCreate, WorkerUpdate, WorkerOut, WorkerCertOut, CertificationAssign
from app.services.audit import log_action

router = APIRouter(prefix="/api/workers", tags=["workers"])


def _get_worker(worker_id: int, org_id: int, db: Session) -> Worker:
    w = db.query(Worker).filter(
        Worker.id == worker_id,
        Worker.organization_id == org_id,
        Worker.deleted_at.is_(None),
    ).first()
    if not w:
        raise HTTPException(status_code=404, detail="Worker not found")
    return w


def _build_worker_out(w: Worker) -> WorkerOut:
    certs = [
        WorkerCertOut(
            id=wc.id,
            certification_id=wc.certification_id,
            certification_name=wc.certification.name,
            expires_at=wc.expires_at,
        )
        for wc in w.certifications
        if wc.removed_at is None
    ]
    return WorkerOut(
        id=w.id,
        user_id=w.user_id,
        organization_id=w.organization_id,
        name=w.user.name,
        email=w.user.email,
        phone=w.user.phone,
        worker_type=w.worker_type,
        region=w.region,
        max_weekly_hours=w.max_weekly_hours,
        active=w.active,
        certifications=certs,
    )


@router.post("", response_model=WorkerOut, status_code=status.HTTP_201_CREATED)
def create_worker(
    payload: WorkerCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    if db.query(User).filter(User.email == payload.email).first():
        raise HTTPException(status_code=400, detail="Email already in use")
    user = User(
        organization_id=current_user.organization_id,
        name=payload.name,
        email=payload.email,
        phone=payload.phone,
        hashed_password=hash_password(payload.password),
        role="worker",
        status="active",
    )
    db.add(user)
    db.flush()
    worker = Worker(
        user_id=user.id,
        organization_id=current_user.organization_id,
        worker_type=payload.worker_type,
        region=payload.region,
        max_weekly_hours=payload.max_weekly_hours,
        active=True,
    )
    db.add(worker)
    db.flush()
    log_action(db, current_user.organization_id, current_user.id,
               "worker_created", "worker", worker.id, {"name": payload.name, "email": payload.email})
    db.commit()
    db.refresh(worker)
    return _build_worker_out(worker)


@router.get("", response_model=list[WorkerOut])
def list_workers(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
    skip: int = 0,
    limit: int = 100,
):
    workers = db.query(Worker).filter(
        Worker.organization_id == current_user.organization_id,
        Worker.deleted_at.is_(None),
    ).offset(skip).limit(min(limit, 500)).all()
    return [_build_worker_out(w) for w in workers]


@router.get("/{worker_id}", response_model=WorkerOut)
def get_worker(
    worker_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    return _build_worker_out(_get_worker(worker_id, current_user.organization_id, db))


@router.patch("/{worker_id}", response_model=WorkerOut)
def update_worker(
    worker_id: int,
    payload: WorkerUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    worker = _get_worker(worker_id, current_user.organization_id, db)
    user = worker.user
    changes = {}
    data = payload.model_dump(exclude_unset=True)
    user_fields = {"name", "phone"}
    for field, value in data.items():
        if field in user_fields:
            changes[field] = {"old": getattr(user, field), "new": value}
            setattr(user, field, value)
        else:
            changes[field] = {"old": getattr(worker, field), "new": value}
            setattr(worker, field, value)
    log_action(db, current_user.organization_id, current_user.id,
               "worker_updated", "worker", worker.id, changes)
    db.commit()
    db.refresh(worker)
    return _build_worker_out(worker)


@router.post("/{worker_id}/deactivate", response_model=WorkerOut)
def deactivate_worker(
    worker_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    worker = _get_worker(worker_id, current_user.organization_id, db)
    worker.deleted_at = datetime.now(timezone.utc)
    worker.active = False
    worker.user.status = "inactive"
    log_action(db, current_user.organization_id, current_user.id,
               "worker_deactivated", "worker", worker.id)
    db.commit()
    db.refresh(worker)
    return _build_worker_out(worker)


@router.post("/{worker_id}/certifications", response_model=WorkerOut, status_code=status.HTTP_201_CREATED)
def assign_certification(
    worker_id: int,
    payload: CertificationAssign,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    worker = _get_worker(worker_id, current_user.organization_id, db)
    cert = db.query(Certification).filter(
        Certification.id == payload.certification_id,
        Certification.organization_id == current_user.organization_id,
        Certification.deleted_at.is_(None),
    ).first()
    if not cert:
        raise HTTPException(status_code=404, detail="Certification not found")
    existing = db.query(WorkerCertification).filter(
        WorkerCertification.worker_id == worker.id,
        WorkerCertification.certification_id == cert.id,
        WorkerCertification.removed_at.is_(None),
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="Worker already has this certification")
    wc = WorkerCertification(
        worker_id=worker.id,
        certification_id=cert.id,
        expires_at=payload.expires_at,
    )
    db.add(wc)
    log_action(db, current_user.organization_id, current_user.id,
               "worker_cert_assigned", "worker", worker.id,
               {"certification_id": cert.id, "certification_name": cert.name})
    db.commit()
    db.refresh(worker)
    return _build_worker_out(worker)


@router.post("/{worker_id}/certifications/{cert_id}/remove", response_model=WorkerOut)
def remove_certification(
    worker_id: int,
    cert_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    worker = _get_worker(worker_id, current_user.organization_id, db)
    wc = db.query(WorkerCertification).filter(
        WorkerCertification.worker_id == worker.id,
        WorkerCertification.certification_id == cert_id,
        WorkerCertification.removed_at.is_(None),
    ).first()
    if not wc:
        raise HTTPException(status_code=404, detail="Worker certification not found")
    wc.removed_at = datetime.now(timezone.utc)
    log_action(db, current_user.organization_id, current_user.id,
               "worker_cert_removed", "worker", worker.id, {"certification_id": cert_id})
    db.commit()
    db.refresh(worker)
    return _build_worker_out(worker)
