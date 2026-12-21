"""Room sensor → Hive valve: pure decisions (no Home Assistant imports, so unit-testable).

A Hive radiator valve (UK7004240, a Danfoss Ally) measures beside the radiator unless it's
given the room's temperature in `external_measured_room_sensor` (Danfoss 0x4015, centi-°C).
The valve drops the value (back to -8000, "not used") if it isn't refreshed:

- auto-offset mode (`radiator_covered` off): at least every 3 h, at most every 30 min;
- room-sensor mode (`radiator_covered` on): at least every 30 min, at most every 5 min.

Both ZHA and Zigbee2MQTT expose it as a number entity on the valve's device, and
`radiator_covered` as a switch, so it's done through HA entities, not the transports:

- ZHA (zha 2.x, `DanfossExternalMeasuredRoomSensor`): unique id `<ieee>-<ep>-external_measured_room_sensor`,
  translation key `external_temperature_sensor`, in °C (min -80, max 35, step 0.01).
  `DanfossRadiatorCovered`: unique id `…-radiator_covered`, translation key
  `prioritize_external_temperature_sensor`.
- Zigbee2MQTT: unique ids `<ieee>_external_measured_room_sensor_zigbee2mqtt` (raw centi-°C,
  min -8000, max 3500) and `<ieee>_radiator_covered_zigbee2mqtt`.

A Sonoff TRVZB on Zigbee2MQTT (#133) takes it in `external_temperature_input` (°C, 0-99.9) and
uses it while its `temperature_sensor_select` is `remote_temperature`; with no new value for
about 2 h (measured by users; not documented by Sonoff or zigbee-herdsman-converters) it says
`remote_source_offline` and uses its own sensor. It has no "not used" value: letting go is
setting the select back to `local_temperature`.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Any

from .valve_entities import matches as entity_matches

EXTERNAL = "external"
COVERED = "covered"
SELECT = "select"  # a TRVZB's temperature_sensor_select
INPUT = "input"  # a TRVZB's external_temperature_input (°C 0-99.9: never given a Hive valve's -80)

# A TRVZB's mode, passed where a Hive valve's radiator_covered goes.
REMOTE = "remote"
# Its temperature_sensor_select options.
LOCAL_OPTION = "local_temperature"
REMOTE_OPTION = "remote_temperature"
OFFLINE_OPTION = "remote_source_offline"

NOT_USED = -80.0  # °C (-8000 centi-°C): the valve uses its own sensor
CHANGE = 0.2  # °C: send sooner than the refresh when the room moved this much
# Refresh a little before the valve would drop the value (the check runs every minute).
MARGIN = timedelta(minutes=5)
# (at most every, at least every) per radiator_covered mode.
INTERVALS = {
    False: (timedelta(minutes=30), timedelta(hours=3)),
    True: (timedelta(minutes=5), timedelta(minutes=30)),
    REMOTE: (timedelta(minutes=5), timedelta(minutes=30)),  # well inside the TRVZB's ~2 h
}
# No radiator_covered switch: we can't tell the mode, so keep to the shorter limit.
UNKNOWN_INTERVAL = timedelta(minutes=25)

_EXTERNAL_KEYS = ("external_measured_room_sensor",)
_INPUT_KEYS = ("external_temperature_input",)
_EXTERNAL_TRANSLATIONS = ("external_temperature_sensor", "external_measured_room_sensor")
_COVERED_KEYS = ("radiator_covered",)
_COVERED_TRANSLATIONS = ("prioritize_external_temperature_sensor", "radiator_covered")
_SELECT_KEYS = ("temperature_sensor_select",)

# A valve's status, for the panel.
USING = "using"  # the valve has the room sensor's temperature
WAITING = "waiting"  # it should, but nothing has been taken yet (or the sensor's unavailable)
UNSUPPORTED = "unsupported"  # no external sensor entity on the valve's device
OFF = "off"  # the room has no sensor, or the room's toggle is off
OFFLINE = "offline"  # a TRVZB says the remote sensor's offline: it's on its own reading again


def entity_role(domain: str, unique_id: str | None, translation_key: str | None, entity_id: str) -> str | None:
    """Which part an entity on a valve's device plays: EXTERNAL (a Hive valve's number), COVERED
    (its switch), INPUT and SELECT (a TRVZB's number and select) or None."""
    def matches(keys: tuple[str, ...], translations: tuple[str, ...]) -> bool:
        return entity_matches(unique_id, translation_key, entity_id, keys, translations)

    if domain == "number" and matches(_EXTERNAL_KEYS, _EXTERNAL_TRANSLATIONS):
        return EXTERNAL
    if domain == "number" and matches(_INPUT_KEYS, ()):
        return INPUT
    if domain == "switch" and matches(_COVERED_KEYS, _COVERED_TRANSLATIONS):
        return COVERED
    if domain == "select" and matches(_SELECT_KEYS, ()):
        return SELECT
    return None


def native(celsius: float, minimum: Any = None, maximum: Any = None) -> float | int:
    """The number entity's value for a temperature: °C on ZHA, centi-°C on Zigbee2MQTT.

    Told apart by the entity's range (Z2M's runs -8000..3500), clamped to it.
    """
    lo, hi = to_float(minimum), to_float(maximum)
    centi = (hi is not None and hi > 100) or (lo is not None and lo < -100)
    value: float | int = int(round(celsius * 100)) if centi else round(celsius, 1)
    if lo is not None and value < lo:
        value = int(lo) if centi else lo
    if hi is not None and value > hi:
        value = int(hi) if centi else hi
    return value


def celsius(value: Any, minimum: Any = None, maximum: Any = None) -> float | None:
    """The number entity's state back in °C (None when unknown)."""
    number, lo, hi = to_float(value), to_float(minimum), to_float(maximum)
    if number is None:
        return None
    centi = (hi is not None and hi > 100) or (lo is not None and lo < -100)
    return round(number / 100, 2) if centi else number


@dataclass
class Sent:
    """What we last wrote to a valve (in °C) and when."""

    value: float
    at: datetime


def intervals(covered: bool | str | None) -> tuple[timedelta, timedelta]:
    """(least time between writes, when to refresh) for the valve's mode: radiator_covered
    (True / False / None unknown) or REMOTE for a TRVZB."""
    if covered is None:
        return UNKNOWN_INTERVAL, UNKNOWN_INTERVAL
    least, most = INTERVALS[covered]
    return least, most - MARGIN


def decide(last: Sent | None, temperature: float | None, covered: bool | str | None, now: datetime) -> float | None:
    """The value (°C) to write to a valve now, or None to leave it.

    temperature: the room sensor's reading, None when it's unavailable or the room
    shouldn't push (then the valve is cleared once, so it falls back to its own sensor).
    """
    if temperature is None:
        return NOT_USED if last is not None and last.value != NOT_USED else None
    value = round(temperature, 1)
    if last is None or last.value == NOT_USED:
        return value
    least, refresh = intervals(covered)
    elapsed = now - last.at
    if elapsed < least:
        return None
    if elapsed >= refresh or abs(value - last.value) >= CHANGE - 1e-9:
        return value
    return None


def valve_status(
    *, wanted: bool, supported: bool, last: Sent | None, covered: bool | str | None, now: datetime,
    option: str | None = None,
) -> str:
    """USING / WAITING / OFFLINE / UNSUPPORTED / OFF for one valve. `option`: a TRVZB's
    temperature_sensor_select, which has to read remote_temperature for it to be using it."""
    if not wanted:
        return OFF
    if not supported:
        return UNSUPPORTED
    if option == OFFLINE_OPTION and last is not None:
        return OFFLINE  # (only one Hive Local gave the reading to: else not ours to warn about)
    if last is None or last.value == NOT_USED or (covered == REMOTE and option != REMOTE_OPTION):
        return WAITING
    least, refresh = intervals(covered)
    # Past the refresh plus the margin (or past the unknown-mode limit) the valve has dropped it.
    if now - last.at > max(refresh, least) + MARGIN:
        return WAITING
    return USING


def room_status(statuses: list[str]) -> str | None:
    """One line for a room from its valves' statuses: OFFLINE (any: a problem), USING (all),
    "partly", WAITING, UNSUPPORTED (none can), OFF, or None without valves."""
    if not statuses:
        return None
    if all(s == OFF for s in statuses):
        return OFF
    if OFFLINE in statuses:
        return OFFLINE
    if all(s == USING for s in statuses):
        return USING
    if any(s == USING for s in statuses):
        return "partly"
    if all(s == UNSUPPORTED for s in statuses):
        return UNSUPPORTED
    return WAITING


def to_float(value: Any) -> float | None:
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    return number if number == number else None
