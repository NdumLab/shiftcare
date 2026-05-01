from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_admin
from app.models.location import Location
from app.models.user import User
from app.schemas.location import LocationCreate, LocationUpdate, LocationOut
from app.services.audit import log_action

router = APIRouter(prefix="/api/locations", tags=["locations"])


def _get_location(location_id: int, org_id: int, db: Session) -> Location:
    loc = db.query(Location).filter(
        Location.id == location_id,
        Location.organization_id == org_id,
        Location.deleted_at.is_(None),
    ).first()
    if not loc:
        raise HTTPException(status_code=404, detail="Location not found")
    return loc


@router.post("", response_model=LocationOut, status_code=status.HTTP_201_CREATED)
def create_location(
    payload: LocationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    loc = Location(
        organization_id=current_user.organization_id,
        program_id=payload.program_id,
        name=payload.name,
        location_type=payload.location_type,
        region=payload.region,
    )
    db.add(loc)
    db.flush()
    log_action(db, current_user.organization_id, current_user.id,
               "location_created", "location", loc.id, {"name": payload.name})
    db.commit()
    db.refresh(loc)
    return loc


@router.get("", response_model=list[LocationOut])
def list_locations(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    return db.query(Location).filter(
        Location.organization_id == current_user.organization_id,
        Location.deleted_at.is_(None),
    ).all()


@router.get("/{location_id}", response_model=LocationOut)
def get_location(
    location_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    return _get_location(location_id, current_user.organization_id, db)


@router.patch("/{location_id}", response_model=LocationOut)
def update_location(
    location_id: int,
    payload: LocationUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    loc = _get_location(location_id, current_user.organization_id, db)
    changes = {}
    for field, value in payload.model_dump(exclude_unset=True).items():
        changes[field] = {"old": getattr(loc, field), "new": value}
        setattr(loc, field, value)
    log_action(db, current_user.organization_id, current_user.id,
               "location_updated", "location", loc.id, changes)
    db.commit()
    db.refresh(loc)
    return loc


@router.post("/{location_id}/deactivate", response_model=LocationOut)
def deactivate_location(
    location_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    loc = _get_location(location_id, current_user.organization_id, db)
    loc.deleted_at = datetime.now(timezone.utc)
    loc.status = "inactive"
    log_action(db, current_user.organization_id, current_user.id,
               "location_deactivated", "location", loc.id)
    db.commit()
    db.refresh(loc)
    return loc
