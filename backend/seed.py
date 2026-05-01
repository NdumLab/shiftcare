"""
Seed script: creates one complete RHD test organization.
Run with: python seed.py
"""
import sys
import os

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app.db.session import SessionLocal
from app.core.security import hash_password
from app.models.organization import Organization
from app.models.program import Program
from app.models.location import Location
from app.models.certification import Certification, WorkerCertification
from app.models.user import User
from app.models.worker import Worker
from datetime import datetime, timezone, timedelta


def seed():
    db = SessionLocal()
    try:
        # Bail if already seeded
        if db.query(Organization).filter(Organization.name == "RHD").first():
            print("Already seeded. Skipping.")
            return

        # Organization
        org = Organization(name="RHD", timezone="America/New_York", status="active")
        db.add(org)
        db.flush()

        # Program
        program = Program(
            organization_id=org.id,
            name="1:1 Residential Support",
            care_model_type="residential_1on1",
            status="active",
        )
        db.add(program)
        db.flush()

        # Locations
        loc_east = Location(
            organization_id=org.id,
            program_id=program.id,
            name="Pittsburgh East",
            location_type="single_family_home",
            region="east",
            status="active",
        )
        loc_west = Location(
            organization_id=org.id,
            program_id=program.id,
            name="Pittsburgh West",
            location_type="single_family_home",
            region="west",
            status="active",
        )
        db.add_all([loc_east, loc_west])
        db.flush()

        # Certification
        med_cert = Certification(
            organization_id=org.id,
            name="Medication Certification",
            expiration_required=True,
        )
        db.add(med_cert)
        db.flush()

        # Admin user
        admin_user = User(
            organization_id=org.id,
            name="Admin User",
            email="admin@rhd.example.com",
            hashed_password=hash_password("admin1234"),
            role="admin",
            status="active",
        )
        db.add(admin_user)
        db.flush()

        # Supervisor user
        sup_user = User(
            organization_id=org.id,
            name="Sarah Supervisor",
            email="supervisor@rhd.example.com",
            hashed_password=hash_password("super1234"),
            role="supervisor",
            status="active",
        )
        db.add(sup_user)
        db.flush()

        # Workers
        worker_data = [
            ("Alice Worker",   "alice@rhd.example.com",   "DSP", "east", True),
            ("Bob Worker",     "bob@rhd.example.com",     "DSP", "east", True),
            ("Carol Worker",   "carol@rhd.example.com",   "DSP", "west", True),
            ("David Worker",   "david@rhd.example.com",   "DSP", "west", False),
            ("Eve Worker",     "eve@rhd.example.com",     "DSP", "east", False),
        ]

        workers = []
        for name, email, wtype, region, has_cert in worker_data:
            u = User(
                organization_id=org.id,
                name=name,
                email=email,
                hashed_password=hash_password("worker1234"),
                role="worker",
                status="active",
            )
            db.add(u)
            db.flush()
            w = Worker(
                user_id=u.id,
                organization_id=org.id,
                worker_type=wtype,
                region=region,
                max_weekly_hours=40,
                active=True,
            )
            db.add(w)
            db.flush()

            if has_cert:
                wc = WorkerCertification(
                    worker_id=w.id,
                    certification_id=med_cert.id,
                    expires_at=datetime.now(timezone.utc) + timedelta(days=365),
                )
                db.add(wc)

            workers.append(w)

        db.commit()
        print("Seed complete.")
        print("  org:        RHD")
        print("  program:    1:1 Residential Support")
        print("  locations:  Pittsburgh East, Pittsburgh West")
        print("  cert:       Medication Certification")
        print("  admin:      admin@rhd.example.com / admin1234")
        print("  supervisor: supervisor@rhd.example.com / super1234")
        print("  workers:    alice, bob (east+cert) | carol (west+cert) | david, eve (no cert)")

    except Exception as e:
        db.rollback()
        print(f"Seed failed: {e}")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    seed()
