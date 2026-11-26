"""Helpers for sources whose publisher overwrites the same URL every month."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from ..core.fetch import read_manifest

MAX_AGE = timedelta(days=7)


def stale(source_id: str, rel_path: str, max_age: timedelta = MAX_AGE) -> bool:
    """True if the cached copy is missing from the manifest or older than `max_age`."""
    entry = read_manifest(source_id).get(rel_path)
    if not entry:
        return True
    try:
        got = datetime.fromisoformat(entry["retrieved"])
    except (KeyError, ValueError):
        return True
    return datetime.now(timezone.utc) - got > max_age
