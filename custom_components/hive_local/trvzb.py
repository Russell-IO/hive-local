"""A room's weekly schedule for a Sonoff TRVZB on Zigbee2MQTT (#62). Pure, so it's unit-tested.

Zigbee2MQTT takes each day as `weekly_schedule_<day>` text, "00:00/16 06:30/21 22:00/12":
at most 6 changes, the first at 00:00, 4-35 °C in 0.5 °C steps (zigbee-herdsman-converters
sonoff.ts `weeklySchedule`, checked 2026-12-18). It can't be read back on request, so Hive
Local only pushes it; the valve follows it in its own "auto" mode.
"""

from __future__ import annotations

from typing import Any

from .schedule import DAYS

MAX_CHANGES = 6
TEMPERATURE_MIN = 4.0
TEMPERATURE_MAX = 35.0
MIDNIGHT = "00:00"

Day = list[dict[str, Any]]


def day_text(day: Day, overnight: float | None) -> str:
    """One day as Zigbee2MQTT takes it. A day that starts after midnight gets a 00:00 change to
    what held overnight (the evening before; without it, the day's own last temperature)."""
    changes = [(slot["time"], float(slot["setpoint"])) for slot in day]
    if changes and changes[0][0] != MIDNIGHT:
        changes.insert(0, (MIDNIGHT, changes[-1][1] if overnight is None else overnight))
    if len(changes) > MAX_CHANGES:
        raise ValueError(f"A Sonoff TRVZB takes at most {MAX_CHANGES} changes a day, counting midnight")
    return " ".join(f"{time}/{_temperature(setpoint):g}" for time, setpoint in changes)


def payloads(days: dict[str, Day], week: dict[str, Day]) -> list[dict[str, str]]:
    """One Zigbee2MQTT /set payload per day in `days`, Monday first, plus each following day whose
    midnight carries on from a changed one. `week` is the whole schedule as it will be (the days
    written over the rest), for what each day carries on from."""
    send = set(days) | {DAYS[(DAYS.index(d) + 1) % len(DAYS)] for d in days}
    out = []
    for index, day in enumerate(DAYS):
        slots = days.get(day) or week.get(day)
        if day in send and slots and (day in days or slots[0]["time"] != MIDNIGHT):
            before = week.get(DAYS[index - 1]) or []
            overnight = float(before[-1]["setpoint"]) if before else None
            out.append({f"weekly_schedule_{day}": day_text(slots, overnight)})
    return out


def _temperature(value: float) -> float:
    return min(TEMPERATURE_MAX, max(TEMPERATURE_MIN, round(value * 2) / 2))
