"""Pure schedule helpers (no Home Assistant imports, so they're unit-testable).

Internal format used between the panel and the backend:

    {
      "monday":   [{"time": "06:30", "setpoint": 20.0}, ...],
      "tuesday":  [...],
      ...
    }

Z2M wire formats (zigbee-herdsman-converters thermostat_weekly_schedule):

  set  -> {"weekly_schedule[_ep]": {"dayofweek": ["monday", ...],
                                     "transitions": [{"heatSetpoint": 20, "transitionTime": "06:30"}]}}
  read <- {"weekly_schedule[_ep]": {"days": ["monday", ...],
                                     "transitions": [{"time": 390, "heating_setpoint": 20}]}}
"""

from __future__ import annotations

import logging
import re
from typing import Any

DAYS: tuple[str, ...] = (
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
    "sunday",
)

TIME_RE = re.compile(r"^([01]\d|2[0-3]):([0-5]\d)$")

_LOGGER = logging.getLogger(__name__)

# Hive heating setpoints (re-exported by const.py). 1 °C means "off" in a schedule.
HEAT_MIN = 1.0
HEAT_MAX = 32.0

# Hot water schedules (issue #48). In the panel and between the panel and the backend a
# hot water slot is "on" at WATER_ON and "off" at WATER_OFF, so it passes the same
# validation as heating. On the receiver, hot water is 99 for on and 0 for off (as
# Z2M has shown an SLR2 report, and as Hive Local Thermostat writes); the transports
# translate. Before 0.11.2 we wrote 22 / 1, and the receiver heated the water in the
# "off" slots, so slots read back at any other value are marked to be written again.
WATER_ON = 22.0
WATER_OFF = 1.0
WATER_WIRE_ON = 99.0
WATER_WIRE_OFF = 0.0
# A transition read from the hot water channel that isn't Hive's own 99 / 0.
REWRITE = "rewrite"

# A Hive receiver keeps exactly 6 transitions per day. Writes are padded to this.
TRANSITIONS_PER_DAY = 6
MINUTES_PER_DAY = 1440


class ScheduleError(ValueError):
    """Raised when a schedule fails validation."""


def minutes_to_hhmm(minutes: int) -> str:
    minutes = int(minutes) % 1440
    return f"{minutes // 60:02d}:{minutes % 60:02d}"


def hhmm_to_minutes(value: str) -> int:
    match = TIME_RE.match(value)
    if not match:
        raise ScheduleError(f"Invalid time '{value}', expected HH:MM")
    return int(match.group(1)) * 60 + int(match.group(2))


def valid_minutes(value: Any) -> bool:
    """A transition time the receiver could really mean (0-1439 minutes).

    Slots the receiver never had written hold junk such as 4095 (0x0FFF), which
    the thermostat shows as "68:15". Taken modulo a day it would look real.
    """
    return isinstance(value, int) and 0 <= value < MINUTES_PER_DAY


def pad_transitions(transitions: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Fill a day up to TRANSITIONS_PER_DAY by repeating its last transition.

    The receiver holds 6 slots per day. Writing fewer leaves the remaining slots
    as they were, often uninitialised (shown on the thermostat as "68:15" at
    15 °C), so the day gains junk events. Repeating the last entry is what the
    receiver does itself when it reports a short day, and reads back as the same
    day once `tidy_transitions` drops the repeats.
    """
    if not transitions:
        return []
    return list(transitions) + [transitions[-1]] * (TRANSITIONS_PER_DAY - len(transitions))


def schedule_key(channel: str | None) -> str:
    """Z2M state/command key. SLR2 is multi-endpoint so keys get a suffix."""
    return f"weekly_schedule_{channel}" if channel else "weekly_schedule"


def water_from_wire(setpoint: float) -> tuple[float, bool]:
    """A hot water setpoint as the receiver holds it → (WATER_ON or WATER_OFF, needs rewriting).

    99 is on and 0 is off. Anything else was written by Hive Local before 0.11.2
    (22 for on, 1 for off): it's read as what was meant, and marked to be written
    again, since the receiver doesn't take 1 as off.
    """
    if setpoint == WATER_WIRE_ON:
        return WATER_ON, False
    if setpoint == WATER_WIRE_OFF:
        return WATER_OFF, False
    return (WATER_ON if setpoint >= WATER_ON else WATER_OFF), True


def water_to_wire(schedule: dict[str, list[dict[str, Any]]]) -> dict[str, list[dict[str, Any]]]:
    """A hot water schedule from the panel (on at WATER_ON, below that off) as the receiver takes it."""
    return {
        day: [
            {**t, "setpoint": WATER_WIRE_ON if t["setpoint"] >= WATER_ON else WATER_WIRE_OFF}
            for t in transitions
        ]
        for day, transitions in schedule.items()
    }


def split_rewrite(
    schedule: dict[str, list[dict[str, Any]]],
) -> tuple[dict[str, list[dict[str, Any]]], list[str]]:
    """Take the REWRITE marks off a schedule read: (the schedule, the days that had any)."""
    days = [day for day in DAYS if any(t.get(REWRITE) for t in schedule.get(day, []))]
    clean = {
        day: [{k: v for k, v in t.items() if k != REWRITE} for t in transitions]
        for day, transitions in schedule.items()
    }
    return clean, days


def tidy_transitions(transitions: list[dict[str, Any]], *, water: bool = False) -> list[dict[str, Any]]:
    """Make a day read from the receiver safe to show and write back.

    With `water`, setpoints are hot water's 99 / 0 first (`water_from_wire`), and
    any that aren't carry REWRITE.

    Setpoints below HEAT_MIN are "off" (the receiver can report 0 °C), so they
    become HEAT_MIN. Ones above HEAT_MAX aren't real Hive setpoints and are
    dropped. Otherwise validate() rejects the day on write-back.

    Then repeated times are dropped and the day sorted.

    The receiver always answers with 6 transitions per day and pads a shorter day
    by repeating entries at the same time (e.g. 22:00 1 °C three times). Keep the
    first entry for each time (the real one; padding comes after it). Without this
    the panel shows duplicate events and validate() rejects the day on write-back.
    """
    seen: set[str] = set()
    out = []
    for t in transitions:
        if water:
            setpoint, rewrite = water_from_wire(t["setpoint"])
            t = {**t, "setpoint": setpoint} | ({REWRITE: True} if rewrite else {})
        if t["setpoint"] > HEAT_MAX:
            _LOGGER.warning("Ignoring %s °C at %s from the receiver (not a Hive setpoint)", t["setpoint"], t["time"])
            continue
        if t["setpoint"] < HEAT_MIN:
            t = {**t, "setpoint": HEAT_MIN}
        if t["time"] not in seen:
            seen.add(t["time"])
            out.append(t)
    return sorted(out, key=lambda t: t["time"])


def parse_z2m_reply(value: Any, *, water: bool = False) -> dict[str, list[dict[str, Any]]]:
    """Turn one Z2M weekly_schedule reply into {day: transitions} (`water`: see tidy_transitions)."""
    if not isinstance(value, dict):
        return {}
    days = value.get("days") or []
    transitions = []
    for item in value.get("transitions") or []:
        if not isinstance(item, dict) or not valid_minutes(item.get("time")):
            continue
        setpoint = item.get("heating_setpoint")
        if setpoint is None:
            continue
        transitions.append(
            {"time": minutes_to_hhmm(item["time"]), "setpoint": float(setpoint)}
        )
    transitions = tidy_transitions(transitions, water=water)
    return {day: list(transitions) for day in days if day in DAYS}


def validate(
    schedule: dict[str, list[dict[str, Any]]],
    *,
    max_transitions: int,
    min_setpoint: float,
    max_setpoint: float,
) -> dict[str, list[dict[str, Any]]]:
    """Validate and normalise (sort, dedupe times, round setpoints to 0.5)."""
    if not isinstance(schedule, dict) or not schedule:
        raise ScheduleError("Schedule is empty")

    clean: dict[str, list[dict[str, Any]]] = {}
    for day, transitions in schedule.items():
        if day not in DAYS:
            raise ScheduleError(f"Unknown day '{day}'")
        if not isinstance(transitions, list) or not transitions:
            raise ScheduleError(f"{day}: needs at least one transition")
        if len(transitions) > max_transitions:
            raise ScheduleError(
                f"{day}: {len(transitions)} transitions, max is {max_transitions}"
            )
        seen: set[int] = set()
        out = []
        for t in transitions:
            minutes = hhmm_to_minutes(str(t.get("time", "")))
            if minutes in seen:
                raise ScheduleError(f"{day}: duplicate time {minutes_to_hhmm(minutes)}")
            seen.add(minutes)
            try:
                setpoint = round(float(t.get("setpoint")) * 2) / 2
            except (TypeError, ValueError) as err:
                raise ScheduleError(f"{day}: invalid setpoint") from err
            if not min_setpoint <= setpoint <= max_setpoint:
                raise ScheduleError(
                    f"{day.capitalize()} {minutes_to_hhmm(minutes)}: {setpoint:g} °C is outside "
                    f"{min_setpoint:g}–{max_setpoint:g} °C"
                )
            out.append({"time": minutes_to_hhmm(minutes), "setpoint": setpoint})
        out.sort(key=lambda t: t["time"])
        clean[day] = out
    return clean


def per_day(
    schedule: dict[str, list[dict[str, Any]]],
    pad: bool = True,
) -> list[tuple[list[str], list[dict[str, Any]]]]:
    """One command per day, Monday first, each padded to 6 transitions (receivers; Hive
    valves take just their own, as Zigbee2MQTT sends them: `pad=False`).

    Identical days used to share one command (a multi-day bitmap). Until we know
    Hive receivers handle those, every day is sent on its own; it's a few more
    commands but can't spill onto days that weren't meant to change.
    """
    return [([day], pad_transitions(schedule[day]) if pad else list(schedule[day])) for day in DAYS if day in schedule]


def to_z2m_payloads(
    schedule: dict[str, list[dict[str, Any]]], channel: str | None, *, water: bool = False
) -> list[dict[str, Any]]:
    """Build the list of /set payloads, one per day (`water`: hot water, see water_to_wire)."""
    key = schedule_key(channel)
    if water:
        schedule = water_to_wire(schedule)
    return [
        {
            key: {
                "dayofweek": days,
                "transitions": [
                    {"heatSetpoint": t["setpoint"], "transitionTime": t["time"]}
                    for t in transitions
                ],
            }
        }
        for days, transitions in per_day(schedule)
    ]
