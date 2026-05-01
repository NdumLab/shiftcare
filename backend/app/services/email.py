import logging
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText

import aiosmtplib

from app.core.config import settings

logger = logging.getLogger("shiftcare.email")


async def send_email(to: str, subject: str, html: str) -> bool:
    if not settings.SMTP_HOST:
        logger.warning("SMTP not configured — skipping email to %s (subject: %s)", to, subject)
        return False

    message = MIMEMultipart("alternative")
    message["From"] = settings.FROM_EMAIL
    message["To"] = to
    message["Subject"] = subject
    message.attach(MIMEText(html, "html"))

    try:
        await aiosmtplib.send(
            message,
            hostname=settings.SMTP_HOST,
            port=settings.SMTP_PORT,
            username=settings.SMTP_USER or None,
            password=settings.SMTP_PASSWORD or None,
            use_tls=settings.SMTP_USE_TLS,
            start_tls=settings.SMTP_START_TLS,
            timeout=15,
        )
        logger.info("Email sent to %s: %s", to, subject)
        return True
    except Exception:
        logger.exception("Failed to send email to %s", to)
        return False


async def send_password_reset_email(to: str, reset_url: str) -> bool:
    html = f"""
    <div style="font-family:sans-serif;max-width:480px;margin:0 auto">
      <h2>Reset your ShiftCare password</h2>
      <p>Click the link below to set a new password. It expires in {settings.PASSWORD_RESET_EXPIRE_MINUTES} minutes.</p>
      <p><a href="{reset_url}" style="background:#4f46e5;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;display:inline-block">Reset Password</a></p>
      <p style="color:#666;font-size:12px">If you didn't request this, ignore this email.</p>
    </div>
    """
    return await send_email(to, "Reset your ShiftCare password", html)
