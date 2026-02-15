# PATH: backend/entrypoint.sh
#!/usr/bin/env sh
set -e

# Garantia de pasta de mídia
mkdir -p "${MEDIA_ROOT:-/app/media}"

# Migrações (recomendado: ligar "1" somente quando subir versão nova)
if [ "${RUN_MIGRATIONS:-0}" = "1" ]; then
  echo "[entrypoint] Running alembic upgrade head..."
  alembic upgrade head
fi

echo "[entrypoint] Starting API..."
exec uvicorn app.main:app --host 0.0.0.0 --port 8000
