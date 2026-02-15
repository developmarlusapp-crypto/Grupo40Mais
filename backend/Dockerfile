# PATH: backend/Dockerfile
FROM python:3.11-slim

# Evita .pyc e melhora logs em container
ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

# Dependências do sistema necessárias (bcrypt/crypto/build wheels)
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    gcc \
    libffi-dev \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Instala dependências Python primeiro (melhor cache)
COPY requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

# Copia o código do backend para dentro da imagem
COPY . /app

# ✅ Garante que o entrypoint sempre exista no container (blindado)
# (mesmo se alguém bagunçar o build context no futuro)
COPY entrypoint.sh /app/entrypoint.sh

# Pasta de media (vai ser volume na VPS)
RUN mkdir -p /app/media

EXPOSE 8000

# ✅ Rodar via sh evita treta de permissão/CRLF do Windows
CMD ["sh", "/app/entrypoint.sh"]
