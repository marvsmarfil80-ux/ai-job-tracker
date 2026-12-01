from sqlalchemy import func, select
from sqlalchemy.orm import Session, defer

from app.models import Application, Email, Job


def build_item(
    email: Email, application: Application | None, job: Job | None, alert_jobs: list[dict]
) -> dict:
    linked = None
    if application is not None and job is not None:
        linked = {
            "id": application.id,
            "status": application.status,
            "job_title": job.title,
            "company": job.company,
        }
    return {
        "id": email.id,
        "kind": email.kind,
        "status": email.status,
        "email_class": email.email_class,
        "received_at": email.received_at,
        "sender": email.sender,
        "subject": email.subject,
        "snippet": email.snippet,
        "match_reason": email.match_reason,
        "application": linked,
        "jobs": alert_jobs,
    }


def base_query():
    return (
        select(Email, Application, Job)
        .options(defer(Email.body_html))
        .outerjoin(Application, Application.id == Email.application_id)
        .outerjoin(Job, Job.id == Application.job_id)
    )


def load_alert_jobs(db: Session, emails: list[Email]) -> dict[int, list[dict]]:
    alert_ids = [email.id for email in emails if email.kind == "job_alert"]
    if not alert_ids:
        return {}
    rows = db.execute(
        select(Job.id, Job.title, Job.company, Job.url, Job.source_email_id)
        .where(Job.source_email_id.in_(alert_ids))
        .order_by(Job.id)
    ).all()
    grouped: dict[int, list[dict]] = {}
    for row in rows:
        grouped.setdefault(row.source_email_id, []).append(
            {"id": row.id, "title": row.title, "company": row.company, "url": row.url}
        )
    return grouped


def list_emails(
    db: Session,
    kind: str | None,
    status: str | None,
    label: str | None,
    linked: bool | None,
    limit: int,
    offset: int,
) -> tuple[list[dict], int]:
    conditions = []
    if kind is not None:
        conditions.append(Email.kind == kind)
    if status is not None:
        conditions.append(Email.status == status)
    if label is not None:
        conditions.append(Email.email_class == label)
    if linked is True:
        conditions.append(Email.application_id.is_not(None))
    if linked is False:
        conditions.append(Email.application_id.is_(None))
    total = db.scalar(select(func.count()).select_from(Email).where(*conditions))
    rows = db.execute(
        base_query()
        .where(*conditions)
        .order_by(Email.received_at.desc(), Email.id.desc())
        .limit(limit)
        .offset(offset)
    ).all()
    alert_jobs = load_alert_jobs(db, [email for email, _, _ in rows])
    items = [
        build_item(email, application, job, alert_jobs.get(email.id, []))
        for email, application, job in rows
    ]
    return items, total


def get_email_item(db: Session, email_id: int) -> dict | None:
    row = db.execute(base_query().where(Email.id == email_id)).first()
    if row is None:
        return None
    email, application, job = row
    alert_jobs = load_alert_jobs(db, [email])
    return build_item(email, application, job, alert_jobs.get(email.id, []))