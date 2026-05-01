from sqlalchemy.orm import Session
from app.models.audit_log import AuditLog


def log_action(
    db: Session,
    organization_id: int,
    actor_user_id: int,
    action: str,
    entity_type: str = None,
    entity_id: int = None,
    metadata: dict = None,
):
    entry = AuditLog(
        organization_id=organization_id,
        actor_user_id=actor_user_id,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        log_metadata=metadata,
    )
    db.add(entry)
