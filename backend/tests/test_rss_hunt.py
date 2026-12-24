import httpx
import pytest
from sqlalchemy import text

from app.db import SessionLocal, engine
from app.services import rss
from app.services.hunts import run_hunt

TEST_DATABASE = "jobtracker_test"
SOURCE = "rss_example"
FEED_URL = "https://example.com/jobs.rss"
FEED_BODY = (
    b'<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel>'
    b"<item><title>Support Agent</title>"
    b"<link>https://example.com/jobs/support-agent</link></item>"
    b"<item><title>Admin Helper</title>"
    b"<link>https://example.com/jobs/admin-helper</link></item>"
    b"</channel></rss>"
)


def reset_tables():
    with engine.begin() as connection:
        name = connection.execute(text("select current_database()")).scalar_one()
        if name != TEST_DATABASE:
            pytest.exit("Refusing to run: connected to the wrong database", returncode=2)
        connection.execute(text("delete from system_events"))
        connection.execute(text("delete from search_runs"))
        connection.execute(text("delete from jobs where source = :source"), {"source": SOURCE})
        connection.execute(text("delete from sources"))
        connection.execute(
            text(
                "insert into sources (name, badge, max_runs_per_day) values "
                "('weworkremotely', 'We Work Remotely', NULL), "
                "('remoteok', 'RemoteOK', NULL), "
                "('remotive', 'Remotive', 4)"
            )
        )


def add_rss_source():
    with engine.begin() as connection:
        connection.execute(text("update sources set enabled = false"))
        connection.execute(
            text(
                "insert into sources (name, badge, enabled, feed_url) "
                "values (:name, 'Example', true, :feed_url)"
            ),
            {"name": SOURCE, "feed_url": FEED_URL},
        )


@pytest.fixture(autouse=True)
def rss_environment():
    reset_tables()
    add_rss_source()
    yield
    reset_tables()


def run_with(monkeypatch, address):
    monkeypatch.setattr(rss, "resolve_host", lambda host: [address])
    calls = []

    def handle(request):
        calls.append(str(request.url))
        return httpx.Response(200, content=FEED_BODY)

    with httpx.Client(transport=httpx.MockTransport(handle)) as client:
        with SessionLocal() as db:
            result = run_hunt(db, client, None)
    return result, calls


def test_hunt_saves_jobs_from_rss_source(monkeypatch):
    result, calls = run_with(monkeypatch, "93.184.216.34")
    assert calls == [FEED_URL]
    assert result["status"] == "done"
    assert result["total_new"] == 2
    assert [step["source"] for step in result["steps"]] == [SOURCE]


def test_hunt_blocks_private_feed_address(monkeypatch):
    result, calls = run_with(monkeypatch, "127.0.0.1")
    assert calls == []
    assert result["status"] == "error"
    assert result["steps"][0]["message"] == "Feed URL must point to a public address"