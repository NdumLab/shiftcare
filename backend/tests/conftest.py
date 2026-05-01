import pytest
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

from app.db.base import Base
from app.core.security import hash_password
from app.models.organization import Organization
from app.models.user import User

SQLALCHEMY_TEST_URL = "sqlite:///./test.db"

engine = create_engine(SQLALCHEMY_TEST_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


@pytest.fixture(scope="session", autouse=True)
def setup_db():
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)
    import os
    if os.path.exists("test.db"):
        os.remove("test.db")


@pytest.fixture()
def db():
    """Each test gets a connection wrapped in a transaction that is rolled back."""
    connection = engine.connect()
    transaction = connection.begin()
    session = TestingSessionLocal(bind=connection)

    # Propagate savepoints for nested commits
    @event.listens_for(session, "after_transaction_end")
    def restart_savepoint(session, trans):
        if trans.nested and not trans._parent.nested:
            connection.begin_nested()

    connection.begin_nested()

    yield session

    session.close()
    transaction.rollback()
    connection.close()


@pytest.fixture()
def anyio_backend():
    return "asyncio"


@pytest.fixture()
def seed_org(db):
    org = Organization(name="TestOrg", timezone="UTC", status="active")
    db.add(org)
    db.commit()
    db.refresh(org)
    return org


@pytest.fixture()
def admin_user(db, seed_org):
    user = User(
        organization_id=seed_org.id,
        name="Admin",
        email="admin_test@example.com",
        hashed_password=hash_password("Admin123!"),
        role="admin",
        status="active",
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@pytest.fixture()
def worker_user(db, seed_org):
    user = User(
        organization_id=seed_org.id,
        name="Worker",
        email="worker_test@example.com",
        hashed_password=hash_password("Worker123!"),
        role="worker",
        status="active",
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user
