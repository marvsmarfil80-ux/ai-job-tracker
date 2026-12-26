import httpx
from fastapi import APIRouter, Depends, HTTPException, Path
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import Source
from app.routers.hunts import feed_client
from app.schemas.sources import (
    SourceCreate,
    SourceList,
    SourceOut,
    SourcePreview,
    SourceTest,
    SourceUpdate,
)
from app.security import require_api_key
from app.services.feeds import FeedError
from app.services.hunts import count_runs_today, effective_limit
from app.services.rss import source_name
from app.services.sites import read_site

router = APIRouter(prefix="/sources", tags=["sources"], dependencies=[Depends(require_api_key)])

SourceId = Path(ge=1, le=9223372036854775807)
DUPLICATE_DETAIL = "A source with this name already exists"
PREVIEW_TITLES = 5


def to_out(db: Session, source: Source) -> SourceOut:
    out = SourceOut.model_validate(source)
    return out.model_copy(
        update={
            "effective_max_runs_per_day": effective_limit(source.max_runs_per_day),
            "runs_today": count_runs_today(db, source.name),
        }
    )


def load_feed(client: httpx.Client, url: str):
    try:
        parsed = read_site(client, url, "rss_preview")
    except FeedError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from None
    if not parsed.jobs:
        raise HTTPException(status_code=400, detail="No jobs found for this link and date range. Nothing was saved.")
    return url.strip(), parsed


@router.get("", response_model=SourceList)
def list_sources(db: Session = Depends(get_db)):
    sources = db.scalars(select(Source).order_by(Source.id)).all()
    items = [to_out(db, source) for source in sources]
    return SourceList(items=items, total=len(items))


@router.post("/test", response_model=SourcePreview)
def test_source(payload: SourceTest, client: httpx.Client = Depends(feed_client)):
    _, parsed = load_feed(client, payload.feed_url)
    titles = [job.title for job in parsed.jobs[:PREVIEW_TITLES]]
    return SourcePreview(count=len(parsed.jobs), titles=titles)


@router.post("", response_model=SourceOut, status_code=201)
def create_source(
    payload: SourceCreate,
    db: Session = Depends(get_db),
    client: httpx.Client = Depends(feed_client),
):
    try:
        name = source_name(payload.name)
    except FeedError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from None
    same = or_(Source.name == name, func.lower(Source.badge) == payload.name.lower())
    if db.scalars(select(Source.id).where(same)).first() is not None:
        raise HTTPException(status_code=409, detail=DUPLICATE_DETAIL)
    feed_url, _ = load_feed(client, payload.feed_url)
    source = Source(name=name, badge=payload.name, feed_url=feed_url, enabled=True)
    db.add(source)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail=DUPLICATE_DETAIL) from None
    db.refresh(source)
    return to_out(db, source)


@router.patch("/{source_id}", response_model=SourceOut)
def update_source(payload: SourceUpdate, source_id: int = SourceId, db: Session = Depends(get_db)):
    source = db.get(Source, source_id)
    if source is None:
        raise HTTPException(status_code=404, detail="Source not found")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(source, field, value)
    db.commit()
    db.refresh(source)
    return to_out(db, source)