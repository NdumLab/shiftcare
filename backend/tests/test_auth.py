import pytest
from fastapi import HTTPException
from starlette.requests import Request
from starlette.responses import Response

from app.api import auth
from app.api.deps import require_admin
from app.schemas.auth import ForgotPasswordRequest, LoginRequest, ResetPasswordRequest

pytestmark = pytest.mark.anyio


def request() -> Request:
    return Request({"type": "http", "method": "POST", "path": "/", "headers": []})


def login(db, email: str, password: str):
    return auth.login.__wrapped__(
        request=request(),
        response=Response(),
        payload=LoginRequest(email=email, password=password),
        db=db,
    )


def test_login_success_sets_cookie(db, admin_user):
    response = Response()
    result = auth.login.__wrapped__(
        request=request(),
        response=response,
        payload=LoginRequest(email="admin_test@example.com", password="Admin123!"),
        db=db,
    )

    assert result.access_token
    assert "access_token=" in response.headers["set-cookie"]
    assert "HttpOnly" in response.headers["set-cookie"]


def test_login_wrong_password(db, admin_user):
    try:
        login(db, "admin_test@example.com", "wrong")
    except HTTPException as exc:
        assert exc.status_code == 401
    else:
        raise AssertionError("Expected HTTPException")


def test_login_unknown_user(db):
    try:
        login(db, "nobody@example.com", "whatever")
    except HTTPException as exc:
        assert exc.status_code == 401
    else:
        raise AssertionError("Expected HTTPException")


def test_me_authenticated(admin_user):
    result = auth.me(current_user=admin_user)
    assert result.email == "admin_test@example.com"
    assert result.role == "admin"


async def test_forgot_password_unknown_email(db):
    result = await auth.forgot_password.__wrapped__(
        request=request(),
        payload=ForgotPasswordRequest(email="nobody@example.com"),
        db=db,
    )
    assert "reset link" in result.message
    assert result.dev_reset_token is None


async def test_forgot_password_known_email_returns_dev_token(db, admin_user):
    result = await auth.forgot_password.__wrapped__(
        request=request(),
        payload=ForgotPasswordRequest(email="admin_test@example.com"),
        db=db,
    )
    assert result.dev_reset_token is not None


async def test_reset_password_flow(db, admin_user):
    forgot = await auth.forgot_password.__wrapped__(
        request=request(),
        payload=ForgotPasswordRequest(email="admin_test@example.com"),
        db=db,
    )

    result = auth.reset_password.__wrapped__(
        request=request(),
        payload=ResetPasswordRequest(token=forgot.dev_reset_token, new_password="NewPass456!"),
        db=db,
    )
    assert result["message"] == "Password updated successfully"

    try:
        login(db, "admin_test@example.com", "Admin123!")
    except HTTPException as exc:
        assert exc.status_code == 401
    else:
        raise AssertionError("Old password should be rejected")

    assert login(db, "admin_test@example.com", "NewPass456!").access_token


async def test_reset_password_too_short(db, admin_user):
    forgot = await auth.forgot_password.__wrapped__(
        request=request(),
        payload=ForgotPasswordRequest(email="admin_test@example.com"),
        db=db,
    )

    try:
        auth.reset_password.__wrapped__(
            request=request(),
            payload=ResetPasswordRequest(token=forgot.dev_reset_token, new_password="short"),
            db=db,
        )
    except HTTPException as exc:
        assert exc.status_code == 400
    else:
        raise AssertionError("Expected HTTPException")


def test_reset_password_invalid_token(db):
    try:
        auth.reset_password.__wrapped__(
            request=request(),
            payload=ResetPasswordRequest(token="bogus", new_password="ValidPass123!"),
            db=db,
        )
    except HTTPException as exc:
        assert exc.status_code == 400
    else:
        raise AssertionError("Expected HTTPException")


def test_worker_cannot_access_admin_dependency(worker_user):
    try:
        require_admin(current_user=worker_user)
    except HTTPException as exc:
        assert exc.status_code == 403
    else:
        raise AssertionError("Expected HTTPException")
