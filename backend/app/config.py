# PATH: app/config.py

from pathlib import Path
from pydantic_settings import BaseSettings

BASE_DIR = Path(__file__).resolve().parent.parent  # backend/


class Settings(BaseSettings):
    ENV: str = "local"

    JWT_SECRET: str = "dev-secret-change-me"
    JWT_EXPIRES_MIN: int = 60 * 24 * 30  # 30 dias

    DB_HOST: str
    DB_PORT: int = 3306
    DB_NAME: str
    DB_USER: str
    DB_PASS: str

    # ✅ Sempre salva em backend/media (local e prod)
    MEDIA_ROOT: str = str(BASE_DIR / "media")

    CORS_ORIGINS: str = "*"

    # ✅ webhook do n8n para "novo cadastro"
    N8N_WEBHOOK_USER_CREATED: str | None = None

    # ✅ NOVO – webhook para convite de chat privado
    N8N_WEBHOOK_PRIVATE_CHAT_INVITE_CREATED: str | None = None

    # ✅ retenção para limpeza da outbox (em dias)
    OUTBOX_RETENTION_DAYS: int = 30

    @property
    def DATABASE_URL(self) -> str:
        return (
            f"mysql+pymysql://{self.DB_USER}:{self.DB_PASS}"
            f"@{self.DB_HOST}:{self.DB_PORT}/{self.DB_NAME}"
        )

    def cors_origins_list(self) -> list[str]:
        raw = (self.CORS_ORIGINS or "*").strip()
        if raw == "*":
            return ["*"]
        return [o.strip() for o in raw.split(",") if o.strip()]

    class Config:
        env_file = ".env"
        extra = "ignore"


settings = Settings()