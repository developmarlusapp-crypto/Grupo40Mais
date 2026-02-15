FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

# deps comuns (bcrypt, cryptography, pillow)
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential gcc \
    libffi-dev \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# deps
COPY requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

# código
COPY . /app

# garantir pasta media no container (vai ser volume no deploy)
RUN mkdir -p /app/media

EXPOSE 8000

# ✅ não depende de chmod (evita treta de permissão/CRLF)
CMD ["sh", "/app/entrypoint.sh"]
