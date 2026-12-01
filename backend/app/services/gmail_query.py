import re
from collections.abc import Iterable
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.schemas.settings import MAX_PHRASE_LENGTH, MIN_PHRASE_LENGTH, PHRASE_PATTERN
from app.services.email_matching import MIN_COMPANY_CHARS, normalize_text
from app.services.settings import DEFAULT_KEYWORD_PHRASES, DEFAULTS

MAX_COMPANIES = 30
MAX_COMPANY_CHARS = 100
MAX_SENDER_CHARS = 200
SENDER_KINDS = ("job_alert", "application")
SENDER_PATTERN = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+")
CATEGORY_EXCLUSIONS = "-category:promotions -category:social"

SELECT_SENDERS = text("select sender, kind from allowed_senders where enabled order by id")
SELECT_COMPANIES = text(
    "select j.company from applications a join jobs j on j.id = a.job_id "
    "where a.status not in ('rejected', 'withdrawn') and a.applied_at >= :cutoff "
    "and j.company is not null order by a.applied_at desc, a.id desc"
)


@dataclass(frozen=True)
class GmailPlan:
    query: str | None
    senders: dict[str, str]
    parts: dict[str, str | None]


def clean_sender(value: object) -> str | None:
    address = str(value or "").strip().lower()
    if len(address) > MAX_SENDER_CHARS or not SENDER_PATTERN.fullmatch(address):
        return None
    return address


def clean_company(value: object) -> str | None:
    name = normalize_text(None if value is None else str(value))[:MAX_COMPANY_CHARS].strip()
    if len(name) < MIN_COMPANY_CHARS:
        return None
    return name


def clean_phrase(value: object) -> str | None:
    phrase = " ".join(str(value or "").split())
    if not MIN_PHRASE_LENGTH <= len(phrase) <= MAX_PHRASE_LENGTH:
        return None
    if not PHRASE_PATTERN.fullmatch(phrase):
        return None
    return phrase.lower()


def unique(items: Iterable[str | None]) -> list[str]:
    seen: set[str] = set()
    result: list[str] = []
    for item in items:
        if item is not None and item not in seen:
            seen.add(item)
            result.append(item)
    return result


def any_of(terms: list[str]) -> str | None:
    if not terms:
        return None
    return "(" + " OR ".join(terms) + ")"


def epoch_of(since: datetime) -> int:
    if since.tzinfo is None or since.utcoffset() is None:
        raise ValueError("since must include a timezone")
    return int(since.timestamp())


def build_plan(
    senders: Iterable[tuple[str, str]],
    companies: Iterable[str | None],
    phrases: Iterable[str],
    since: datetime,
    broad_enabled: bool,
    max_companies: int = MAX_COMPANIES,
) -> GmailPlan:
    after = f"after:{epoch_of(since)}"
    kinds: dict[str, str] = {}
    for address, kind in senders:
        cleaned = clean_sender(address)
        if cleaned is not None and kind in SENDER_KINDS and cleaned not in kinds:
            kinds[cleaned] = kind
    names = unique(clean_company(company) for company in companies)[:max_companies]
    words = unique(clean_phrase(phrase) for phrase in phrases)
    sender_group = any_of([f"from:{address}" for address in kinds])
    company_group = any_of([f'subject:"{name}"' for name in names])
    keyword_group = any_of([f'subject:"{word}"' for word in words])
    parts = {
        "allowed_sender": f"{sender_group} {after}" if sender_group else None,
        "company": f"{company_group} {after} {CATEGORY_EXCLUSIONS}" if company_group else None,
        "keyword": f"{keyword_group} {after} {CATEGORY_EXCLUSIONS}" if keyword_group else None,
    }
    broad_groups = [group for group in (company_group, keyword_group) if group] if broad_enabled else []
    if broad_groups:
        broad = f"(({' OR '.join(broad_groups)}) {CATEGORY_EXCLUSIONS})"
        terms = ([sender_group] if sender_group else []) + [broad]
        query = f"({' OR '.join(terms)}) {after}"
    elif sender_group:
        query = f"{sender_group} {after}"
    else:
        query = None
    return GmailPlan(query=query, senders=kinds, parts=parts)


def load_senders(db: Session) -> list[tuple[str, str]]:
    return [(row.sender, row.kind) for row in db.execute(SELECT_SENDERS)]


def load_companies(db: Session, days: int, now: datetime | None = None) -> list[str]:
    cutoff = (now or datetime.now(timezone.utc)) - timedelta(days=days)
    return list(db.execute(SELECT_COMPANIES, {"cutoff": cutoff}).scalars())



def filter_settings(values: dict) -> tuple[bool, int, list[str]]:
    broad = values.get("email_broad_filter_enabled") is True
    days = values.get("email_company_match_days")
    if isinstance(days, bool) or not isinstance(days, int) or not 7 <= days <= 365:
        days = DEFAULTS["email_company_match_days"]
    phrases = values.get("email_keyword_phrases")
    if not isinstance(phrases, list):
        phrases = list(DEFAULT_KEYWORD_PHRASES)
    return broad, days, phrases


def plan_for_sync(db: Session, values: dict, since: datetime) -> GmailPlan:
    broad, days, phrases = filter_settings(values)
    return build_plan(load_senders(db), load_companies(db, days), phrases, since, broad)