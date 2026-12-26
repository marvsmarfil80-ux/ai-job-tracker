import re
import time
from datetime import datetime, timedelta, timezone
from urllib.parse import parse_qs, urlencode, urlsplit

import httpx

from app.services.feeds import FeedError, ParsedFeed, build_job, collect, fetch_feed, load_json
from app.services.rss import parse_rss, validate_feed_url

BLOCKED_DOMAINS = ("linkedin.com", "onlinejobs.ph", "jobstreet.com", "kalibrr.com")
BLOCKED = "This site does not allow automated reading. Nothing was saved."
UNREADABLE = "This page cannot be read yet. Nothing was saved."
REFUSED = "The site refused or limited the request. Nothing was saved."
NO_WORDS = "Search on the site first, then paste the results link."
HIMALAYAS_API = "https://himalayas.app/jobs/api/search"
MAX_PAGES = 3
MANILA = timezone(timedelta(hours=8))


def days_from(url: str) -> int:
    value = parse_qs(urlsplit(url).fragment).get("days", ["14"])[0]
    return int(value) if value in ("0", "1", "7", "14", "30") else 14


def is_recent(published: datetime | None, days: int) -> bool:
    if days == 0:
        return True
    if published is None:
        return days != 1
    if days == 1:
        return published.astimezone(MANILA).date() == datetime.now(MANILA).date()
    return datetime.now(timezone.utc) - published <= timedelta(days=days)


def himalayas_job(source: str, item: dict):
    stamp = item.get("pubDate")
    published = datetime.fromtimestamp(stamp, timezone.utc).isoformat() if isinstance(stamp, int) else None
    places = item.get("locationRestrictions")
    location = ", ".join(p for p in places if isinstance(p, str)) if isinstance(places, list) else None
    return build_job(
        source,
        item.get("title"),
        item.get("companyName"),
        item.get("applicationLink"),
        published,
        item.get("description"),
        location,
    )


def robots_allows(client: httpx.Client, url: str, source: str) -> bool:
    parts = urlsplit(url)
    try:
        raw = fetch_feed(client, source, f"https://{parts.netloc}/robots.txt")
    except FeedError as exc:
        if str(exc).endswith(("HTTP 404", "HTTP 410")):
            return True
        raise
    target = (parts.path or "/") + (f"?{parts.query}" if parts.query else "")
    agents, in_rules, rules = [], False, []
    for line in raw.decode("utf-8", "replace").splitlines():
        key, _, value = line.split("#")[0].partition(":")
        key, value = key.strip().lower(), value.strip()
        if key == "user-agent":
            if in_rules:
                agents, in_rules = [], False
            agents.append(value)
        elif key in ("allow", "disallow"):
            in_rules = True
            pattern = re.escape(value).replace(r"\*", ".*")
            if pattern.endswith(r"\$"):
                pattern = pattern[:-2] + "$"
            if "*" in agents and value and re.match(pattern, target):
                rules.append((len(value), key == "allow"))
    return max(rules, default=(0, True))[1]


def read_himalayas(client: httpx.Client, url: str, source: str) -> ParsedFeed:
    words = parse_qs(urlsplit(url).query).get("q", [""])[0].strip()
    if not words:
        raise FeedError(NO_WORDS)
    result = ParsedFeed()
    for page in range(1, MAX_PAGES + 1):
        if page > 1:
            time.sleep(1)
        query = urlencode({"q": words, "sort": "relevant", "page": page})
        data = load_json(fetch_feed(client, source, f"{HIMALAYAS_API}?{query}"))
        items = data.get("jobs") if isinstance(data, dict) else None
        if not isinstance(items, list):
            raise FeedError(UNREADABLE)
        if not items:
            break
        for item in items:
            if not isinstance(item, dict):
                continue
            expiry = item.get("expiryDate")
            if isinstance(expiry, int) and expiry < time.time():
                continue
            collect(result, himalayas_job(source, item))
    return result


def read_site(client: httpx.Client, url: str, source: str) -> ParsedFeed:
    cleaned = validate_feed_url(url)
    host = urlsplit(cleaned).hostname
    if any(host == d or host.endswith("." + d) for d in BLOCKED_DOMAINS):
        raise FeedError(BLOCKED)
    try:
        if host in ("himalayas.app", "www.himalayas.app"):
            result = read_himalayas(client, cleaned, source)
        else:
            if not robots_allows(client, cleaned, source):
                raise FeedError(BLOCKED)
            result = parse_rss(fetch_feed(client, source, cleaned), source)
    except FeedError as exc:
        message = str(exc)
        if message.endswith(("HTTP 403", "HTTP 429")):
            raise FeedError(REFUSED) from None
        if message.startswith(("This link", "Feed is not", "Feed contains", "Feed returned")):
            raise FeedError(UNREADABLE) from None
        raise
    days = days_from(cleaned)
    result.jobs = [job for job in result.jobs if is_recent(job.published, days)]
    return result
