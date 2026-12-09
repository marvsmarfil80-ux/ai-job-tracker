import json

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text

from app.config import get_settings
from app.db import engine
from app.main import app
from app.services import email_processing
from app.services.groq_client import get_groq_client
from tests.email_helpers import (
    add_allowed_sender,
    make_application,
    make_email,
    read_status,
)


@pytest.fixture
def client():
    app.dependency_overrides[get_groq_client] = lambda: object()
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.pop(get_groq_client, None)


@pytest.fixture
def headers():
    return {"X-API-Key": get_settings().api_key.get_secret_value()}


def scalar(sql, **params):
    with engine.connect() as connection:
        return connection.execute(text(sql), params).scalar_one()


def archive(client, headers, ids, archived=True):
    return client.post(
        "/emails/archive", json={"ids": ids, "archived": archived}, headers=headers
    )


def listed(client, headers, query=""):
    data = client.get(f"/emails{query}", headers=headers).json()
    return [item["id"] for item in data["items"]], data["total"]


def test_archive_needs_the_api_key(client):
    response = client.post("/emails/archive", json={"ids": [1], "archived": True})
    assert response.status_code == 401


def test_archive_and_restore(client, headers):
    kept = make_email()
    gone = make_email(kind="job_alert")
    response = archive(client, headers, [gone])
    assert response.status_code == 200
    assert response.json() == {"updated": [gone], "not_found": []}
    assert listed(client, headers) == ([kept], 1)
    assert listed(client, headers, "?archived=true") == ([gone], 1)
    assert archive(client, headers, [gone], False).status_code == 200
    assert listed(client, headers)[1] == 2
    assert listed(client, headers, "?archived=true") == ([], 0)


def test_repeating_keeps_the_first_archive_time(client, headers):
    email_id = make_email()
    sql = "select archived_at from emails where id = :id"
    archive(client, headers, [email_id])
    first = scalar(sql, id=email_id)
    response = archive(client, headers, [email_id, email_id])
    assert response.json() == {"updated": [email_id], "not_found": []}
    assert scalar(sql, id=email_id) == first


def test_unknown_ids_are_reported(client, headers):
    email_id = make_email()
    response = archive(client, headers, [email_id, 999999])
    assert response.json() == {"updated": [email_id], "not_found": [999999]}


def test_one_hundred_ids_are_accepted(client, headers):
    response = archive(client, headers, list(range(1, 101)))
    assert response.status_code == 200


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
def test_bad_bodies_are_rejected(client, headers, body):
    response = client.post("/emails/archive", json=body, headers=headers)
    assert response.status_code == 422


def test_archived_email_is_not_imported_again(client, headers):
    email_id = make_email()
    archive(client, headers, [email_id])
    gmail_id = scalar("select gmail_message_id from emails where id = :id", id=email_id)
    with engine.begin() as connection:
        connection.execute(
            text(
                "insert into emails (gmail_message_id, kind, sender, received_at) "
                "values (:gid, 'application', 'hr@example.com', now()) "
                "on conflict (gmail_message_id) do nothing"
            ),
            {"gid": gmail_id},
        )
    assert scalar("select count(*) from emails") == 1
    assert listed(client, headers) == ([], 0)


def test_archived_email_is_not_processed(client, headers, monkeypatch):
    calls = []

    def fake_groq(groq, messages, sleep=None):
        calls.append(1)
        return json.dumps({"class": "unknown", "confidence": 90}), 10

    monkeypatch.setattr(email_processing, "call_groq", fake_groq)
    email_id = make_email()
    archive(client, headers, [email_id])
    data = client.post("/emails/process", headers=headers).json()
    assert data["processed"] == 0
    assert data["errored"] == 0
    assert calls == []
    assert scalar("select status from emails where id = :id", id=email_id) == "unprocessed"


def test_undo_still_works_after_archiving(client, headers, monkeypatch):
    def fake_groq(groq, messages, sleep=None):
        return json.dumps({"class": "interview", "confidence": 95}), 10

    monkeypatch.setattr(email_processing, "call_groq", fake_groq)
    add_allowed_sender("pe-hr@example.com")
    application_id = make_application()
    email_id = make_email(sender="pe-hr@example.com", application_id=application_id)
    client.post("/emails/process", headers=headers)
    assert read_status(application_id) == "interview"
    archive(client, headers, [email_id])
    assert read_status(application_id) == "interview"
    event_id = scalar("select id from application_events where email_id = :id", id=email_id)
    response = client.post(f"/application-events/{event_id}/undo", headers=headers)
    assert response.is_success
    assert read_status(application_id) == "applied"