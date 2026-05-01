from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_admin
from app.models.program import Program
from app.models.user import User
from app.schemas.program import ProgramCreate, ProgramUpdate, ProgramOut
from app.services.audit import log_action

router = APIRouter(prefix="/api/programs", tags=["programs"])


def _get_program(program_id: int, org_id: int, db: Session) -> Program:
    p = db.query(Program).filter(
        Program.id == program_id,
        Program.organization_id == org_id,
        Program.deleted_at.is_(None),
    ).first()
    if not p:
        raise HTTPException(status_code=404, detail="Program not found")
    return p


@router.post("", response_model=ProgramOut, status_code=status.HTTP_201_CREATED)
def create_program(
    payload: ProgramCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    program = Program(
        organization_id=current_user.organization_id,
        name=payload.name,
        care_model_type=payload.care_model_type,
    )
    db.add(program)
    db.flush()
    log_action(db, current_user.organization_id, current_user.id,
               "program_created", "program", program.id, {"name": payload.name})
    db.commit()
    db.refresh(program)
    return program


@router.get("", response_model=list[ProgramOut])
def list_programs(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    return db.query(Program).filter(
        Program.organization_id == current_user.organization_id,
        Program.deleted_at.is_(None),
    ).all()


@router.get("/{program_id}", response_model=ProgramOut)
def get_program(
    program_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    return _get_program(program_id, current_user.organization_id, db)


@router.patch("/{program_id}", response_model=ProgramOut)
def update_program(
    program_id: int,
    payload: ProgramUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    program = _get_program(program_id, current_user.organization_id, db)
    changes = {}
    for field, value in payload.model_dump(exclude_unset=True).items():
        changes[field] = {"old": getattr(program, field), "new": value}
        setattr(program, field, value)
    log_action(db, current_user.organization_id, current_user.id,
               "program_updated", "program", program.id, changes)
    db.commit()
    db.refresh(program)
    return program


@router.post("/{program_id}/deactivate", response_model=ProgramOut)
def deactivate_program(
    program_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    program = _get_program(program_id, current_user.organization_id, db)
    program.deleted_at = datetime.now(timezone.utc)
    program.status = "inactive"
    log_action(db, current_user.organization_id, current_user.id,
               "program_deactivated", "program", program.id)
    db.commit()
    db.refresh(program)
    return program
