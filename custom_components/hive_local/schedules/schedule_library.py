"""Schedule backups and named profiles (issue #7). Pure: no Home Assistant imports.

Every schedule we read from or write to a receiver channel or a room's valves is kept as a
**version**: the whole week as we last knew it, newest first, the last MAX_VERSIONS of them.
A write only sends the days that changed, so its version is the previous one with those
days put in; a read that missed a day keeps that day from the previous version too. A
version that's the same as the newest one only moves its time on, so reading again and
again doesn't push the older ones out.

**Profiles** are named weeks people save ("Winter", "Working from home"), per schedule.
Applying either one only loads it into the editor; saving then goes through the usual
diff, so only the days that differ are written.

**Presets** are built-in recommended weeks, one per kind of schedule (heating, hot
water, a room's valves), served alongside the profiles but never stored: they can't be
deleted or saved over, and a profile of the same name sits beside them quite happily.
"""

from __future__ import annotations

from typing import Any

DAYS = ("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday")
MAX_VERSIONS = 20
MAX_PROFILES = 20
NAME_MAX = 40

READ = "read"
WRITE = "write"

Schedule = dict[str, list[dict[str, Any]]]


class LibraryError(ValueError):
    """A profile that can't be saved (no name, too many)."""


def receiver_key(entry_id: str, channel: str) -> str:
    return f"receiver/{entry_id}/{channel}"


def room_key(room_id: str) -> str:
    return f"room/{room_id}"


def _day(*slots: tuple[str, float]) -> list[dict[str, Any]]:
    return [{"time": time, "setpoint": setpoint} for time, setpoint in slots]


def _week(weekday: list[dict[str, Any]], weekend: list[dict[str, Any]]) -> Schedule:
    return {day: [dict(t) for t in (weekend if day in ("saturday", "sunday") else weekday)] for day in DAYS}


def _warm_week(warm: float) -> Schedule:
    """Mornings and evenings on weekdays, all day at weekends, 16 °C the rest of the time."""
    return _week(
        _day(("00:00", 16.0), ("06:30", warm), ("08:30", 16.0), ("17:00", warm), ("22:30", 16.0)),
        _day(("00:00", 16.0), ("08:00", warm), ("23:00", 16.0)),
    )


# Hot water is on at 22 and off at 1 between the panel and the backend (schedule.WATER_ON /
# WATER_OFF); the transports translate to the receiver's 99 / 0.
_PRESETS: dict[str, dict[str, Any]] = {
    "heat": {
        "name": "Recommended",
        "description": "20 °C mornings and evenings, 16 °C the rest of the time",
        "schedule": _warm_week(20.0),
    },
    "water": {
        "name": "Recommended",
        "description": "On 06:00–07:30 and 17:30–19:00, every day",
        "schedule": _week(
            _day(("00:00", 1.0), ("06:00", 22.0), ("07:30", 1.0), ("17:30", 22.0), ("19:00", 1.0)),
            _day(("00:00", 1.0), ("06:00", 22.0), ("07:30", 1.0), ("17:30", 22.0), ("19:00", 1.0)),
        ),
    },
    "room": {
        "name": "Recommended",
        "description": "19 °C mornings and evenings, 16 °C the rest of the time",
        "schedule": _warm_week(19.0),
    },
}


def preset_kind(key: str) -> str:
    """Which preset a library key gets: a room's valves, hot water, or heating."""
    if key.startswith("room/"):
        return "room"
    return "water" if key.endswith("/water") else "heat"


def presets(key: str) -> list[dict[str, Any]]:
    """The built-in recommended week for this schedule, as a fresh copy."""
    preset = _PRESETS[preset_kind(key)]
    return [{**preset, "schedule": {day: [dict(t) for t in slots] for day, slots in preset["schedule"].items()}}]


def _ordered(schedule: Schedule) -> Schedule:
    return {day: schedule[day] for day in DAYS if schedule.get(day)}


def add_version(
    versions: list[dict[str, Any]],
    schedule: Schedule,
    *,
    source: str,
    at: float,
) -> list[dict[str, Any]]:
    """The versions (newest first) after a read or write of `schedule`.

    Days missing from `schedule` (a partial read, or a write of the changed days) are
    taken from the newest version.
    """
    if not schedule:
        return versions
    latest = versions[0]["schedule"] if versions else {}
    week = _ordered({**latest, **schedule})
    if versions and versions[0]["schedule"] == week:
        return [{**versions[0], "at": at}, *versions[1:]]
    version = {
        "id": f"{int(at * 1000)}",
        "at": at,
        "source": source,
        "schedule": week,
        "complete": len(week) == len(DAYS),
    }
    return [version, *versions][:MAX_VERSIONS]


def clean_name(name: str) -> str:
    name = " ".join(str(name).split())
    if not name:
        raise LibraryError("Give the profile a name")
    if len(name) > NAME_MAX:
        raise LibraryError(f"Keep the name to {NAME_MAX} characters")
    return name


def save_profile(
    profiles: list[dict[str, Any]], name: str, schedule: Schedule, *, at: float
) -> tuple[list[dict[str, Any]], bool]:
    """The profiles (by name) with this one saved, and whether it replaced one of the same name."""
    name = clean_name(name)
    rest = [p for p in profiles if p["name"].casefold() != name.casefold()]
    replaced = len(rest) < len(profiles)
    if not replaced and len(profiles) >= MAX_PROFILES:
        raise LibraryError(f"{MAX_PROFILES} profiles at most: delete one first")
    profile = {"name": name, "at": at, "schedule": _ordered(schedule)}
    return sorted([*rest, profile], key=lambda p: p["name"].casefold()), replaced


def delete_profile(profiles: list[dict[str, Any]], name: str) -> list[dict[str, Any]]:
    return [p for p in profiles if p["name"].casefold() != str(name).strip().casefold()]


def load(data: Any) -> dict[str, dict[str, list[dict[str, Any]]]]:
    """What's stored, keeping only well-formed entries."""
    out: dict[str, dict[str, list[dict[str, Any]]]] = {}
    if not isinstance(data, dict):
        return out
    for key, item in (data.get("schedules") or {}).items():
        if not isinstance(item, dict):
            continue
        versions = [
            v for v in item.get("versions") or []
            if isinstance(v, dict) and isinstance(v.get("schedule"), dict) and v.get("schedule")
        ][:MAX_VERSIONS]
        profiles = [
            p for p in item.get("profiles") or []
            if isinstance(p, dict) and p.get("name") and isinstance(p.get("schedule"), dict)
        ][:MAX_PROFILES]
        if versions or profiles:
            out[str(key)] = {"versions": versions, "profiles": profiles}
    return out
