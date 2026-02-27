# PATH: app/main.py

from pathlib import Path
from threading import Thread

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.config import settings
from app.services.outbox_dispatcher import run_dispatch_loop  # ✅ NOVO

from app.routes.auth import router as auth_router
from app.routes.chat_public import router as chat_public_router
from app.routes.chat_private import router as chat_private_router
from app.routes.blocks import router as blocks_router
from app.routes.reports import router as reports_router
from app.routes.me import router as me_router

# ✅ USERS (NOVO ROUTER)
from app.routes.users import router as users_router

# Rota online
from app.routes.presence import router as presence_router

# ✅ ADMIN
from app.routes.admin_users import router as admin_users_router
from app.routes.admin_reports import router as admin_reports_router
from app.routes.admin_subscriptions import router as admin_subscriptions_router
from app.routes.admin_settings import router as admin_settings_router

# ADS
from app.routes import admin_ads
from app.routes import public_ads

app = FastAPI(title="Grupo 40+ API", version="0.1.0")

# ✅ garante que a pasta existe (local Windows e docker)
media_dir = Path(settings.MEDIA_ROOT)
media_dir.mkdir(parents=True, exist_ok=True)

# ✅ servir mídia (fotos)
app.mount("/media", StaticFiles(directory=str(media_dir)), name="media")

# ✅ CORS (mínimo pro MVP)
origins = settings.cors_origins_list()
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(me_router)
app.include_router(chat_public_router)
app.include_router(chat_private_router)
app.include_router(blocks_router)
app.include_router(reports_router)

# ✅ USERS
app.include_router(users_router)

# Rota online
app.include_router(presence_router)

# ✅ ADMIN
app.include_router(admin_users_router)
app.include_router(admin_reports_router)
app.include_router(admin_subscriptions_router)
app.include_router(admin_settings_router)

# Ads
app.include_router(admin_ads.router)
app.include_router(public_ads.router)


# ✅ NOVO — Worker da Outbox (envia pro n8n sem travar /register)
@app.on_event("startup")
def _startup_outbox_worker():
    t = Thread(target=run_dispatch_loop, kwargs={"poll_seconds": 5}, daemon=True)
    t.start()


@app.get("/health")
def health():
    return {"status": "ok"}