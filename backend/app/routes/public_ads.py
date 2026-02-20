# PATH: app/routes/public_ads.py

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import and_, or_
from datetime import datetime

from app.db.session import get_db
from app.models.ad_script import AdScript
from app.models.ad_placement import AdPlacement
from app.models.ad_script_placement import AdScriptPlacement
from app.schemas.ad import PublicAdResponse

router = APIRouter(prefix="/ads", tags=["Public - Ads"])


@router.get("/public", response_model=list[PublicAdResponse])
def get_ads_by_placement(
    placement: str = Query(...),
    db: Session = Depends(get_db),
):
    placement_obj = (
        db.query(AdPlacement)
        .filter(AdPlacement.key == placement, AdPlacement.active == 1)
        .first()
    )
    if not placement_obj:
        return []

    now = datetime.utcnow()

    rows = (
        db.query(AdScript, AdScriptPlacement)
        .join(AdScriptPlacement, AdScript.id == AdScriptPlacement.script_id)
        .filter(
            and_(
                AdScript.active == 1,
                AdScriptPlacement.placement_id == placement_obj.id,
                AdScriptPlacement.active == 1,
                # respeita janelas se estiverem preenchidas
                or_(AdScriptPlacement.starts_at.is_(None), AdScriptPlacement.starts_at <= now),
                or_(AdScriptPlacement.ends_at.is_(None), AdScriptPlacement.ends_at >= now),
            )
        )
        .order_by(AdScriptPlacement.priority.asc())
        .all()
    )

    return [
        PublicAdResponse(
            id=script.id,
            script_html=script.script_html,
            priority=asp.priority,
        )
        for script, asp in rows
    ]