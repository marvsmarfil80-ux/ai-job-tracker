import json
from datetime import datetime, timedelta, timezone
from itertools import count

import httpx
import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr
from sqlalchemy import text

from app.config import get_settings
from app.db import engine
from app.main import app
from app.services import email_preview

WEBHOOK_URL = "http://n8n.test/webhook/secret-path"
WEBHOOK_KEY = "test-webhook-key"
FILTER_KEYS = ["email_broad_filter_enabled", "email_company_match_days", "email_keyword_phrases"]
COUNTS = {"allowed_sender": 3, "company": 2, "keyword": 5, "total_unique": 9, "capped": False}
_numbers = count(1)


def set_setting(key, value):
    with engine.begin() as connection:
        connection.execute(
            text(
                "insert into settings (key, value) values (:key, cast(:value as jsonb)) "
                "on conflict (key) do update set value = excluded.value"
            ),
            {"key": key, "value": json.dumps(value)},
        )


def reset():
    with engine.begin() as connection:
        connection.execute(text("delete from search_runs"))
        connection.execute(
            text("delete from settings where key = any(cast(:keys as text[]))"),
            {"keys": FILTER_KEYS},
        )
        connection.execute(
            text(
                "insert into settings (key, value) values "
                "('title_exclude_regex', cast('\"senior|manager\"' as jsonb)), "
                "('title_include_keywords', cast('[\"support\", \"admin\"]' as jsonb)) "
                "on conflict (key) do nothing"
            )
        )


@pytest.fixture(autouse=True)
def environment(monkeypatch):
    reset()
    config = get_settings()
    monkeypatch.setattr(config, "n8n_webhook_url", SecretStr(WEBHOOK_URL))
    monkeypatch.setattr(config, "n8n_webhook_key", SecretStr(WEBHOOK_KEY))
    yield
    reset()


@pytest.fixture
def client():
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def headers():
    return {"X-API-Key": get_settings().api_key.get_secret_value()}


@pytest.fixture
def n8n(monkeypatch):
    calls = []

    def fake(client, url, key, payload):
        calls.append(payload)
        return dict(COUNTS)

    monkeypatch.setattr(email_preview, "post_preview", fake)
    return calls


def preview(client, headers):
    return client.post("/emails/sync/preview", headers=headers)


def add_sender(sender, kind="application"):
    with engine.begin() as connection:
        connection.execute(
            text("insert into allowed_senders (sender, kind) values (:sender, :kind)"),
            {"sender": sender, "kind": kind},
        )


def add_application(company):
    key = f"p14-preview-job-{next(_numbers)}"
    with engine.begin() as connection:
        job_id = connection.execute(
            text(
                "insert into jobs (source, title, company, url, url_normalized) "
                "values ('manual', 'Support Agent', :company, :key, :key) returning id"
            ),
            {"company": company, "key": key},
        ).scalar_one()
        connection.execute(
            text(
                "insert into applications (job_id, status, applied_at) "
                "values (:job_id, 'applied', :applied_at)"
            ),
            {"job_id": job_id, "applied_at": datetime.now(timezone.utc) - timedelta(days=1)},
        )


def count_rows(table):
    with engine.connect() as connection:
        return connection.execute(text(f"select count(*) from {table}")).scalar_one()


def add_running_sync():
    with engine.begin() as connection:
        run_id = connection.execute(
            text("insert into search_runs (trigger) values ('manual') returning id")
        ).scalar_one()
        connection.execute(
            text(
                "insert into search_run_steps (run_id, source, status) "
                "values (:run_id, 'email', 'running')"
            ),
            {"run_id": run_id},
        )


def test_preview_requires_api_key(client):
    assert client.post("/emails/sync/preview").status_code == 401


def test_preview_returns_counts_only_and_stores_nothing(client, headers, n8n):
    add_sender("hr@example.com")
    add_application("Acme")
    set_setting("email_broad_filter_enabled", True)
    set_setting("email_keyword_phrases", ["interview"])
    response = preview(client, headers)
    assert response.status_code == 200
    body = response.json()
    assert {key: body[key] for key in COUNTS} == COUNTS
    assert body["broad_filter_enabled"] is True
    assert body["query_length"] > 0
    assert body["since"].endswith("Z")
    payload = n8n[0]
    assert set(payload) == {"mode", "queries"}
    assert payload["mode"] == "preview"
    assert set(payload["queries"]) == {"allowed_sender", "company", "keyword"}
    assert payload["queries"]["allowed_sender"].startswith("(from:hr@example.com) after:")
    assert 'subject:"acme"' in payload["queries"]["company"]
    assert 'subject:"interview"' in payload["queries"]["keyword"]
    assert count_rows("search_runs") == 0
    assert count_rows("emails") == 0


def test_preview_with_broad_off_still_counts_every_part(client, headers, n8n):
    add_sender("hr@example.com")
    add_application("Acme")
    body = preview(client, headers).json()
    queries = n8n[0]["queries"]
    assert body["broad_filter_enabled"] is False
    assert 'subject:"acme"' in queries["company"]
    assert queries["keyword"] is not None
    assert body["query_length"] == len(queries["allowed_sender"])


def test_preview_without_webhook_config_returns_503(client, headers, monkeypatch, n8n):
    monkeypatch.setattr(get_settings(), "n8n_webhook_url", None)
    response = preview(client, headers)
    assert response.status_code == 503
    assert response.json()["detail"] == "The n8n webhook is not configured."
    assert n8n == []


def test_preview_while_a_sync_runs_returns_409(client, headers, n8n):
    add_running_sync()
    response = preview(client, headers)
    assert response.status_code == 409
    assert response.json()["detail"] == "An email sync is already running."
    assert n8n == []


def test_unreachable_n8n_returns_502(client, headers, monkeypatch):
    def boom(*args, **kwargs):
        raise httpx.ConnectError(WEBHOOK_URL)

    monkeypatch.setattr(email_preview, "post_preview", boom)
    response = preview(client, headers)
    assert response.status_code == 502
    assert response.json()["detail"] == "Could not reach the n8n webhook for the preview."


@pytest.mark.parametrize(
    "body",
    [
        {"accepted": True},
        {**COUNTS, "company": -1},
        {**COUNTS, "keyword": True},
        {key: value for key, value in COUNTS.items() if key != "capped"},
        [1, 2, 3],
    ],
)
def test_invalid_preview_body_returns_502(client, headers, monkeypatch, body):
    monkeypatch.setattr(email_preview, "post_preview", lambda *args: body)
    response = preview(client, headers)
    assert response.status_code == 502
    assert response.json()["detail"] == "n8n returned an invalid preview."