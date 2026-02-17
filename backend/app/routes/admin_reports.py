# PATH: app/routes/admin_reports.py

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, aliased
from sqlalchemy import func

from app.db.session import get_db
from app.models.report import Report
from app.models.user import User
from app.schemas.admin import (
    AdminReportsListResponse,
    AdminReportListItem,
    AdminReportUpdateRequest,
    AdminReportUserMini,
)
from app.utils.deps import get_current_admin

router = APIRouter(prefix="/admin/reports", tags=["Admin - Reports"])


@router.get("", response_model=AdminReportsListResponse)
def list_reports(
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
    status: str | None = Query(default=None, max_length=20),
    limit: int = Query(default=100, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
):
    reporter_u = aliased(User)
    target_u = aliased(User)

    q = (
        db.query(Report, reporter_u, target_u)
        .join(reporter_u, Report.reporter_user_id == reporter_u.id)
        .join(target_u, Report.target_user_id == target_u.id)
    )

    if status:
        s = status.strip().upper()
        if s not in {"OPEN", "RESOLVED", "IGNORED"}:
            raise HTTPException(status_code=400, detail="Status inválido")
        q = q.filter(Report.status == s)

    # ✅ total real (sem limit/offset)
    total_q = db.query(func.count(Report.id))
    if status:
        total_q = total_q.filter(Report.status == s)
    total = total_q.scalar() or 0

    rows = q.order_by(Report.id.desc()).offset(offset).limit(limit).all()

    items: list[AdminReportListItem] = []
    for r, rep, tgt in rows:
        items.append(
            AdminReportListItem(
                id=r.id,
                reporter_user_id=r.reporter_user_id,
                target_user_id=r.target_user_id,
                reporter=AdminReportUserMini(id=rep.id, nome=rep.nome, telefone=rep.telefone),
                target=AdminReportUserMini(id=tgt.id, nome=tgt.nome, telefone=tgt.telefone),
                reason=r.reason,
                details=r.details,
                context=r.context,
                conversation_id=r.conversation_id,
                status=r.status,
                created_at=r.created_at,
            )
        )

    has_more = (offset + len(items)) < int(total)

    return AdminReportsListResponse(items=items, total=int(total), has_more=bool(has_more))


@router.patch("/{report_id}", response_model=AdminReportListItem)
def update_report(
    report_id: int,
    payload: AdminReportUpdateRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    r = db.query(Report).filter(Report.id == report_id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Denúncia não encontrada")

    s = payload.status.strip().upper()
    if s not in {"RESOLVED", "IGNORED"}:
        raise HTTPException(status_code=400, detail="Status inválido")

    r.status = s
    db.add(r)
    db.commit()
    db.refresh(r)

    # buscar reporter/target pra devolver o item já completo (sem quebrar o front)
    rep = db.query(User).filter(User.id == r.reporter_user_id).first()
    tgt = db.query(User).filter(User.id == r.target_user_id).first()

    return AdminReportListItem(
        id=r.id,
        reporter_user_id=r.reporter_user_id,
        target_user_id=r.target_user_id,
        reporter=AdminReportUserMini(id=rep.id, nome=rep.nome, telefone=rep.telefone) if rep else None,
        target=AdminReportUserMini(id=tgt.id, nome=tgt.nome, telefone=tgt.telefone) if tgt else None,
        reason=r.reason,
        details=r.details,
        context=r.context,
        conversation_id=r.conversation_id,
        status=r.status,
        created_at=r.created_at,
    )
