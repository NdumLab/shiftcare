from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_admin
from app.models.certification import Certification
from app.models.user import User
from app.schemas.certification import CertificationCreate, CertificationUpdate, CertificationOut
from app.services.audit import log_action

router = APIRouter(prefix="/api/certifications", tags=["certifications"])


def _get_cert(cert_id: int, org_id: int, db: Session) -> Certification:
    c = db.query(Certification).filter(
        Certification.id == cert_id,
        Certification.organization_id == org_id,
        Certification.deleted_at.is_(None),
    ).first()
    if not c:
        raise HTTPException(status_code=404, detail="Certification not found")
    return c


@router.post("", response_model=CertificationOut, status_code=status.HTTP_201_CREATED)
def create_certification(
    payload: CertificationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    cert = Certification(
        organization_id=current_user.organization_id,
        name=payload.name,
        expiration_required=payload.expiration_required,
    )
    db.add(cert)
    db.flush()
    log_action(db, current_user.organization_id, current_user.id,
               "certification_created", "certification", cert.id, {"name": payload.name})
    db.commit()
    db.refresh(cert)
    return cert


@router.get("", response_model=list[CertificationOut])
def list_certifications(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    return db.query(Certification).filter(
        Certification.organization_id == current_user.organization_id,
        Certification.deleted_at.is_(None),
    ).all()


@router.get("/{cert_id}", response_model=CertificationOut)
def get_certification(
    cert_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    return _get_cert(cert_id, current_user.organization_id, db)


@router.patch("/{cert_id}", response_model=CertificationOut)
def update_certification(
    cert_id: int,
    payload: CertificationUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    cert = _get_cert(cert_id, current_user.organization_id, db)
    changes = {}
    for field, value in payload.model_dump(exclude_unset=True).items():
        changes[field] = {"old": getattr(cert, field), "new": value}
        setattr(cert, field, value)
    log_action(db, current_user.organization_id, current_user.id,
               "certification_updated", "certification", cert.id, changes)
    db.commit()
    db.refresh(cert)
    return cert


@router.post("/{cert_id}/deactivate", response_model=CertificationOut)
def deactivate_certification(
    cert_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    cert = _get_cert(cert_id, current_user.organization_id, db)
    cert.deleted_at = datetime.now(timezone.utc)
    log_action(db, current_user.organization_id, current_user.id,
               "certification_deactivated", "certification", cert.id)
    db.commit()
    db.refresh(cert)
    return cert
