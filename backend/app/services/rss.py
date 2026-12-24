import ipaddress
import re
import socket
import xml.etree.ElementTree as ET
from urllib.parse import urlsplit

import httpx

from app.services.feeds import (
    MAX_URL_LENGTH,
    FeedError,
    ParsedFeed,
    build_job,
    collect,
    fetch_feed,
)

RSS_PREFIX = "rss_"
MAX_SLUG_LENGTH = 40
MAX_ITEMS = 200


def source_name(display_name: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "_", display_name.lower()).strip("_")
    slug = slug[:MAX_SLUG_LENGTH].strip("_")
    if not slug:
        raise FeedError("Name must contain letters or numbers")
    return RSS_PREFIX + slug


def resolve_host(host: str) -> list[str]:
    try:
        found = socket.getaddrinfo(host, 443, type=socket.SOCK_STREAM)
    except (OSError, UnicodeError):
        raise FeedError("Feed host could not be found") from None
    return [item[4][0] for item in found]


def is_public(address: str) -> bool:
    ip = ipaddress.ip_address(address)
    return ip.is_global and not ip.is_multicast


def validate_feed_url(url: str) -> str:
    cleaned = url.strip()
    bad_character = any(c.isspace() or not c.isprintable() for c in cleaned)
    if bad_character or len(cleaned) > MAX_URL_LENGTH:
        raise FeedError("Feed URL is not valid")
    try:
        parts = urlsplit(cleaned)
        port = parts.port
    except ValueError:
        raise FeedError("Feed URL is not valid") from None
    if parts.scheme != "https" or not parts.hostname:
        raise FeedError("Feed URL must start with https://")
    if parts.username or parts.password or port not in (None, 443):
        raise FeedError("Feed URL must not contain a login or a custom port")
    addresses = resolve_host(parts.hostname)
    if not addresses or not all(is_public(item) for item in addresses):
        raise FeedError("Feed URL must point to a public address")
    return cleaned


def child_text(item: ET.Element, *names: str) -> str | None:
    for child in item:
        if child.tag.rsplit("}", 1)[-1] in names and child.text:
            return child.text
    return None


def parse_rss(raw: bytes, source: str) -> ParsedFeed:
    if b"\x00" in raw or b"<!ENTITY" in raw:
        raise FeedError("Feed contains unsupported XML")
    try:
        root = ET.fromstring(raw)
    except (ET.ParseError, ValueError, LookupError):
        raise FeedError("Feed is not valid XML") from None
    if root.tag != "rss":
        raise FeedError("This link is not an RSS feed")
    result = ParsedFeed()
    for index, item in enumerate(root.iter("item")):
        if index >= MAX_ITEMS:
            break
        job = build_job(
            source,
            item.findtext("title"),
            child_text(item, "company", "company_name"),
            item.findtext("link"),
            item.findtext("pubDate"),
            item.findtext("description"),
            child_text(item, "location", "region"),
        )
        collect(result, job)
    return result

def read_feed(client: httpx.Client, url: str) -> tuple[str, ParsedFeed]:
    cleaned = validate_feed_url(url)
    source = RSS_PREFIX + "preview"
    parsed = parse_rss(fetch_feed(client, source, cleaned), source)
    if not parsed.jobs:
        raise FeedError("No jobs found in this feed")
    return cleaned, parsed