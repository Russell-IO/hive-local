"""A room's weekly schedule for a Sonoff TRVZB (#62), on Zigbee2MQTT or ZHA. Pure, so it's unit-tested.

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

from ..protocol.zcl import DAY_BITS, SEQ_MODE_COOL, SEQ_MODE_HEAT, TEMP_INVALID
from ..schedules.schedule import DAYS, minutes_to_hhmm, tidy_transitions, valid_minutes
from .trv import VALVE_MAX, VALVE_MIN

MAX_CHANGES = 6
TEMPERATURE_MIN = 4.0
TEMPERATURE_MAX = 35.0
MIDNIGHT = "00:00"
_CHANGE = re.compile(r"^(\d{1,2}):(\d{2})/(\d+(?:\.\d+)?)$")

Day = list[dict[str, Any]]


def valve_day(day: Day, overnight: float | None) -> Day:
    """One day as the TRVZB takes it, on Zigbee2MQTT or ZHA. A day that starts after midnight gets
    a 00:00 change to what held overnight (the evening before; without it, the day's own last)."""
    slots = [{"time": slot["time"], "setpoint": _temperature(float(slot["setpoint"]))} for slot in day]
    if slots and slots[0]["time"] != MIDNIGHT:
        slots.insert(0, {"time": MIDNIGHT, "setpoint": _temperature(slots[-1]["setpoint"] if overnight is None else overnight)})
    if len(slots) > MAX_CHANGES:
        raise ValueError(f"A Sonoff TRVZB takes at most {MAX_CHANGES} changes a day, counting midnight")
    return slots


def day_text(day: Day, overnight: float | None) -> str:
    """One day as Zigbee2MQTT's weekly_schedule_<day> text."""
    return " ".join(f"{slot['time']}/{slot['setpoint']:g}" for slot in valve_day(day, overnight))


def fit(days: dict[str, Day], week: dict[str, Day]) -> dict[str, Day]:
    """The TRVZB days to send for the days written, Monday first: each starting at midnight, plus
    each following day whose midnight carries on from a changed one. `week` is the whole schedule
    as it will be (the days written over the rest), for what each day carries on from."""
    send = set(days) | {DAYS[(DAYS.index(d) + 1) % len(DAYS)] for d in days}
    out = {}
    for index, day in enumerate(DAYS):
        slots = days.get(day) or week.get(day)
        if day in send and slots and (day in days or slots[0]["time"] != MIDNIGHT):
            before = week.get(DAYS[index - 1]) or []
            overnight = float(before[-1]["setpoint"]) if before else None
            try:
                out[day] = valve_day(slots, overnight)
            except ValueError as err:
                raise ValueError(f"{day.title()}: {err}") from err
    return out


def payloads(days: dict[str, Day], week: dict[str, Day]) -> list[dict[str, str]]:
    """One Zigbee2MQTT /set payload per day `fit` sends."""
    return [{f"weekly_schedule_{day}": " ".join(f"{s['time']}/{s['setpoint']:g}" for s in slots)}
            for day, slots in fit(days, week).items()]


def read_week(texts: dict[str, str | None], known: dict[str, Day] | None = None) -> dict[str, Day]:
    """The week from Zigbee2MQTT's day texts (see unwritten)."""
    return unwritten({day: slots for day in DAYS if (slots := _parse_day(texts.get(day)))}, known)


def unwritten(parsed: dict[str, Day], known: dict[str, Day] | None = None) -> dict[str, Day]:
    """The week as it was written, from the days a TRVZB holds. A midnight change that only
    carries on from the evening before (as valve_day adds) is left out; a day whose evening before
    isn't read takes it from `known` (the room's last known week). A midnight change at that same
    temperature stays if `known` has it as the day's first change."""
    week = {}
    for index, day in enumerate(DAYS):
        if not (slots := parsed.get(day)):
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


def zcl_reply(days: int, mode: int, values: list[int]) -> dict[str, Day]:
    """One get_weekly_schedule_response from a TRVZB on ZHA, as {day: changes}: every change kept
    (the first at a repeated time), held to the 5-32 °C a room's valves are set to."""
    if not mode & SEQ_MODE_HEAT:
        return {}
    step = 3 if mode & SEQ_MODE_COOL else 2
    slots = tidy_transitions([
        {"time": minutes_to_hhmm(values[i]), "setpoint": min(VALVE_MAX, max(VALVE_MIN, values[i + 1] / 100))}
        for i in range(0, len(values) - step + 1, step)
        if values[i + 1] != TEMP_INVALID and valid_minutes(values[i])
    ])
    return {day: list(slots) for day in DAYS if days & DAY_BITS[day]} if slots else {}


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
