from datetime import datetime, timezone
from sqlalchemy import String, DateTime, ForeignKey, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.db.base import Base


class Shift(Base):
    __tablename__ = "shifts"

    id: Mapped[int] = mapped_column(primary_key=True)
    organization_id: Mapped[int] = mapped_column(ForeignKey("organizations.id"), nullable=False)
    program_id: Mapped[int] = mapped_column(ForeignKey("programs.id"), nullable=True)
    location_id: Mapped[int] = mapped_column(ForeignKey("locations.id"), nullable=True)
    person_served_id: Mapped[int] = mapped_column(ForeignKey("people_served.id"), nullable=True)
    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    ends_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    timezone: Mapped[str] = mapped_column(String(64), nullable=False, default="America/New_York")
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="draft")
    required_worker_type: Mapped[str] = mapped_column(String(100), nullable=True)
    posted_by: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=True)
    approved_worker_id: Mapped[int] = mapped_column(ForeignKey("workers.id"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))
    deleted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=True)

    organization: Mapped["Organization"] = relationship(back_populates="shifts")
    program: Mapped["Program"] = relationship(back_populates="shifts")
    location: Mapped["Location"] = relationship(back_populates="shifts")
    person_served: Mapped["PersonServed"] = relationship(back_populates="shifts")
    requirements: Mapped[list["ShiftRequirement"]] = relationship(back_populates="shift")
    eligible_workers: Mapped[list["ShiftEligibleWorker"]] = relationship(back_populates="shift")
    requests: Mapped[list["ShiftRequest"]] = relationship(back_populates="shift")
    notifications: Mapped[list["Notification"]] = relationship(back_populates="shift")


class ShiftRequirement(Base):
    __tablename__ = "shift_requirements"

    id: Mapped[int] = mapped_column(primary_key=True)
    shift_id: Mapped[int] = mapped_column(ForeignKey("shifts.id"), nullable=False)
    requirement_type: Mapped[str] = mapped_column(String(100), nullable=False)
    requirement_value: Mapped[str] = mapped_column(String(255), nullable=False)

    shift: Mapped["Shift"] = relationship(back_populates="requirements")


class ShiftEligibleWorker(Base):
    __tablename__ = "shift_eligible_workers"

    id: Mapped[int] = mapped_column(primary_key=True)
    organization_id: Mapped[int] = mapped_column(ForeignKey("organizations.id"), nullable=False)
    shift_id: Mapped[int] = mapped_column(ForeignKey("shifts.id"), nullable=False)
    worker_id: Mapped[int] = mapped_column(ForeignKey("workers.id"), nullable=False)
    eligibility_reason: Mapped[str] = mapped_column(String(500), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    shift: Mapped["Shift"] = relationship(back_populates="eligible_workers")
    worker: Mapped["Worker"] = relationship(back_populates="eligible_shifts")


class ShiftRequest(Base):
    __tablename__ = "shift_requests"

    id: Mapped[int] = mapped_column(primary_key=True)
    shift_id: Mapped[int] = mapped_column(ForeignKey("shifts.id"), nullable=False)
    worker_id: Mapped[int] = mapped_column(ForeignKey("workers.id"), nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="requested")
    requested_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    approved_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=True)
    approved_by: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=True)

    shift: Mapped["Shift"] = relationship(back_populates="requests")
    worker: Mapped["Worker"] = relationship(back_populates="shift_requests")
