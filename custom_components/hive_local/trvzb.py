"""A room's weekly schedule for a Sonoff TRVZB on Zigbee2MQTT (#62). Pure, so it's unit-tested.

Zigbee2MQTT takes each day as `weekly_schedule_<day>` text, "00:00/16 06:30/21 22:00/12":
at most 6 changes, the first at 00:00, 4-35 °C in 0.5 °C steps (zigbee-herdsman-converters
sonoff.ts `weeklySchedule`, checked 2026-12-18). It can't be asked for on request, but
Zigbee2MQTT keeps each day it last set or the valve reported, as the valve's
`text.<…>_weekly_schedule_<day>` entities in Home Assistant, which is what Hive Local reads.
The valve follows it in its own "auto" mode.
"""

from __future__ import annotations

import re
from typing import Any

from .schedule import DAYS, minutes_to_hhmm, tidy_transitions, valid_minutes
from .trv import VALVE_MAX, VALVE_MIN

MAX_CHANGES = 6
TEMPERATURE_MIN = 4.0
TEMPERATURE_MAX = 35.0
MIDNIGHT = "00:00"
_CHANGE = re.compile(r"^(\d{1,2}):(\d{2})/(\d+(?:\.\d+)?)$")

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
            try:
                out.append({f"weekly_schedule_{day}": day_text(slots, overnight)})
            except ValueError as err:
                raise ValueError(f"{day.title()}: {err}") from err
    return out


def read_week(texts: dict[str, str | None], known: dict[str, Day] | None = None) -> dict[str, Day]:
    """The week from Zigbee2MQTT's day texts. A midnight change that only carries on from the
    evening before (as day_text adds) is left out, so a day reads as it was written; a day whose
    evening before isn't in `texts` takes it from `known` (the room's last known week). A midnight
    change at that same temperature stays if `known` has it as the day's first change."""
    parsed = {day: slots for day in DAYS if (slots := _parse_day(texts.get(day)))}
    week = {}
    for index, day in enumerate(DAYS):
        if (slots := parsed.get(day)) is None:
            continue
        before = parsed.get(DAYS[index - 1]) or (known or {}).get(DAYS[index - 1])
        # A midnight change the room's last known week has on purpose (its own first change) stays.
        meant = ((known or {}).get(day) or [{}])[0] == slots[0]
        # What day_text would have added: the evening before's temperature, or with none known,
        # the day's own last.
        overnight = before[-1]["setpoint"] if before else slots[-1]["setpoint"]
        carried = not meant and slots[0]["time"] == MIDNIGHT and slots[0]["setpoint"] == overnight
        week[day] = slots[1:] if carried and len(slots) > 1 else slots
    return week


def _parse_day(text: str | None) -> Day | None:
    """One day's text, every change kept (the first at a repeated time), each held to the 5-32 °C
    a room's valves are set to (the TRVZB itself takes 4-35)."""
    slots: Day = []
    for token in (text or "").split():
        match = _CHANGE.match(token)
        if not match or not valid_minutes(minutes := int(match[1]) * 60 + int(match[2])):
            continue
        slots.append({"time": minutes_to_hhmm(minutes), "setpoint": min(VALVE_MAX, max(VALVE_MIN, float(match[3])))})
    return tidy_transitions(slots) or None


def _temperature(value: float) -> float:
    return min(TEMPERATURE_MAX, max(TEMPERATURE_MIN, round(value * 2) / 2))
