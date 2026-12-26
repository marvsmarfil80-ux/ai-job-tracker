import httpx
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text

from app.config import get_settings
from app.db import engine
from app.main import app
from app.routers.hunts import feed_client
from app.services import rss

TEST_DATABASE = "jobtracker_test"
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
        connection.execute(text("delete from sources"))
        connection.execute(
            text(
                "insert into sources (name, badge, max_runs_per_day) values "
                "('weworkremotely', 'We Work Remotely', NULL), "
                "('remoteok', 'RemoteOK', NULL), "
                "('remotive', 'Remotive', 4)"
            )
        )


def saved_feed_urls():
    with engine.begin() as connection:
        rows = connection.execute(
            text("select feed_url from sources where feed_url is not null")
        )
        return [row[0] for row in rows]


@pytest.fixture(autouse=True)
def clean_sources():
    reset_tables()
    yield
    reset_tables()


@pytest.fixture
def feed(monkeypatch):
    state = {"body": FEED_BODY, "address": "93.184.216.34"}
    monkeypatch.setattr(rss, "resolve_host", lambda host: [state["address"]])
    transport = httpx.MockTransport(lambda request: httpx.Response(200, content=state["body"]))
    mock_client = httpx.Client(transport=transport)
    app.dependency_overrides[feed_client] = lambda: mock_client
    yield state
    app.dependency_overrides.pop(feed_client, None)
    mock_client.close()


@pytest.fixture
def client():
    return TestClient(app)


@pytest.fixture
def headers():
    return {"X-API-Key": get_settings().api_key.get_secret_value()}


def create(client, headers, name="Example"):
    return client.post("/sources", json={"name": name, "feed_url": FEED_URL}, headers=headers)


def test_preview_returns_titles_and_saves_nothing(client, headers, feed):
    response = client.post("/sources/test", json={"feed_url": FEED_URL}, headers=headers)
    assert response.status_code == 200
    assert response.json() == {"count": 2, "titles": ["Support Agent", "Admin Helper"]}
    assert saved_feed_urls() == []


def test_create_saves_rss_source(client, headers, feed):
    response = create(client, headers)
    assert response.status_code == 201
    assert response.json()["name"] == "rss_example"
    assert response.json()["badge"] == "Example"
    assert response.json()["enabled"] is True
    assert saved_feed_urls() == [FEED_URL]


@pytest.mark.parametrize("second_name", ["Example", "EXAMPLE", "Remotive"])
def test_create_rejects_duplicate_name(client, headers, feed, second_name):
    assert create(client, headers).status_code == 201
    assert create(client, headers, second_name).status_code == 409


@pytest.mark.parametrize(
    "address, body, detail",
    [
        ("127.0.0.1", FEED_BODY, "Feed URL must point to a public address"),
        ("93.184.216.34", b"<html></html>", "This page cannot be read yet. Nothing was saved."),
        ("93.184.216.34", b'<rss version="2.0"><channel></channel></rss>', "No jobs found for this link and date range. Nothing was saved."),
    ],
)
def test_create_rejects_bad_feed(client, headers, feed, address, body, detail):
    feed["address"] = address
    feed["body"] = body
    response = create(client, headers)
    assert response.status_code == 400
    assert response.json() == {"detail": detail}
    assert saved_feed_urls() == []


@pytest.mark.parametrize("name, status", [("   ", 422), ("!!!", 400)])
def test_create_rejects_bad_name(client, headers, feed, name, status):
    assert create(client, headers, name).status_code == status
    assert saved_feed_urls() == []


def test_add_source_needs_api_key(client, feed):
    response = client.post("/sources", json={"name": "Example", "feed_url": FEED_URL})
    assert response.status_code in (401, 403)
    assert saved_feed_urls() == []