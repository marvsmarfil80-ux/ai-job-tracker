import contextlib
import json
from datetime import datetime, timedelta, timezone
from itertools import count

import pytest
from pydantic import SecretStr
from sqlalchemy import text

from app.config import get_settings
from app.db import SessionLocal, engine
from app.services import email_sync
from app.services.email_reasons import ERROR_NO_RULE, assign_match_reasons

WEBHOOK_URL = "http://n8n.test/webhook/secret-path"
WEBHOOK_KEY = "test-webhook-key"
FILTER_KEYS = ["email_broad_filter_enabled", "email_company_match_days", "email_keyword_phrases"]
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
def n8n(monkeypatch):
    payloads = []

    def fake(client, url, key, payload):
        payloads.append(payload)

    monkeypatch.setattr(email_sync, "call_n8n", fake)
    return payloads


def start():
    with SessionLocal() as db:
        return email_sync.start_sync(db, "manual")


def after_of(payload):
    since = datetime.strptime(payload["since"], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)
    return f"after:{int(since.timestamp())}"


def add_sender(sender, kind="application", enabled=True):
    with engine.begin() as connection:
        connection.execute(
            text(
                "insert into allowed_senders (sender, kind, enabled) "
                "values (:sender, :kind, :enabled)"
            ),
            {"sender": sender, "kind": kind, "enabled": enabled},
        )


def add_application(company, status="applied", days_ago=1):
    key = f"p14-sync-job-{next(_numbers)}"
    applied_at = datetime.now(timezone.utc) - timedelta(days=days_ago)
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
                "values (:job_id, :status, :applied_at)"
            ),
            {"job_id": job_id, "status": status, "applied_at": applied_at},
        )


def add_email(sender, subject, status="unprocessed", reason=None, kind="application"):
    with engine.begin() as connection:
        return connection.execute(
            text(
                "insert into emails (gmail_message_id, kind, sender, subject, received_at, "
                "status, match_reason) values (:gid, :kind, :sender, :subject, now(), "
                ":status, :reason) returning id"
            ),
            {
                "gid": f"p14-sync-{next(_numbers)}",
                "kind": kind,
                "sender": sender,
                "subject": subject,
                "status": status,
                "reason": reason,
            },
        ).scalar_one()


def read_email(email_id):
    with engine.connect() as connection:
        return connection.execute(
            text(
                "select status, match_reason, error, processed_at from emails where id = :id"
            ),
            {"id": email_id},
        ).mappings().one()


def add_done_run():
    with engine.begin() as connection:
        run_id = connection.execute(
            text("insert into search_runs (trigger) values ('manual') returning id")
        ).scalar_one()
        connection.execute(
            text(
                'insert into search_run_steps (run_id, source, status, "new") '
                "values (:run_id, 'email', 'done', 1)"
            ),
            {"run_id": run_id},
        )
    return run_id


def test_payload_keeps_the_sender_only_query_when_broad_is_off(n8n):
    add_sender("hr@example.com")
    add_application("Acme")
    run_id = start()
    payload = n8n[0]
    assert payload["run_id"] == run_id
    assert payload["query"] == f"(from:hr@example.com) {after_of(payload)}"
    assert payload["senders"] == {"hr@example.com": "application"}


def test_payload_adds_company_and_keyword_rules_when_broad_is_on(n8n):
    add_sender("hr@example.com")
    add_application("Acme")
    add_application("Old Co", days_ago=90)
    set_setting("email_broad_filter_enabled", True)
    set_setting("email_keyword_phrases", ["interview"])
    start()
    query = n8n[0]["query"]
    assert query.startswith("((from:hr@example.com) OR ")
    assert 'subject:"acme"' in query
    assert 'subject:"old co"' not in query
    assert 'subject:"interview"' in query
    assert "-category:promotions -category:social" in query
    assert query.endswith(after_of(n8n[0]))


def test_payload_query_is_none_without_senders_and_broad_off(n8n):
    start()
    assert n8n[0]["query"] is None
    assert n8n[0]["senders"] == {}


def test_match_reasons_follow_the_rule_order():
    add_sender("hr@example.com")
    add_application("Acme")
    allowed = add_email("HR Team <hr@example.com>", "Interview at Acme")
    company = add_email("noreply@ats.example", "Your application at Acme")
    keyword = add_email("noreply@ats.example", "Your application was received")
    nothing = add_email("news@shop.example", "Weekly newsletter")
    kept = add_email("news@shop.example", "Weekly newsletter", reason="keyword")
    done = add_email("news@shop.example", "Weekly newsletter", status="processed")
    with SessionLocal() as db:
        counts = assign_match_reasons(db, 60, ["your application"])
    assert counts == {"allowed_sender": 1, "company": 1, "keyword": 1, "none": 1}
    assert read_email(allowed)["match_reason"] == "allowed_sender"
    assert read_email(company)["match_reason"] == "company"
    assert read_email(keyword)["match_reason"] == "keyword"
    no_rule = read_email(nothing)
    assert no_rule["match_reason"] is None
    assert no_rule["status"] == "error"
    assert no_rule["error"] == ERROR_NO_RULE
    assert no_rule["processed_at"] is None
    assert read_email(kept)["match_reason"] == "keyword"
    assert read_email(done)["match_reason"] is None
    assert read_email(done)["status"] == "processed"


def test_finished_sync_assigns_reasons_before_processing(monkeypatch):
    add_sender("hr@example.com")
    email_id = add_email("hr@example.com", "Hello")
    seen = []

    def runner(db, client, limit, sleep=None):
        seen.append(read_email(email_id)["match_reason"])
        return {"jobs_created": 0, "stopped_reason": None}

    monkeypatch.setattr(email_sync, "run_email_processing", runner)
    run_id = add_done_run()
    email_sync.finish_sync(
        run_id, SessionLocal, lambda: contextlib.nullcontext(), lambda seconds: None, 0
    )
    assert seen == ["allowed_sender"]