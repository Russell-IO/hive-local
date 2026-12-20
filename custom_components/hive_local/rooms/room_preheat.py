"""Pre-heat for rooms: warm a room up early, so it's at temperature when its valves' schedule says.
Pure: no Home Assistant imports.

The plan and the warm-up rate are the receiver's (`preheat.plan`, `preheat.learn_rate`),
from the room's weekly schedule (kept on its valves, #5) and its climate entity's history.
Pre-heating sets the room's valves to the coming temperature early. On their schedule, the
valves hold a target set by hand until their next scheduled change, which then sets the
same temperature, so if Home Assistant stops mid-way the room simply carries on with its
schedule. Ending early puts the valves back to what the schedule holds now.
"""

from __future__ import annotations

from bisect import bisect_right
from dataclasses import replace
from typing import Any

from ..heating.demand import scheduled_now as _scheduled
from ..heating.preheat import Schedule
from ..stats.stats import Sample
from .rooms import _number

# A Hive valve's lowest setpoint: "off" slots written before frost protection was used.
VALVE_OFF = 5.0
# Targets this close count as the same.
SAME = 0.25


def scheduled_now(schedule: Schedule, *, weekday: int, minute: int, frost: float) -> float | None:
    """What the room's schedule holds now (weekday 0 = Monday), or None if we don't know.

    Slots at 5 °C or below are "off" from older writes: frost protection, as the editor shows them.
    """
    value = _scheduled(schedule, weekday=weekday, minute=minute)
    if value is None:
        return None
    return frost if value <= VALVE_OFF else value


def judge(setpoint: float, targets: dict[str, Any], taken: set[str]) -> tuple[set[str], bool]:
    """Has someone changed a valve during the pre-heat?

    `taken` are the valves already seen at our setpoint. A valve seen at it and now at
    something else was turned (on the valve, its own entity or the room's target). A valve
    that never showed our setpoint (asleep, or it refused) isn't judged.
    Returns the valves seen at the setpoint now, and whether one was changed.
    """
    now_taken = set(taken)
    changed = False
    for entity_id, raw in targets.items():
        value = _number(raw)
        if value is None:
            continue  # unavailable: no news
        if abs(value - setpoint) <= SAME:
            now_taken.add(entity_id)
        elif entity_id in taken:
            changed = True
    return now_taken, changed


def with_boiler(room: list[Sample], boiler: list[Sample]) -> list[Sample]:
    """The room's history, heating only while the boiler was firing too.

    A valve can be open while the boiler is off (the heating's schedule is off, or it was
    warm enough at the receiver's thermostat). The room then barely warms, and counting
    those stretches as warm-ups made the learned rate too slow, so pre-heat started too
    early. The receiver's heating entity says when the boiler was firing.

    One sample at every time either changed, with the room's readings and both heating.
    """
    room = sorted(room, key=lambda s: s.t)
    boiler = sorted(boiler, key=lambda s: s.t)
    if not room:
        return []
    boiler_t = [s.t for s in boiler]
    room_t = [s.t for s in room]
    out = []
    for t in sorted({*room_t, *(b for b in boiler_t if b >= room_t[0])}):
        r = room[bisect_right(room_t, t) - 1]
        i = bisect_right(boiler_t, t) - 1
        firing = i >= 0 and boiler[i].heating
        out.append(replace(r, t=t, heating=r.heating and firing))
    return out
