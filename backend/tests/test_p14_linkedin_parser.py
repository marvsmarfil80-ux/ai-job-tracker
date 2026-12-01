from itertools import count

import pytest
from sqlalchemy import text

from app.db import SessionLocal, engine
from app.services.email_processing import run_email_processing
from app.services.linkedin_parser import (
    ERROR_NO_LINKEDIN,
    ERROR_NO_TITLES,
    LinkedInParseError,
    parse_linkedin_alert,
)

_numbers = count(1)
FEED_ONLY = (
    "<html><body><table><tr><td>"
    '<a href="https://www.linkedin.com/comm/feed/?trk=x">Open feed</a>'
    '<a href="https://www.linkedin.com/help/linkedin/answer/123">Help</a>'
    "</td></tr></table></body></html>"
)


def link(job_id):
    return f"https://www.linkedin.com/comm/jobs/view/{job_id}/?trackingId=abc&amp;refId=xyz"


def logo_row(job_id):
    return (
        f'<tr><td><a href="{link(job_id)}">'
        '<img src="https://media.licdn.com/logo.png" alt=""></a></td></tr>'
    )


def logo_card(title, job_id, company="Example Corp"):
    return (
        logo_row(job_id)
        + f'<tr><td><a href="{link(job_id)}"><span>{title}</span></a></td></tr>'
        + f"<tr><td>{company}   Manila, Philippines (Remote)</td></tr>"
    )


def plain_card(title, job_id):
    return (
        f'<tr><td><a href="{link(job_id)}">{title}</a></td></tr>'
        "<tr><td>Example Corp   Cebu (Remote)</td></tr>"
    )


def page(*rows):
    return f"<html><body><table>{''.join(rows)}</table></body></html>"


def add_alert(body_html):
    with engine.begin() as connection:
        return connection.execute(
            text(
                "insert into emails (gmail_message_id, kind, sender, subject, body_html, "
                "received_at, status, match_reason) values (:gid, 'job_alert', "
                "'alerts@example.com', 'Jobs', :body, now(), 'unprocessed', 'allowed_sender') "
                "returning id"
            ),
            {"gid": f"p14-parser-{next(_numbers)}", "body": body_html},
        ).scalar_one()


def read_alert(email_id):
    with engine.connect() as connection:
        return connection.execute(
            text(
                "select status, error, body_html is not null as has_html "
                "from emails where id = :id"
            ),
            {"id": email_id},
        ).mappings().one()


def process():
    with SessionLocal() as db:
        return run_email_processing(db, None, 10, lambda seconds: None)


def test_logo_link_before_title_link_gives_the_job():
    result = parse_linkedin_alert(
        page(logo_card("Support Agent", 501), logo_card("Admin Assistant", 502))
    )
    assert [job.title for job in result.jobs] == ["Support Agent", "Admin Assistant"]
    assert result.skipped == 0
    first = result.jobs[0]
    assert first.company == "Example Corp"
    assert first.location == "Manila, Philippines"
    assert first.work_mode == "remote"
    assert first.url == "https://www.linkedin.com/jobs/view/501/"


def test_logo_only_job_is_skipped_and_counted():
    result = parse_linkedin_alert(page(logo_row(601), plain_card("Real Job", 602)))
    assert [job.title for job in result.jobs] == ["Real Job"]
    assert result.skipped == 1


def test_linkedin_email_without_job_links_gives_no_jobs():
    result = parse_linkedin_alert(FEED_ONLY)
    assert result.jobs == ()
    assert result.skipped == 0


def test_job_links_without_titles_raise():
    with pytest.raises(LinkedInParseError, match=ERROR_NO_TITLES):
        parse_linkedin_alert(page(logo_row(701), logo_row(702)))


def test_email_without_linkedin_links_raises():
    with pytest.raises(LinkedInParseError, match=ERROR_NO_LINKEDIN):
        parse_linkedin_alert('<html><body><a href="https://example.com/">Hi</a></body></html>')


def test_zero_job_alert_is_processed_and_keeps_its_html():
    email_id = add_alert(FEED_ONLY)
    result = process()
    assert result["processed"] == 1
    assert result["jobs_created"] == 0
    assert result["errored"] == 0
    row = read_alert(email_id)
    assert row["status"] == "processed"
    assert row["error"] is None
    assert row["has_html"] is True


def test_logo_layout_alert_creates_jobs_and_clears_html():
    email_id = add_alert(page(logo_card("Support Agent", 801), logo_card("Data Entry", 802)))
    result = process()
    assert result["jobs_created"] == 2
    row = read_alert(email_id)
    assert row["status"] == "processed"
    assert row["has_html"] is False