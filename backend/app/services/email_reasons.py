from sqlalchemy import text
from sqlalchemy.orm import Session

from app.services.email_matching import company_matches, extract_address, normalize_text
from app.services.gmail_query import (
    clean_company,
    clean_phrase,
    clean_sender,
    load_companies,
    load_senders,
)

ERROR_NO_RULE = "Email did not match any filter rule"

SELECT_NEW = text(
    "select id, sender, subject from emails "
    "where match_reason is null and status = 'unprocessed' order by id"
)
UPDATE_REASON = text("update emails set match_reason = :reason where id = :id")
UPDATE_NO_RULE = text("update emails set status = 'error', error = :error where id = :id")


def decide_reason(
    address: str,
    subject: str | None,
    senders: set[str],
    companies: list[str],
    phrases: list[str],
) -> str | None:
    if address and address in senders:
        return "allowed_sender"
    haystack = normalize_text(subject)
    if any(company_matches(company, haystack) for company in companies):
        return "company"
    if any(f" {phrase} " in f" {haystack} " for phrase in phrases):
        return "keyword"
    return None


def assign_match_reasons(db: Session, days: int, phrases: list[str]) -> dict[str, int]:
    senders = {
        address
        for address in (clean_sender(sender) for sender, _ in load_senders(db))
        if address is not None
    }
    companies = [
        name for name in (clean_company(company) for company in load_companies(db, days)) if name
    ]
    words = [
        normalize_text(phrase) for phrase in (clean_phrase(item) for item in phrases) if phrase
    ]
    counts = {"allowed_sender": 0, "company": 0, "keyword": 0, "none": 0}
    for row in db.execute(SELECT_NEW).mappings().all():
        reason = decide_reason(
            extract_address(row["sender"]), row["subject"], senders, companies, words
        )
        if reason is None:
            db.execute(UPDATE_NO_RULE, {"id": row["id"], "error": ERROR_NO_RULE})
            counts["none"] += 1
        else:
            db.execute(UPDATE_REASON, {"id": row["id"], "reason": reason})
            counts[reason] += 1
    db.commit()
    return counts