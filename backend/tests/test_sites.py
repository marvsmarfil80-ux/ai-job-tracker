import time

import httpx
import pytest

from app.services import rss, sites
from app.services.feeds import FeedError

SEARCH = "https://himalayas.app/jobs?q=ai+automation"


@pytest.fixture(autouse=True)
def no_network(monkeypatch):
    monkeypatch.setattr(rss, "resolve_host", lambda host: ["93.184.216.34"])
    monkeypatch.setattr(sites.time, "sleep", lambda seconds: None)


def client_for(handler):
    return httpx.Client(transport=httpx.MockTransport(handler))


def reply(status, **kwargs):
    return client_for(lambda request: httpx.Response(status, **kwargs))


def test_blocked_site_is_never_fetched():
    def fail(request):
        raise AssertionError("fetched")

    with pytest.raises(FeedError, match="does not allow"):
        sites.read_site(client_for(fail), "https://www.linkedin.com/jobs/view/1/", "rss_x")


def test_refused_and_unreadable():
    with pytest.raises(FeedError, match="refused"):
        sites.read_site(reply(429), "https://example.com/feed", "rss_x")
    with pytest.raises(FeedError, match="cannot be read"):
        sites.read_site(reply(200, text="<html></html>"), "https://example.com/jobs", "rss_x")


def test_himalayas_needs_search_words():
    with pytest.raises(FeedError, match="Search on the site"):
        sites.read_site(reply(200), "https://himalayas.app/jobs", "rss_x")


@pytest.mark.parametrize("days, expected", [("14", 1), ("0", 2)])
def test_himalayas_date_filter(days, expected):
    now = int(time.time())
    jobs = [
        {"title": "New", "applicationLink": "https://himalayas.app/a", "pubDate": now},
        {"title": "Old", "applicationLink": "https://himalayas.app/b", "pubDate": now - 40 * 86400},
    ]

    def handler(request):
        page = request.url.params["page"]
        return httpx.Response(200, json={"jobs": jobs if page == "1" else []})

    result = sites.read_site(client_for(handler), f"{SEARCH}#days={days}", "rss_x")
    assert len(result.jobs) == expected


def test_robots_disallow():
    def handler(request):
        assert request.url.path == "/robots.txt"
        return httpx.Response(200, text="User-agent: *\nDisallow: /jobs?*q=")

    with pytest.raises(FeedError, match="does not allow"):
        sites.read_site(client_for(handler), "https://example.com/jobs?q=ai", "rss_x")
