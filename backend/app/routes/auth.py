# PATH: app/routes/auth.py

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.user import User
from app.schemas.auth import RegisterRequest, LoginRequest, TokenResponse
from app.schemas.user import UserMeResponse
from app.utils.security import hash_password, verify_password, create_access_token
from app.utils.deps import normalize_phone, get_current_user
from app.services.subscription_service import create_trial_if_enabled  # ✅ NOVO
from app.services.outbox_service import enqueue_user_created  # ✅ NOVO

router = APIRouter(prefix="/auth", tags=["Auth"])


# PATH: app/routes/auth.py

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.user import User
from app.schemas.auth import RegisterRequest, LoginRequest, TokenResponse
from app.schemas.user import UserMeResponse
from app.utils.security import hash_password, verify_password, create_access_token
from app.utils.deps import normalize_phone, get_current_user
from app.services.subscription_service import create_trial_if_enabled  # ✅ NOVO
from app.services.outbox_service import enqueue_user_created  # ✅ NOVO

router = APIRouter(prefix="/auth", tags=["Auth"])


@router.post("/register", response_model=TokenResponse)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    telefone = normalize_phone(payload.telefone)

    existing = db.query(User).filter(User.telefone == telefone, User.deleted_at.is_(None)).first()
    if existing:
        raise HTTPException(status_code=409, detail="Telefone já cadastrado")

    email = (payload.email or "").strip().lower()
    if "@" not in email or "." not in email:
        raise HTTPException(status_code=400, detail="E-mail inválido")

    email_exists = db.query(User).filter(User.email == email, User.deleted_at.is_(None)).first()
    if email_exists:
        raise HTTPException(status_code=409, detail="E-mail já cadastrado")

    user = User(
        nome=payload.nome,
        telefone=telefone,
        email=email,  # ✅ NOVO
        senha_hash=hash_password(payload.senha),
        idade=payload.idade,
        genero=payload.genero,
        cidade=payload.cidade,
        foto_url=None,
        conta_ativa=1,
        role="USER",
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    # ✅ TRIAL automático (se trial_enabled=1)
    create_trial_if_enabled(db, user.id)

    # ✅ NOVO – enfileira evento para n8n (outbox)
    try:
        enqueue_user_created(db, user)
    except Exception:
        # não quebra cadastro se a outbox falhar por algum motivo
        pass

    token = create_access_token(str(user.id))
    return TokenResponse(access_token=token)


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    telefone = normalize_phone(payload.telefone)

    user = db.query(User).filter(User.telefone == telefone, User.deleted_at.is_(None)).first()
    if not user or not verify_password(payload.senha, user.senha_hash):
        raise HTTPException(status_code=401, detail="Credenciais inválidas")

    if user.conta_ativa == 0:
        raise HTTPException(status_code=403, detail="Conta pausada")

    token = create_access_token(str(user.id))
    return TokenResponse(access_token=token)


@router.get("/me", response_model=UserMeResponse)
def me(user: User = Depends(get_current_user)):
    return user


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    telefone = normalize_phone(payload.telefone)

    user = db.query(User).filter(User.telefone == telefone, User.deleted_at.is_(None)).first()
    if not user or not verify_password(payload.senha, user.senha_hash):
        raise HTTPException(status_code=401, detail="Credenciais inválidas")

    if user.conta_ativa == 0:
        raise HTTPException(status_code=403, detail="Conta pausada")

    token = create_access_token(str(user.id))
    return TokenResponse(access_token=token)


@router.get("/me", response_model=UserMeResponse)
def me(user: User = Depends(get_current_user)):
    return user