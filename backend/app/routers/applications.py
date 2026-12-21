from fastapi import APIRouter, Depends, HTTPException, Path, Query
from fastapi.responses import JSONResponse
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import Application, Job
from app.schemas.applications import (
    MAX_ID,
    ApplicationArchiveRequest,
    ApplicationArchiveResponse,
    ApplicationCreate,
    ApplicationDetail,
    ApplicationList,
    ApplicationOut,
    ApplicationStatus,
    ApplicationUpdate,
)

from app.security import require_api_key
from app.services.applications import (
    ARCHIVED_MESSAGE,
    HISTORY_MESSAGE,
    application_has_history,
    build_detail,
    build_out,
    create_application,
    delete_application,
    set_applications_archived,
    update_application,
)

ARCHIVED_DUPLICATE_MESSAGE = "This job has an archived application. Restore it instead."

router = APIRouter(
    prefix="/applications", tags=["applications"], dependencies=[Depends(require_api_key)]
)

ApplicationId = Path(ge=1, le=MAX_ID)


def duplicate_response(existing: Application) -> JSONResponse:
    detail = (
        ARCHIVED_DUPLICATE_MESSAGE
        if existing.archived_at is not None
        else "Application already exists for this job"
    )
    return JSONResponse(
        status_code=409,
        content={"detail": detail, "existing_id": existing.id},
    )


def get_application_or_404(db: Session, application_id: int) -> Application:
    application = db.get(Application, application_id)
    if application is None:
        raise HTTPException(status_code=404, detail="Application not found")
    return application


@router.post("", response_model=ApplicationOut, status_code=201)
def create(payload: ApplicationCreate, db: Session = Depends(get_db)):
    job = db.get(Job, payload.job_id)
    if job is None:
        raise HTTPException(status_code=404, detail="Job not found")
    if job.dismissed_at is not None:
        raise HTTPException(status_code=409, detail="This job is dismissed. Restore it first.")
    existing = db.scalar(select(Application).where(Application.job_id == payload.job_id))
    if existing is not None:
        return duplicate_response(existing)
    try:
        application = create_application(db, payload)
    except IntegrityError:
        db.rollback()
        existing = db.scalar(select(Application).where(Application.job_id == payload.job_id))
        if existing is not None:
            return duplicate_response(existing)
        raise
    return build_out(application, job)


@router.post("/archive", response_model=ApplicationArchiveResponse)
def archive_applications(
    payload: ApplicationArchiveRequest, db: Session = Depends(get_db)
):
    return set_applications_archived(db, payload.ids, payload.archived)


@router.get("", response_model=ApplicationList)
def list_applications(
    status: ApplicationStatus | None = None,
    job_id: int | None = Query(default=None, ge=1, le=MAX_ID),
    q: str | None = Query(default=None, min_length=1, max_length=200),
    archived: bool = False,
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0, le=1000000),
    db: Session = Depends(get_db),
):
    conditions = [
        Application.archived_at.is_not(None)
        if archived
        else Application.archived_at.is_(None)
    ]
    if status is not None:
        conditions.append(Application.status == status)
    if job_id is not None:
        conditions.append(Application.job_id == job_id)
    if q is not None:
        escaped = q.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        pattern = f"%{escaped}%"
        conditions.append(
            or_(Job.title.ilike(pattern, escape="\\"), Job.company.ilike(pattern, escape="\\"))
        )

    total = db.scalar(
        select(func.count())
        .select_from(Application)
        .join(Job, Job.id == Application.job_id)
        .where(*conditions)
    )
    if archived:
        ordering = (Application.archived_at.desc(), Application.id.desc())
    else:
        ordering = (Application.applied_at.desc().nulls_last(), Application.id.desc())
    rows = db.execute(
        select(Application, Job)
        .join(Job, Job.id == Application.job_id)
        .where(*conditions)
        .order_by(*ordering)
        .limit(limit)
        .offset(offset)
    ).all()
    items = [build_out(application, job) for application, job in rows]
    return ApplicationList(items=items, total=total, limit=limit, offset=offset)


@router.get("/{application_id}", response_model=ApplicationDetail)
def get_application(application_id: int = ApplicationId, db: Session = Depends(get_db)):
    application = get_application_or_404(db, application_id)
    job = db.get(Job, application.job_id)
    return build_detail(db, application, job)


@router.patch("/{application_id}", response_model=ApplicationDetail)
def change_application(
    payload: ApplicationUpdate,
    application_id: int = ApplicationId,
    db: Session = Depends(get_db),
):
    application = get_application_or_404(db, application_id)
    if application.archived_at is not None:
        raise HTTPException(status_code=409, detail=ARCHIVED_MESSAGE)
    update_application(db, application, payload.model_dump(exclude_unset=True))
    job = db.get(Job, application.job_id)
    return build_detail(db, application, job)

@router.delete("/{application_id}", status_code=204)
def remove_application(application_id: int = ApplicationId, db: Session = Depends(get_db)):
    application = get_application_or_404(db, application_id)
    if application.archived_at is None and application_has_history(db, application):
        raise HTTPException(status_code=409, detail=HISTORY_MESSAGE)
    delete_application(db, application)

