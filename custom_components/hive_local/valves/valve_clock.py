"""When a Hive valve's clock is due to be checked and set (no Home Assistant imports).

The Hive valve (a Danfoss Ally) has no idea of the time until the gateway sets it:
Danfoss expects the gateway to set the Time cluster when the valve joins or rejoins
and at least weekly after that, and the valve loses the time again on a battery
change, an OTA update or a reset, falling back to a factory default in January 2017.
Zigbee2MQTT does this itself; ZHA doesn't, so on ZHA Hive Local does it
(valve_clock_controller.py).

The state is kept in memory only: after a restart every valve is simply due again,
so a clock that went wrong while Home Assistant was down is caught at startup.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Any

# Danfoss: set the time at least once a week while a schedule is running.
SYNC_INTERVAL = timedelta(days=7)
# A valve that couldn't be set (asleep, refusing, unreachable) is tried again after
# an hour, then two, four... up to a day, rather than at every check.
RETRY_INTERVAL = timedelta(hours=1)
MAX_RETRY_INTERVAL = timedelta(days=1)
# A valve coming back from unavailable (a battery change loses its clock) is due at
# once, unless we only just tried: a flapping valve shouldn't be woken over and over.
RETURN_MIN_INTERVAL = timedelta(minutes=5)


@dataclass
class ClockState:
    """What we know about one valve's clock."""

    next_due: datetime | None = None  # None: due now (never checked, or just returned)
    last_attempt: datetime | None = None
    last_checked: datetime | None = None  # last time it read right (set by us or already right)
    last_set: datetime | None = None  # last time we actually wrote the time
    offset: int | None = None  # seconds out at the last check
    error: str | None = None
    failures: int = 0  # in a row; drives the retry backoff


def due(state: ClockState | None, now: datetime) -> bool:
    return state is None or state.next_due is None or now >= state.next_due


def retry_delay(failures: int) -> timedelta:
    """How long to wait after the nth failure in a row (1st: an hour, then doubling)."""
    return min(RETRY_INTERVAL * 2 ** max(failures - 1, 0), MAX_RETRY_INTERVAL)


def checked(state: ClockState, now: datetime, *, offset: int | None, was_set: bool) -> ClockState:
    """The clock reads right now (we set it, or it already was): next check in a week."""
    state.last_attempt = now
    state.last_checked = now
    if was_set:
        state.last_set = now
    state.offset = offset
    state.error = None
    state.failures = 0
    state.next_due = now + SYNC_INTERVAL
    return state


def failed(state: ClockState, now: datetime, error: str) -> ClockState:
    state.last_attempt = now
    state.error = error
    state.failures += 1
    state.next_due = now + retry_delay(state.failures)
    return state


def returned(state: ClockState, now: datetime) -> bool:
    """The valve came back from unavailable: due at once, backoff forgotten.

    A battery change or a rejoin loses the clock, so this is the moment to set it
    again rather than wait out the week. False (left as it was) if we checked it
    only just now, so a valve flapping in and out isn't woken every time; a return
    after a failure always counts, since coming back is what the retry was for.
    """
    if (
        state.error is None
        and state.last_attempt is not None
        and now - state.last_attempt < RETURN_MIN_INTERVAL
    ):
        return False
    state.next_due = now
    state.failures = 0
    return True


def as_dict(state: ClockState | None) -> dict[str, Any]:
    """For diagnostics."""
    if state is None:
        return {"checked": None, "set": None, "offset": None, "error": None, "next_due": None}
    return {
        "checked": state.last_checked.isoformat() if state.last_checked else None,
        "set": state.last_set.isoformat() if state.last_set else None,
        "offset": state.offset,
        "error": state.error,
        "failures": state.failures,
        "next_due": state.next_due.isoformat() if state.next_due else None,
    }
