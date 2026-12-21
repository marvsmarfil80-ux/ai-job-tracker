import itertools
from collections import Counter
from datetime import date, datetime, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text

from app.config import get_settings
from app.db import SessionLocal, engine
from app.main import app
from app.services.email_matching import find_candidates
from app.services.email_processing import EmailSettings, apply_to_application
from app.services.follow_up_reminders import find_overdue_without_reminder
from tests.email_helpers import add_allowed_sender

BASE = "https://example.com/p15-archive"
ARCHIVED_MESSAGE = "This application is archived. Restore it first."
HISTORY_MESSAGE = (
    "This application has history. Archive it instead, or set its status to withdrawn."
)
ARCHIVED_DUPLICATE_MESSAGE = "This job has an archived application. Restore it instead."

counter = itertools.count(1)


@pytest.fixture
def client():
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def headers():
    return {"X-API-Key": get_settings().api_key.get_secret_value()}


def make_job(client, headers):
    slug = f"job-{next(counter)}"
    response = client.post(
        "/jobs",
        json={
            "source": "manual",
            "title": "Python Developer",
            "company": "Acme",
            "url": f"{BASE}/{slug}",
        },
        headers=headers,
    )
    assert response.status_code == 201, response.text
    return response.json()["id"]


def make_application(client, headers):
    job_id = make_job(client, headers)
    response = client.post("/applications", json={"job_id": job_id}, headers=headers)
    assert response.status_code == 201, response.text
    return job_id, response.json()["id"]


def archive(client, headers, ids, archived=True):
    return client.post(
        "/applications/archive",
        json={"ids": ids, "archived": archived},
        headers=headers,
    )


def listed(client, headers, query=""):
    response = client.get(f"/applications{query}", headers=headers)
    assert response.status_code == 200, response.text
    data = response.json()
    return [item["id"] for item in data["items"]], data["total"]


def count_rows(table, where="true", params=None):
    with engine.connect() as connection:
        return connection.execute(
            text(f"select count(*) from {table} where {where}"), params or {}
        ).scalar_one()


def add_follow_up(application_id, due_date=None):
    with engine.begin() as connection:
        return connection.execute(
            text(
                "insert into follow_ups (application_id, title, due_date) "
                "values (:application_id, 'Send a thank-you note', "
                "cast(:due_date as date)) returning id"
            ),
            {"application_id": application_id, "due_date": due_date},
        ).scalar_one()


def add_email(application_id=None):
    number = next(counter)
    with engine.begin() as connection:
        return connection.execute(
            text(
                "insert into emails (gmail_message_id, kind, sender, subject, received_at, "
                "application_id) values (:gid, 'application', 'hr@example.com', 'Hello', now(), "
                "cast(:application_id as bigint)) returning id"
            ),
            {"gid": f"p15-archive-{number}", "application_id": application_id},
        ).scalar_one()


def email_application_id(email_id):
    with engine.connect() as connection:
        return connection.execute(
            text("select application_id from emails where id = :id"),
            {"id": email_id},
        ).scalar_one()


def awaiting_ids(client, headers):
    response = client.get("/jobs?awaiting_apply=true", headers=headers)
    assert response.status_code == 200, response.text
    return [item["id"] for item in response.json()["items"]]


def set_archived_at(application_id, value):
    with engine.begin() as connection:
        connection.execute(
            text("update applications set archived_at = :value where id = :id"),
            {"value": value, "id": application_id},
        )


def add_email_event(application_id):
    with engine.begin() as connection:
        connection.execute(
            text("update applications set status = 'interview' where id = :id"),
            {"id": application_id},
        )
        return connection.execute(
            text(
                "insert into application_events "
                "(application_id, from_status, to_status, source) "
                "values (:application_id, 'applied', 'interview', 'email') returning id"
            ),
            {"application_id": application_id},
        ).scalar_one()


def add_score(job_id, score):
    with engine.begin() as connection:
        connection.execute(
            text(
                "insert into job_scores "
                "(job_id, score, reason, red_flags, model, prompt_version, scored_at) "
                "values (:job_id, :score, 'r', cast('[]' as jsonb), "
                "'test-model', 'v1', now())"
            ),
            {"job_id": job_id, "score": score},
        )


def read_status(application_id):
    with engine.connect() as connection:
        return connection.execute(
            text("select status from applications where id = :id"),
            {"id": application_id},
        ).scalar_one()


def dashboard(client, headers):
    response = client.get("/dashboard/summary", headers=headers)
    assert response.status_code == 200, response.text
    return response.json()


def test_archive_needs_the_api_key(client, headers):
    _, application_id = make_application(client, headers)
    response = client.post(
        "/applications/archive", json={"ids": [application_id], "archived": True}
    )
    assert response.status_code == 401
    assert listed(client, headers) == ([application_id], 1)


def test_archive_and_restore(client, headers):
    _, first = make_application(client, headers)
    _, second = make_application(client, headers)
    response = archive(client, headers, [second])
    assert response.status_code == 200
    assert response.json() == {"updated": [second], "not_found": []}
    assert listed(client, headers) == ([first], 1)
    assert listed(client, headers, "?archived=true") == ([second], 1)
    response = archive(client, headers, [second], False)
    assert response.status_code == 200
    assert response.json() == {"updated": [second], "not_found": []}
    active_ids, active_total = listed(client, headers)
    assert set(active_ids) == {first, second}
    assert active_total == 2
    assert listed(client, headers, "?archived=true") == ([], 0)


def test_archive_is_idempotent_and_reports_not_found(client, headers):
    _, application_id = make_application(client, headers)
    response = archive(client, headers, [application_id, application_id, 999999])
    assert response.status_code == 200
    assert response.json() == {
        "updated": [application_id],
        "not_found": [999999],
    }
    with engine.connect() as connection:
        first_time = connection.execute(
            text("select archived_at from applications where id = :id"),
            {"id": application_id},
        ).scalar_one()
    assert first_time is not None
    assert archive(client, headers, [application_id]).json() == {
        "updated": [application_id],
        "not_found": [],
    }
    with engine.connect() as connection:
        again = connection.execute(
            text("select archived_at from applications where id = :id"),
            {"id": application_id},
        ).scalar_one()
    assert again == first_time
    assert archive(client, headers, [application_id], False).json() == {
        "updated": [application_id],
        "not_found": [],
    }
    assert archive(client, headers, [application_id], False).json() == {
        "updated": [application_id],
        "not_found": [],
    }
    with engine.connect() as connection:
        restored = connection.execute(
            text("select archived_at from applications where id = :id"),
            {"id": application_id},
        ).scalar_one()
    assert restored is None


@pytest.mark.parametrize(
    "body",
    [
        {},
        {"ids": [1]},
        {"ids": [], "archived": True},
        {"ids": list(range(1, 102)), "archived": True},
        {"ids": ["1"], "archived": True},
        {"ids": [0], "archived": True},
        {"ids": [1], "archived": "yes"},
        {"ids": [1], "archived": True, "delete": True},
    ],
)
def test_bad_archive_bodies_are_rejected(client, headers, body):
    response = client.post("/applications/archive", json=body, headers=headers)
    assert response.status_code == 422


def test_list_active_and_archived_totals_and_ordering(client, headers):
    _, active_first = make_application(client, headers)
    _, active_second = make_application(client, headers)
    _, archived_low = make_application(client, headers)
    _, archived_tie_one = make_application(client, headers)
    _, archived_tie_two = make_application(client, headers)
    set_archived_at(archived_low, datetime(2026, 1, 1, tzinfo=timezone.utc))
    set_archived_at(archived_tie_one, datetime(2026, 2, 1, tzinfo=timezone.utc))
    set_archived_at(archived_tie_two, datetime(2026, 2, 1, tzinfo=timezone.utc))
    assert listed(client, headers) == ([active_second, active_first], 2)
    assert listed(client, headers, "?archived=true") == (
        [archived_tie_two, archived_tie_one, archived_low],
        3,
    )


def test_get_archived_detail_shows_archived_at(client, headers):
    _, application_id = make_application(client, headers)
    response = client.get(f"/applications/{application_id}", headers=headers)
    assert response.status_code == 200
    assert response.json()["archived_at"] is None
    archive(client, headers, [application_id])
    response = client.get(f"/applications/{application_id}", headers=headers)
    assert response.status_code == 200
    body = response.json()
    assert body["archived_at"] is not None
    assert [event["to_status"] for event in body["events"]] == ["applied"]


def test_patch_archived_returns_409(client, headers):
    _, application_id = make_application(client, headers)
    archive(client, headers, [application_id])
    response = client.patch(
        f"/applications/{application_id}",
        json={"status": "interview"},
        headers=headers,
    )
    assert response.status_code == 409
    assert response.json()["detail"] == ARCHIVED_MESSAGE
    assert count_rows("application_events") == 1


def test_undo_archived_returns_409(client, headers):
    _, application_id = make_application(client, headers)
    event_id = add_email_event(application_id)
    archive(client, headers, [application_id])
    response = client.post(f"/application-events/{event_id}/undo", headers=headers)
    assert response.status_code == 409
    assert response.json()["detail"] == ARCHIVED_MESSAGE
    assert read_status(application_id) == "interview"
    assert count_rows("application_events") == 2


def test_delete_archived_with_history_removes_everything(client, headers):
    job_id, application_id = make_application(client, headers)
    client.post(f"/jobs/{job_id}/open", headers=headers)
    client.patch(
        f"/applications/{application_id}",
        json={"status": "interview"},
        headers=headers,
    )
    add_follow_up(application_id)
    email_id = add_email(application_id)
    assert awaiting_ids(client, headers) == []
    archive(client, headers, [application_id])
    response = client.delete(f"/applications/{application_id}", headers=headers)
    assert response.status_code == 204
    assert response.content == b""
    assert count_rows("applications") == 0
    assert count_rows("application_events") == 0
    assert count_rows("follow_ups") == 0
    assert email_application_id(email_id) is None
    assert awaiting_ids(client, headers) == [job_id]


def test_delete_non_archived_with_history_returns_409(client, headers):
    _, application_id = make_application(client, headers)
    client.patch(
        f"/applications/{application_id}",
        json={"status": "interview"},
        headers=headers,
    )
    response = client.delete(f"/applications/{application_id}", headers=headers)
    assert response.status_code == 409
    assert response.json()["detail"] == HISTORY_MESSAGE
    assert count_rows("applications") == 1


def test_fresh_application_still_deletes(client, headers):
    _, application_id = make_application(client, headers)
    response = client.delete(f"/applications/{application_id}", headers=headers)
    assert response.status_code == 204
    assert count_rows("applications") == 0


def test_create_for_job_with_archived_application_returns_409(client, headers):
    job_id, application_id = make_application(client, headers)
    archive(client, headers, [application_id])
    response = client.post(
        "/applications", json={"job_id": job_id}, headers=headers
    )
    assert response.status_code == 409
    assert response.json() == {
        "detail": ARCHIVED_DUPLICATE_MESSAGE,
        "existing_id": application_id,
    }
    other_job_id = make_job(client, headers)
    created = client.post(
        "/applications", json={"job_id": other_job_id}, headers=headers
    )
    assert created.status_code == 201
    duplicate = client.post(
        "/applications", json={"job_id": other_job_id}, headers=headers
    )
    assert duplicate.status_code == 409
    assert duplicate.json() == {
        "detail": "Application already exists for this job",
        "existing_id": created.json()["id"],
    }


def test_dashboard_counts_exclude_archived(client, headers):
    active_job = make_job(client, headers)
    archived_job = make_job(client, headers)
    recommended_job = make_job(client, headers)
    add_score(active_job, 90)
    add_score(archived_job, 90)
    add_score(recommended_job, 90)
    active_app = client.post(
        "/applications", json={"job_id": active_job}, headers=headers
    ).json()["id"]
    archived_app = client.post(
        "/applications", json={"job_id": archived_job}, headers=headers
    ).json()["id"]
    client.patch(
        f"/applications/{active_app}", json={"status": "interview"}, headers=headers
    )
    client.patch(
        f"/applications/{archived_app}", json={"status": "interview"}, headers=headers
    )
    add_follow_up(active_app)
    add_follow_up(archived_app)
    before = dashboard(client, headers)
    assert before["total_applications"] == 2
    assert before["interviews"] == 2
    assert before["pending_follow_ups"] == 2
    assert before["recommended_jobs"] == 1
    archive(client, headers, [archived_app])
    after = dashboard(client, headers)
    assert after["total_applications"] == 1
    assert after["interviews"] == 1
    assert after["pending_follow_ups"] == 1
    assert after["recommended_jobs"] == 1
    assert after["jobs_discovered"] == before["jobs_discovered"]


def test_follow_ups_list_hides_archived_and_total_is_correct(client, headers):
    _, active_app = make_application(client, headers)
    _, archived_app = make_application(client, headers)
    active_follow_up = add_follow_up(active_app)
    archived_follow_up = add_follow_up(archived_app)
    archive(client, headers, [archived_app])
    response = client.get("/follow-ups", headers=headers)
    assert response.status_code == 200
    body = response.json()
    assert [item["id"] for item in body["items"]] == [active_follow_up]
    assert body["total"] == 1
    filtered = client.get(f"/follow-ups?application_id={archived_app}", headers=headers)
    assert filtered.status_code == 200
    assert filtered.json()["items"] == []
    assert filtered.json()["total"] == 0
    single = client.get(f"/follow-ups/{archived_follow_up}", headers=headers)
    assert single.status_code == 200


def test_post_follow_up_on_archived_returns_409(client, headers):
    _, application_id = make_application(client, headers)
    archive(client, headers, [application_id])
    response = client.post(
        "/follow-ups",
        json={"application_id": application_id, "title": "Call"},
        headers=headers,
    )
    assert response.status_code == 409
    assert response.json()["detail"] == ARCHIVED_MESSAGE
    assert count_rows("follow_ups") == 0


def test_overdue_reminders_skip_archived(client, headers):
    _, active_app = make_application(client, headers)
    _, archived_app = make_application(client, headers)
    active_follow_up = add_follow_up(active_app, "2026-01-01")
    add_follow_up(archived_app, "2026-01-01")
    archive(client, headers, [archived_app])
    with SessionLocal() as db:
        rows = find_overdue_without_reminder(db, date(2026, 1, 10))
    assert [row["id"] for row in rows] == [active_follow_up]


def test_email_matching_skips_archived(client, headers):
    _, active_app = make_application(client, headers)
    _, archived_app = make_application(client, headers)
    archive(client, headers, [archived_app])
    with SessionLocal() as db:
        candidates = find_candidates(db, "Update from Acme", None)
    assert [row["id"] for row in candidates] == [active_app]


def test_apply_to_application_on_archived_changes_nothing(client, headers):
    _, application_id = make_application(client, headers)
    email_id = add_email(application_id)
    add_allowed_sender("hr@example.com")
    archive(client, headers, [application_id])
    email = {
        "id": email_id,
        "sender": "HR <hr@example.com>",
        "subject": "Interview at Acme",
        "snippet": "Please pick a time",
    }
    settings = EmailSettings(auto_enabled=True, min_confidence=50, daily_cap=10)
    with SessionLocal() as db:
        result = apply_to_application(
            db, email, application_id, "interview", 95, settings
        )
    assert result == Counter()
    assert read_status(application_id) == "applied"
    assert count_rows("application_events") == 1
    assert count_rows("notifications") == 0


def test_email_patch_link_to_archived_returns_409(client, headers):
    _, application_id = make_application(client, headers)
    email_id = add_email()
    archive(client, headers, [application_id])
    response = client.patch(
        f"/emails/{email_id}",
        json={"application_id": application_id},
        headers=headers,
    )
    assert response.status_code == 409
    assert response.json()["detail"] == ARCHIVED_MESSAGE
    assert email_application_id(email_id) is None
