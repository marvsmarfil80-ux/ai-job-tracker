import httpx
from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.config import get_settings
from app.services.email_sync import (
    MESSAGE_NOT_CONFIGURED,
    MESSAGE_RUNNING,
    WEBHOOK_HEADER,
    compute_since,
    parse_utc,
    sync_is_running,
)
from app.services.gmail_query import build_plan, filter_settings, load_companies, load_senders
from app.services.settings import read_values

PREVIEW_TIMEOUT_SECONDS = 60.0
MAX_COUNT = 1000
COUNT_KEYS = ("allowed_sender", "company", "keyword", "total_unique")
MESSAGE_PREVIEW_UNREACHABLE = "Could not reach the n8n webhook for the preview."
MESSAGE_PREVIEW_INVALID = "n8n returned an invalid preview."


def post_preview(client: httpx.Client, url: str, key: str, payload: dict):
    response = client.post(url, json=payload, headers={WEBHOOK_HEADER: key})
    response.raise_for_status()
    return response.json()


def parse_counts(body: object) -> dict:
    if not isinstance(body, dict):
        raise ValueError(MESSAGE_PREVIEW_INVALID)
    result: dict = {}
    for key in COUNT_KEYS:
        value = body.get(key)
        if isinstance(value, bool) or not isinstance(value, int) or not 0 <= value <= MAX_COUNT:
            raise ValueError(MESSAGE_PREVIEW_INVALID)
        result[key] = value
    capped = body.get("capped")
    if not isinstance(capped, bool):
        raise ValueError(MESSAGE_PREVIEW_INVALID)
    result["capped"] = capped
    return result


def run_preview(db: Session, http_client: httpx.Client | None = None) -> dict:
    config = get_settings()
    if config.n8n_webhook_url is None or config.n8n_webhook_key is None:
        raise HTTPException(status_code=503, detail=MESSAGE_NOT_CONFIGURED)
    values = read_values(db)
    if sync_is_running(db):
        raise HTTPException(status_code=409, detail=MESSAGE_RUNNING)
    since = compute_since(db, values["email_sync_lookback_days"])
    broad, days, phrases = filter_settings(values)
    plan = build_plan(load_senders(db), load_companies(db, days), phrases, parse_utc(since), broad)
    payload = {"mode": "preview", "queries": plan.parts}
    url = config.n8n_webhook_url.get_secret_value()
    key = config.n8n_webhook_key.get_secret_value()
    try:
        if http_client is None:
            with httpx.Client(timeout=httpx.Timeout(PREVIEW_TIMEOUT_SECONDS)) as client:
                body = post_preview(client, url, key, payload)
        else:
            body = post_preview(http_client, url, key, payload)
    except (httpx.HTTPError, httpx.InvalidURL):
        raise HTTPException(status_code=502, detail=MESSAGE_PREVIEW_UNREACHABLE)
    except ValueError:
        raise HTTPException(status_code=502, detail=MESSAGE_PREVIEW_INVALID)
    try:
        counts = parse_counts(body)
    except ValueError:
        raise HTTPException(status_code=502, detail=MESSAGE_PREVIEW_INVALID)
    return {
        **counts,
        "since": since,
        "query_length": len(plan.query or ""),
        "broad_filter_enabled": broad,
    }