import pytest

from app.services import rss
from app.services.feeds import FeedError

SAMPLE = b"""<rss version="2.0"><channel><item>
<title>Python Developer</title>
<link>https://example.com/jobs/1</link>
<company>Example Co</company>
<description>Build APIs</description>
</item></channel></rss>"""


def resolve_to(monkeypatch, address):
    monkeypatch.setattr(rss, "resolve_host", lambda host: [address])


def test_source_name_is_a_safe_slug():
    assert rss.source_name("My Jobs! 2") == "rss_my_jobs_2"


@pytest.mark.parametrize(
    "url",
    [
        "http://example.com/feed",
        "https://user@example.com/feed",
        "https://example.com:8443/feed",
    ],
)
def test_unsafe_urls_are_rejected(monkeypatch, url):
    resolve_to(monkeypatch, "93.184.216.34")
    with pytest.raises(FeedError):
        rss.validate_feed_url(url)


@pytest.mark.parametrize(
    "address",
    ["127.0.0.1", "10.0.0.5", "192.168.1.1", "169.254.169.254", "::1"],
)
def test_private_addresses_are_rejected(monkeypatch, address):
    resolve_to(monkeypatch, address)
    with pytest.raises(FeedError):
        rss.validate_feed_url("https://example.com/feed")


def test_public_https_url_is_accepted(monkeypatch):
    resolve_to(monkeypatch, "93.184.216.34")
    url = "https://example.com/feed"
    assert rss.validate_feed_url(url) == url


def test_rss_items_become_jobs():
    job = rss.parse_rss(SAMPLE, "rss_example").jobs[0]
    assert job.source == "rss_example"
    assert job.title == "Python Developer"
    assert job.company == "Example Co"


@pytest.mark.parametrize("raw", [b"<html></html>", b"<!ENTITY x 'y'><rss/>"])
def test_non_rss_content_is_rejected(raw):
    with pytest.raises(FeedError):
        rss.parse_rss(raw, "rss_example")