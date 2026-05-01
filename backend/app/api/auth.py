import hashlib
import secrets
from datetime import datetime, timezone, timedelta
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import verify_password, create_access_token, hash_password
from app.db.session import get_db
from app.core.limiter import limiter
from app.models.user import User
from app.models.password_reset import PasswordResetToken
from app.schemas.auth import (
    LoginRequest, TokenResponse, UserMe,
    ForgotPasswordRequest, ForgotPasswordResponse, ResetPasswordRequest,
)
from app.api.deps import get_current_user
from app.services.email import send_password_reset_email

router = APIRouter(prefix="/api/auth", tags=["auth"])
api_router = APIRouter(prefix="/api", tags=["api"])


@router.post("/login", response_model=TokenResponse)
@limiter.limit("10/minute")
def login(request: Request, response: Response, payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email, User.status == "active").first()
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")
    token = create_access_token(subject=str(user.id))
    response.set_cookie(
        key="access_token",
        value=token,
        httponly=True,
        secure=settings.ENVIRONMENT == "production",
        samesite="lax",
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        path="/",
    )
    return TokenResponse(access_token=token)


@router.post("/logout")
def logout(response: Response):
    response.delete_cookie("access_token", path="/", samesite="lax")
    return {"status": "ok"}


@router.post("/forgot-password", response_model=ForgotPasswordResponse)
@limiter.limit("5/minute")
async def forgot_password(request: Request, payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(
        User.email == payload.email,
        User.status == "active",
    ).first()

    # Always return 200 to avoid email enumeration
    if not user:
        return ForgotPasswordResponse(message="If that email is registered, a reset link has been sent.")

    # Invalidate existing unused tokens
    db.query(PasswordResetToken).filter(
        PasswordResetToken.user_id == user.id,
        PasswordResetToken.used.is_(False),
    ).update({"used": True})

    plain_token = secrets.token_urlsafe(32)
    token_hash = hashlib.sha256(plain_token.encode()).hexdigest()
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=settings.PASSWORD_RESET_EXPIRE_MINUTES)

    db.add(PasswordResetToken(
        user_id=user.id,
        token_hash=token_hash,
        expires_at=expires_at,
    ))
    db.commit()

    reset_url = f"{settings.APP_URL}/reset-password?token={plain_token}"
    await send_password_reset_email(user.email, reset_url)

    # Only expose token in non-production environments
    dev_token = plain_token if settings.ENVIRONMENT != "production" else None
    return ForgotPasswordResponse(
        message="If that email is registered, a reset link has been sent.",
        dev_reset_token=dev_token,
    )


@router.post("/reset-password")
@limiter.limit("10/minute")
def reset_password(request: Request, payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    if len(payload.new_password) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters")

    token_hash = hashlib.sha256(payload.token.encode()).hexdigest()
    now = datetime.now(timezone.utc)

    record = db.query(PasswordResetToken).filter(
        PasswordResetToken.token_hash == token_hash,
        PasswordResetToken.used.is_(False),
        PasswordResetToken.expires_at > now,
    ).first()

    if not record:
        raise HTTPException(status_code=400, detail="Invalid or expired reset token")

    record.used = True
    record.user.hashed_password = hash_password(payload.new_password)
    db.commit()

    return {"message": "Password updated successfully"}


@api_router.get("/me", response_model=UserMe)
def me(current_user: User = Depends(get_current_user)):
    return current_user
