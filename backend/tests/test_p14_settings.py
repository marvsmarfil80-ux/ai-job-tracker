import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text

from app.config import get_settings
from app.db import engine
from app.main import app
from app.services.settings import DEFAULT_KEYWORD_PHRASES

NEW_KEYS = ["email_broad_filter_enabled", "email_company_match_days", "email_keyword_phrases"]


def reset_keys():
    with engine.begin() as connection:
        connection.execute(
            text("delete from settings where key = any(cast(:keys as text[]))"),
            {"keys": NEW_KEYS},
        )
        connection.execute(
            text(
                "insert into settings (key, value) values "
                "('title_exclude_regex', cast('\"senior|manager\"' as jsonb)), "
                "('title_include_keywords', cast('[\"support\", \"admin\"]' as jsonb)) "
                "on conflict (key) do nothing"
            )
        )


def read_db(key):
    with engine.connect() as connection:
        return connection.execute(
            text("select value from settings where key = :key"), {"key": key}
        ).scalar_one_or_none()


@pytest.fixture(autouse=True)
def clean_keys():
    reset_keys()
    yield
    reset_keys()


@pytest.fixture
def client():
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def headers():
    return {"X-API-Key": get_settings().api_key.get_secret_value()}


def patch(client, headers, body):
    return client.patch("/settings", json=body, headers=headers)


def test_defaults_when_rows_are_missing(client, headers):
    data = client.get("/settings", headers=headers).json()["settings"]
    assert data["email_broad_filter_enabled"]["value"] is False
    assert data["email_company_match_days"]["value"] == 60
    assert data["email_keyword_phrases"]["value"] == DEFAULT_KEYWORD_PHRASES
    assert all(data[key]["description"] for key in NEW_KEYS)


def test_valid_values_are_saved_and_returned(client, headers):
    body = {
        "email_broad_filter_enabled": True,
        "email_company_match_days": 30,
        "email_keyword_phrases": ["  Your   application ", "follow-up", "what's next"],
    }
    response = patch(client, headers, body)
    assert response.status_code == 200
    data = response.json()["settings"]
    assert data["email_broad_filter_enabled"]["value"] is True
    assert data["email_company_match_days"]["value"] == 30
    assert data["email_keyword_phrases"]["value"] == ["Your application", "follow-up", "what's next"]
    assert read_db("email_broad_filter_enabled") is True
    assert read_db("email_company_match_days") == 30
    assert read_db("email_keyword_phrases") == ["Your application", "follow-up", "what's next"]


@pytest.mark.parametrize("value", [6, 366])
def test_out_of_range_days_are_rejected(client, headers, value):
    assert patch(client, headers, {"email_company_match_days": value}).status_code == 422
    assert read_db("email_company_match_days") is None


@pytest.mark.parametrize(
    "body",
    [
        {"email_broad_filter_enabled": "true"},
        {"email_broad_filter_enabled": 1},
        {"email_company_match_days": "60"},
        {"email_company_match_days": 60.5},
        {"email_company_match_days": True},
        {"email_keyword_phrases": "interview"},
        {"email_keyword_phrases": [1, 2]},
        {"email_keyword_phrases": None},
    ],
)
def test_wrong_types_are_rejected(client, headers, body):
    assert patch(client, headers, body).status_code == 422
    assert all(read_db(key) is None for key in NEW_KEYS)


@pytest.mark.parametrize(
    "value",
    [
        [],
        ["ab"],
        ["x" * 61],
        ['say "hi"'],
        ["from:boss"],
        ["a (b)"],
        ["Interview", "interview"],
        [f"phrase {number}" for number in range(51)],
        ["-interview"],
        ["interview-"],
    ],
)
def test_bad_phrase_lists_are_rejected(client, headers, value):
    assert patch(client, headers, {"email_keyword_phrases": value}).status_code == 422
    assert read_db("email_keyword_phrases") is None


def test_phrase_and_day_boundaries_are_accepted(client, headers):
    phrases = ["abc", "a" * 60] + [f"phrase {number}" for number in range(48)]
    response = patch(client, headers, {"email_keyword_phrases": phrases})
    assert response.status_code == 200
    assert len(read_db("email_keyword_phrases")) == 50
    assert patch(client, headers, {"email_company_match_days": 7}).status_code == 200
    assert patch(client, headers, {"email_company_match_days": 365}).status_code == 200
    assert read_db("email_company_match_days") == 365


def test_batch_with_one_bad_phrase_writes_nothing(client, headers):
    body = {"email_company_match_days": 90, "email_keyword_phrases": ["ok phrase", "ab"]}
    assert patch(client, headers, body).status_code == 422
    assert read_db("email_company_match_days") is None
    assert read_db("email_keyword_phrases") is None
