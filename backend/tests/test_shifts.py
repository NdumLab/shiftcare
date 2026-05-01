from datetime import datetime, timezone, timedelta

from app.api.shifts import list_open_shifts
from app.models.location import Location
from app.models.shift import Shift, ShiftEligibleWorker, ShiftRequest
from app.models.worker import Worker


def create_open_shift(db, org_id: int, location_id: int) -> Shift:
    shift = Shift(
        organization_id=org_id,
        location_id=location_id,
        starts_at=datetime.now(timezone.utc) + timedelta(days=1),
        ends_at=datetime.now(timezone.utc) + timedelta(days=1, hours=8),
        timezone="UTC",
        status="open",
    )
    db.add(shift)
    db.commit()
    db.refresh(shift)
    return shift


def create_worker_profile(db, worker_user) -> Worker:
    worker = Worker(
        user_id=worker_user.id,
        organization_id=worker_user.organization_id,
        worker_type="DSP",
        region="east",
        active=True,
    )
    db.add(worker)
    db.commit()
    db.refresh(worker)
    return worker


def test_worker_open_shifts_excludes_already_requested_shift(db, seed_org, worker_user):
    location = Location(
        organization_id=seed_org.id,
        name="East Home",
        region="east",
        status="active",
    )
    db.add(location)
    db.commit()
    db.refresh(location)

    worker = create_worker_profile(db, worker_user)
    shift = create_open_shift(db, seed_org.id, location.id)

    db.add(ShiftEligibleWorker(
        organization_id=seed_org.id,
        shift_id=shift.id,
        worker_id=worker.id,
        eligibility_reason="test",
    ))
    db.add(ShiftRequest(
        shift_id=shift.id,
        worker_id=worker.id,
        status="requested",
    ))
    db.commit()

    shifts = list_open_shifts(db=db, current_user=worker_user)

    assert shifts == []


def test_worker_open_shifts_includes_eligible_shift_without_active_request(db, seed_org, worker_user):
    location = Location(
        organization_id=seed_org.id,
        name="East Home",
        region="east",
        status="active",
    )
    db.add(location)
    db.commit()
    db.refresh(location)

    worker = create_worker_profile(db, worker_user)
    shift = create_open_shift(db, seed_org.id, location.id)

    db.add(ShiftEligibleWorker(
        organization_id=seed_org.id,
        shift_id=shift.id,
        worker_id=worker.id,
        eligibility_reason="test",
    ))
    db.commit()

    shifts = list_open_shifts(db=db, current_user=worker_user)

    assert [s.id for s in shifts] == [shift.id]
