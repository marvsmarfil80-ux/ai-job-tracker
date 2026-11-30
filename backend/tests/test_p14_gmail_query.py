from datetime import datetime, timedelta, timezone
from itertools import count

import pytest
from sqlalchemy import text

from app.db import SessionLocal, engine
from app.services.gmail_query import build_plan, load_companies, load_senders

SINCE = datetime(2026, 11, 30, 0, 0, tzinfo=timezone.utc)
NOW = datetime(2026, 12, 1, 0, 0, tzinfo=timezone.utc)
AFTER = f"after:{int(SINCE.timestamp())}"
EXCLUDE = "-category:promotions -category:social"
_numbers = count(1)


def insert_application(company, status, applied_at):
    key = f"p14-query-job-{next(_numbers)}"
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


def insert_sender(sender, kind, enabled):
    with engine.begin() as connection:
        connection.execute(
            text(
                "insert into allowed_senders (sender, kind, enabled) "
                "values (:sender, :kind, :enabled)"
            ),
            {"sender": sender, "kind": kind, "enabled": enabled},
        )


def test_sender_only_query_matches_the_old_format():
    plan = build_plan(
        [("Jobs@LinkedIn.com", "job_alert"), ("hr@example.com", "application")],
        ["Acme"],
        ["interview"],
        SINCE,
        False,
    )
    assert plan.query == f"(from:jobs@linkedin.com OR from:hr@example.com) {AFTER}"
    assert plan.senders == {"jobs@linkedin.com": "job_alert", "hr@example.com": "application"}


def test_broad_query_adds_company_and_keyword_parts():
    plan = build_plan(
        [("hr@example.com", "application")],
        ["Acme Corp"],
        ["your application", "interview"],
        SINCE,
        True,
    )
    broad = (
        '(((subject:"acme corp") OR '
        '(subject:"your application" OR subject:"interview")) '
        f"{EXCLUDE})"
    )
    assert plan.query == f"((from:hr@example.com) OR {broad}) {AFTER}"


def test_no_senders_and_broad_off_gives_no_query():
    assert build_plan([], ["Acme"], ["interview"], SINCE, False).query is None


def test_no_senders_and_broad_on_uses_only_the_broad_part():
    plan = build_plan([], ["Acme"], [], SINCE, True)
    assert plan.query == f'((((subject:"acme")) {EXCLUDE})) {AFTER}'


def test_parts_are_built_even_when_broad_is_off():
    plan = build_plan([("hr@example.com", "application")], ["Acme"], ["interview"], SINCE, False)
    assert plan.parts == {
        "allowed_sender": f"(from:hr@example.com) {AFTER}",
        "company": f'(subject:"acme") {AFTER} {EXCLUDE}',
        "keyword": f'(subject:"interview") {AFTER} {EXCLUDE}',
    }


def test_companies_are_cleaned_deduplicated_and_capped():
    companies = ['Acme "Corp"', "ACME corp", "AB", None, "(Globex)", "Acme, Corp."]
    companies += [f"Company {number}" for number in range(40)]
    part = build_plan([], companies, [], SINCE, True).parts["company"]
    assert part.count('subject:"') == 30
    assert part.count('"') == 60
    assert 'subject:"acme corp"' in part
    assert 'subject:"globex"' in part
    assert 'subject:"company 27"' in part
    assert 'subject:"company 28"' not in part
    assert '"ab"' not in part


def test_unsafe_phrases_and_senders_are_skipped():
    plan = build_plan(
        [
            ("bad sender", "application"),
            ("hr@example.com", "application"),
            ("HR@example.com", "job_alert"),
            ("x@y.com", "other"),
        ],
        [],
        ['say "hi"', "from:boss", "Interview", "interview", "ab"],
        SINCE,
        True,
    )
    assert plan.senders == {"hr@example.com": "application"}
    assert plan.parts["keyword"] == f'(subject:"interview") {AFTER} {EXCLUDE}'


def test_since_without_timezone_is_rejected():
    with pytest.raises(ValueError):
        build_plan([], [], [], datetime(2026, 11, 30), False)


def test_load_companies_uses_active_recent_applications_newest_first():
    insert_application("Old Co", "applied", NOW - timedelta(days=90))
    insert_application("Rejected Co", "rejected", NOW - timedelta(days=5))
    insert_application("Withdrawn Co", "withdrawn", NOW - timedelta(days=5))
    insert_application("Older Active", "interview", NOW - timedelta(days=20))
    insert_application("Newest Active", "applied", NOW - timedelta(days=1))
    with SessionLocal() as db:
        assert load_companies(db, 60, NOW) == ["Newest Active", "Older Active"]


def test_load_senders_returns_enabled_only():
    insert_sender("a@example.com", "application", True)
    insert_sender("b@example.com", "application", False)
    insert_sender("c@example.com", "job_alert", True)
    with SessionLocal() as db:
        assert load_senders(db) == [
            ("a@example.com", "application"),
            ("c@example.com", "job_alert"),
        ]