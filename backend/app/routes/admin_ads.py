# PATH: app/routes/admin_ads.py

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.user import User
from app.models.ad_script import AdScript
from app.models.ad_placement import AdPlacement
from app.models.ad_script_placement import AdScriptPlacement
from app.schemas.ad import (
    AdminAdScriptCreateRequest,
    AdminAdScriptUpdateRequest,
    AdminAdScriptResponse,
    AdminAdPlacementResponse,
)
from app.utils.deps import get_current_admin

router = APIRouter(prefix="/admin/ads", tags=["Admin - Ads"])


def _get_placement_ids_by_keys(db: Session, keys: list[str]) -> list[int]:
    if not keys:
        return []

    rows = (
        db.query(AdPlacement)
        .filter(AdPlacement.key.in_(keys), AdPlacement.active == 1)
        .all()
    )
    found = {r.key: r.id for r in rows}

    missing = [k for k in keys if k not in found]
    if missing:
        raise HTTPException(status_code=400, detail=f"Placements inválidos: {', '.join(missing)}")

    return [found[k] for k in keys]


def _serialize_ad_with_placements(db: Session, ad: AdScript) -> AdminAdScriptResponse:
    placement_rows = (
        db.query(AdPlacement.key)
        .join(AdScriptPlacement, AdScriptPlacement.placement_id == AdPlacement.id)
        .filter(AdScriptPlacement.script_id == ad.id, AdScriptPlacement.active == 1)
        .order_by(AdScriptPlacement.priority.asc(), AdPlacement.key.asc())
        .all()
    )
    keys = [r[0] for r in placement_rows]
    return AdminAdScriptResponse(
        id=ad.id,
        name=ad.name,
        provider=ad.provider,
        script_html=ad.script_html,
        active=ad.active,
        notes=ad.notes,
        placements=keys,
    )


@router.get("", response_model=list[AdminAdScriptResponse])
def list_ads(db: Session = Depends(get_db), admin: User = Depends(get_current_admin)):
    items = db.query(AdScript).order_by(AdScript.id.desc()).all()
    return [_serialize_ad_with_placements(db, ad) for ad in items]


@router.post("", response_model=AdminAdScriptResponse)
def create_ad(
    payload: AdminAdScriptCreateRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    # ✅ cria ad_script
    ad = AdScript(
        name=payload.name,
        provider=payload.provider,
        script_html=payload.script_html,
        active=payload.active,
        notes=payload.notes,
        created_by_admin_id=admin.id,
    )
    db.add(ad)
    db.commit()
    db.refresh(ad)

    # ✅ cria vínculos em ad_script_placements
    placement_ids = _get_placement_ids_by_keys(db, payload.placements)
    for pid in placement_ids:
        db.add(
            AdScriptPlacement(
                script_id=ad.id,
                placement_id=pid,
                active=1,
                priority=100,
            )
        )
    db.commit()
    db.refresh(ad)

    return _serialize_ad_with_placements(db, ad)


@router.put("/{ad_id}", response_model=AdminAdScriptResponse)
def update_ad(
    ad_id: int,
    payload: AdminAdScriptUpdateRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    ad = db.query(AdScript).filter(AdScript.id == ad_id).first()
    if not ad:
        raise HTTPException(status_code=404, detail="Ad não encontrado")

    data = payload.dict(exclude_unset=True)

    # ✅ separa placements do resto
    placements = data.pop("placements", None)

    for field, value in data.items():
        setattr(ad, field, value)

    db.commit()
    db.refresh(ad)

    # ✅ se veio placements, substitui os vínculos
    if placements is not None:
        # apaga vínculos antigos (hard delete)
        db.query(AdScriptPlacement).filter(AdScriptPlacement.script_id == ad.id).delete()

        placement_ids = _get_placement_ids_by_keys(db, placements)
        for pid in placement_ids:
            db.add(
                AdScriptPlacement(
                    script_id=ad.id,
                    placement_id=pid,
                    active=1,
                    priority=100,
                )
            )
        db.commit()
        db.refresh(ad)

    return _serialize_ad_with_placements(db, ad)


@router.delete("/{ad_id}")
def delete_ad(
    ad_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    ad = db.query(AdScript).filter(AdScript.id == ad_id).first()
    if not ad:
        raise HTTPException(status_code=404, detail="Ad não encontrado")

    db.delete(ad)
    db.commit()
    return {"ok": True}


@router.get("/placements", response_model=list[AdminAdPlacementResponse])
def list_placements(db: Session = Depends(get_db), admin: User = Depends(get_current_admin)):
    return db.query(AdPlacement).order_by(AdPlacement.context, AdPlacement.key).all()