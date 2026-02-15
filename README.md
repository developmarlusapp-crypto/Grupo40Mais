# Grupo 40+ (Connect 40)

Aplicação composta por:

- Backend (FastAPI + MySQL + Alembic)
- Frontend (React + Vite + ShadCN)

## Estrutura

/backend → API  
/frontend → Aplicação web  

---

## Rodar Backend (Local)

cd backend
cp .env.example .env
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload

API → http://localhost:8000

---

## Rodar Frontend (Local)

cd frontend
cp .env.example .env
npm install
npm run dev

App → http://localhost:8080

---

## Produção

Frontend → chat.grupo40mais.com.br  
Backend → api.grupo40mais.com.br

Deploy feito via Docker + GitHub Actions + GHCR.
