# PATH: app/routes/reports.py

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.report import Report
from app.models.user import User
from app.schemas.moderation import ReportCreateRequest, ReportResponse, MyReportsListResponse
from app.utils.deps import get_current_active_user

router = APIRouter(prefix="/reports", tags=["Reports"])


@router.post("", response_model=ReportResponse)
def create_report(
    payload: ReportCreateRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_active_user),
):
    if payload.target_user_id == user.id:
        raise HTTPException(status_code=400, detail="Não é possível denunciar a si mesmo")

    target = db.query(User).filter(User.id == payload.target_user_id, User.deleted_at.is_(None)).first()
    if not target:
        raise HTTPException(status_code=404, detail="Usuário não encontrado")

    ctx = (payload.context or "").strip().upper()
    if ctx not in {"PUBLIC_CHAT", "PRIVATE_CHAT", "PROFILE"}:
        raise HTTPException(status_code=400, detail="Contexto inválido")

    r = Report(
        reporter_user_id=user.id,
        target_user_id=payload.target_user_id,
        reason=payload.reason.strip(),
        details=(payload.details.strip() if payload.details else None),
        context=ctx,
        conversation_id=payload.conversation_id,
        status="OPEN",
    )
    db.add(r)
    db.commit()
    db.refresh(r)

    return ReportResponse(
        id=r.id,
        reporter_user_id=r.reporter_user_id,
        target_user_id=r.target_user_id,
        reason=r.reason,
        details=r.details,
        context=r.context,
        conversation_id=r.conversation_id,
        status=r.status,
        created_at=str(r.created_at),
    )


@router.get("/mine", response_model=MyReportsListResponse)
def my_reports(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_active_user),
):
    rows = (
        db.query(Report)
        .filter(Report.reporter_user_id == user.id)
        .order_by(Report.id.desc())
        .limit(200)
        .all()
    )

    items = [
        ReportResponse(
            id=r.id,
            reporter_user_id=r.reporter_user_id,
            target_user_id=r.target_user_id,
            reason=r.reason,
            details=r.details,
            context=r.context,
            conversation_id=r.conversation_id,
            status=r.status,
            created_at=str(r.created_at),
        )
        for r in rows
    ]

    return MyReportsListResponse(items=items)
