import os
import subprocess
import sys
from pathlib import Path

import pytest
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

from app.db import engine

BACKEND_DIR = Path(__file__).resolve().parents[1]
TEST_DATABASE = "jobtracker_test"


def assert_test_database():
    with engine.connect() as connection:
        name = connection.execute(text("select current_database()")).scalar_one()
    if name != TEST_DATABASE:
        pytest.exit("Refusing to run: connected to the wrong database", returncode=2)


def run_alembic(*args):
    env = {**os.environ, "POSTGRES_DB": TEST_DATABASE}
    result = subprocess.run(
        [sys.executable, "-m", "alembic", *args],
        cwd=BACKEND_DIR,
        env=env,
        capture_output=True,
        text=True,
        timeout=120,
    )
    assert result.returncode == 0, result.stderr[-2000:]


def current_revision():
    with engine.connect() as connection:
        return connection.execute(text("select version_num from alembic_version")).scalar_one()


def column_info(table, column):
    with engine.connect() as connection:
        return connection.execute(
            text(
                "select is_nullable, data_type from information_schema.columns "
                "where table_name = :table and column_name = :column"
            ),
            {"table": table, "column": column},
        ).first()


def insert_email(gid, match_reason=None):
    with engine.begin() as connection:
        return connection.execute(
            text(
                "insert into emails (gmail_message_id, kind, sender, received_at, match_reason) "
                "values (:gid, 'job_alert', 'alerts@example.com', now(), :reason) returning id"
            ),
            {"gid": gid, "reason": match_reason},
        ).scalar_one()


def email_reason(email_id):
    with engine.connect() as connection:
        return connection.execute(
            text("select match_reason from emails where id = :id"), {"id": email_id}
        ).scalar_one()


def insert_job(key, email_id):
    with engine.begin() as connection:
        return connection.execute(
            text(
                "insert into jobs (source, title, url, url_normalized, source_email_id) "
                "values ('linkedin_email', 'Support Agent', :key, :key, :email_id) returning id"
            ),
            {"key": key, "email_id": email_id},
        ).scalar_one()


def job_source_email(job_id):
    with engine.connect() as connection:
        return connection.execute(
            text("select source_email_id from jobs where id = :id"), {"id": job_id}
        ).scalar_one()


def test_head_has_match_reason_and_source_email():
    assert_test_database()
    assert current_revision() == "0006"
    assert tuple(column_info("emails", "match_reason")) == ("YES", "text")
    assert tuple(column_info("jobs", "source_email_id")) == ("YES", "bigint")
    for reason in ("allowed_sender", "company", "keyword"):
        email_id = insert_email(f"p14-mig-{reason}", reason)
        assert email_reason(email_id) == reason


def test_unknown_match_reason_is_rejected():
    assert_test_database()
    with pytest.raises(IntegrityError):
        insert_email("p14-mig-bad", "subject")


def test_deleting_the_email_clears_the_job_link():
    assert_test_database()
    email_id = insert_email("p14-mig-link")
    job_id = insert_job("p14-mig-job-1", email_id)
    assert job_source_email(job_id) == email_id
    with engine.begin() as connection:
        connection.execute(text("delete from emails where id = :id"), {"id": email_id})
    assert job_source_email(job_id) is None


def test_downgrade_then_upgrade_again_backfills_allowed_sender():
    assert_test_database()
    email_id = insert_email("p14-mig-old")
    assert email_reason(email_id) is None
    try:
        run_alembic("downgrade", "0005")
        assert current_revision() == "0005"
        assert column_info("emails", "match_reason") is None
        assert column_info("jobs", "source_email_id") is None
    finally:
        run_alembic("upgrade", "head")
    assert current_revision() == "0006"
    assert email_reason(email_id) == "allowed_sender"
