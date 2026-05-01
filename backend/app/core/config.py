from typing import Annotated, List
from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env")

    DATABASE_URL: str
    SECRET_KEY: str
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 480
    ENVIRONMENT: str = "development"
    ALLOWED_ORIGINS: Annotated[List[str], NoDecode] = ["http://localhost:5173", "http://localhost:3000"]
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_USE_TLS: bool = False
    SMTP_START_TLS: bool = True
    FROM_EMAIL: str = "noreply@shiftcare.local"
    APP_URL: str = "http://localhost:5173"
    PASSWORD_RESET_EXPIRE_MINUTES: int = 60

    @field_validator("ALLOWED_ORIGINS", mode="before")
    @classmethod
    def parse_allowed_origins(cls, value):
        if isinstance(value, str):
            return [origin.strip() for origin in value.split(",") if origin.strip()]
        return value

    @model_validator(mode="after")
    def validate_production_settings(self):
        if self.ENVIRONMENT != "production":
            return self

        weak_secrets = {
            "change-this-to-a-long-random-secret-key",
            "shiftcare-secret-key-for-dev-2024",
            "dev",
            "secret",
        }
        if self.SECRET_KEY in weak_secrets or len(self.SECRET_KEY) < 32:
            raise ValueError("SECRET_KEY must be a strong production secret")
        if "shiftcare:shiftcare" in self.DATABASE_URL:
            raise ValueError("DATABASE_URL must not use default development credentials in production")
        if not self.SMTP_HOST:
            raise ValueError("SMTP_HOST is required in production for password reset email")
        if not self.SMTP_PASSWORD:
            raise ValueError("SMTP_PASSWORD is required in production for password reset email")
        if self.FROM_EMAIL.endswith(".local"):
            raise ValueError("FROM_EMAIL must be a real sender address in production")
        if self.APP_URL.startswith("http://localhost"):
            raise ValueError("APP_URL must be the public production URL")
        return self


settings = Settings()
