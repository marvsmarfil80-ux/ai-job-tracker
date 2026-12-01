from itertools import count

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text

from app.config import get_settings
from app.db import SessionLocal, engine
from app.main import app
from app.services.email_processing import run_email_processing

_numbers = count(1)


@pytest.fixture
def client():
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def headers():
    return {"X-API-Key": get_settings().api_key.get_secret_value()}


def alert_html(*jobs):
    rows = "".join(
        f'<tr><td><a href="https://www.linkedin.com/jobs/view/{job_id}/">{title}</a></td></tr>'
        f"<tr><td>{company} \u00b7 Manila (Remote)</td></tr>"
        for job_id, title, company in jobs
    )
    return f"<html><body><table>{rows}</table></body></html>"


def add_email(kind, body_html=None, reason="allowed_sender", subject="Hello"):
    with engine.begin() as connection:
        return connection.execute(
            text(
                "insert into emails (gmail_message_id, kind, sender, subject, body_html, "
                "received_at, status, match_reason) values (:gid, :kind, 'alerts@example.com', "
                ":subject, :body, now(), 'unprocessed', :reason) returning id"
            ),
            {
                "gid": f"p14-alert-{next(_numbers)}",
                "kind": kind,
                "subject": subject,
                "body": body_html,
                "reason": reason,
            },
        ).scalar_one()


def process():
    with SessionLocal() as db:
        return run_email_processing(db, None, 10, lambda seconds: None)


def jobs_by_url():
    with engine.connect() as connection:
        rows = connection.execute(
            text("select url_normalized, source_email_id from jobs order by id")
        ).all()
    return {url: source for url, source in rows}


def test_alert_jobs_get_the_alert_email_id():
    email_id = add_email(
        "job_alert", alert_html((101, "Support Agent", "Acme"), (102, "Admin Assistant", "Globex"))
    )
    result = process()
    assert result["jobs_created"] == 2
    assert jobs_by_url() == {
        "https://www.linkedin.com/jobs/view/101/": email_id,
        "https://www.linkedin.com/jobs/view/102/": email_id,
    }


def test_duplicate_job_keeps_its_first_alert():
    first = add_email("job_alert", alert_html((201, "Support Agent", "Acme")))
    process()
    second = add_email(
        "job_alert", alert_html((201, "Support Agent", "Acme"), (202, "Data Entry", "Initech"))
    )
    result = process()
    assert result["jobs_created"] == 1
    assert result["jobs_duplicate"] == 1
    assert jobs_by_url() == {
        "https://www.linkedin.com/jobs/view/201/": first,
        "https://www.linkedin.com/jobs/view/202/": second,
    }


def test_email_detail_shows_jobs_and_match_reason(client, headers):
    email_id = add_email("job_alert", alert_html((301, "Support Agent", "Acme")))
    process()
    response = client.get(f"/emails/{email_id}", headers=headers)
    assert response.status_code == 200
    body = response.json()
    assert body["match_reason"] == "allowed_sender"
    assert len(body["jobs"]) == 1
    job = body["jobs"][0]
    assert set(job) == {"id", "title", "company", "url"}
    assert job["title"] == "Support Agent"
    assert job["company"] == "Acme"
    assert job["url"] == "https://www.linkedin.com/jobs/view/301/"


def test_application_email_has_no_jobs(client, headers):
    email_id = add_email("application", reason="keyword", subject="Your application")
    body = client.get(f"/emails/{email_id}", headers=headers).json()
    assert body["jobs"] == []
    assert body["match_reason"] == "keyword"


def test_email_list_includes_alert_jobs(client, headers):
    alert = add_email("job_alert", alert_html((401, "Support Agent", "Acme")))
    process()
    other = add_email("application", reason="company", subject="Acme update")
    items = client.get("/emails", headers=headers).json()["items"]
    by_id = {item["id"]: item for item in items}
    assert [job["title"] for job in by_id[alert]["jobs"]] == ["Support Agent"]
    assert by_id[other]["jobs"] == []
    assert by_id[other]["match_reason"] == "company"