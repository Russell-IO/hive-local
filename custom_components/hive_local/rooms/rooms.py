"""Pure room helpers (no Home Assistant imports, so they're unit-testable).

Rooms are house-wide. A room is a set of radiator valves (their HA climate entities: Hive
valves and Sonoff TRVZBs, on ZHA or Zigbee2MQTT), any number of temperature sensors
(averaged, #23), and the receiver (config entry) whose zone heats it:

    {"id": "a1b2c3", "name": "Lounge", "valves": ["climate.lounge_trv"],
     "sensors": ["sensor.lounge_temp"], "receiver": "<entry_id>", "sensor_on_valves": true}

Rooms saved before #23 have one "sensor" (or None) instead; `room_sensors` reads either, and
RoomManager moves them over when it loads. The room temperature is the average of the sensors
that are reporting (`average`), else the valves' own readings.

sensor_on_valves (default true; missing in rooms saved before it) pushes the room
temperature into each valve (valve_sensor.py). windows (binary sensors) and window_detection
(default true) are for open windows (window.py, issue #9).

Each valve's live state comes in as:

    {"entity_id", "name", "available", "current_temperature", "target", "hvac_action", "battery"}
"""

from __future__ import annotations

import secrets
from typing import Any

LOW_BATTERY = 20  # % at or below which a valve's battery is flagged

# The Hive radiator valve (UK7004240) is a rebadged Danfoss Ally. ZHA reports it as
# manufacturer "Danfoss" with Hive's own model ids TRV001/TRV003; Zigbee2MQTT as
# vendor Hive, model "Radiator valve (UK7004240)".
HIVE_VALVE_IDS = ("TRV001", "TRV003", "UK7004240")

HIVE = "hive"
SONOFF_TRVZB = "sonoff_trvzb"  # #62: model_id "TRVZB", on ZHA or Zigbee2MQTT

# Which ids in a device's model / model_id make it a room valve, per kind.
_VALVE_IDS = {HIVE: HIVE_VALVE_IDS, SONOFF_TRVZB: ("TRVZB",)}

# What only some valves can do: a weekly schedule kept on the valve (#5), the room sensor
# pushed into it (#3) and its clock kept set. Everything else goes through its climate entity.
SCHEDULE = "schedule"
ROOM_SENSOR = "room_sensor"
CLOCK = "clock"
ALL_CAPABILITIES = frozenset({SCHEDULE, ROOM_SENSOR, CLOCK})
# A TRVZB's schedule is only pushed (trvzb.py); it takes the room sensor on Zigbee2MQTT only (#133,
# valve_capabilities).
_CAPABILITIES = {HIVE: ALL_CAPABILITIES, SONOFF_TRVZB: frozenset({SCHEDULE, ROOM_SENSOR})}


def valve_kind(model: str | None, model_id: str | None = None) -> str | None:
    """Which kind of room valve a device is (HIVE, SONOFF_TRVZB), or None for anything else."""
    text = f"{model or ''} {model_id or ''}".upper()
    return next((kind for kind, ids in _VALVE_IDS.items() if any(i in text for i in ids)), None)


def valve_capabilities(kind: str | None, transport: str | None = None) -> set[str]:
    """What a kind of valve can do. A Sonoff TRVZB takes the room sensor on Zigbee2MQTT only
    (#133: its ZHA quirk's entities aren't handled yet), so not when the transport's unknown."""
    capabilities = set(_CAPABILITIES.get(kind, ()))
    if kind == SONOFF_TRVZB and transport != "z2m":
        capabilities.discard(ROOM_SENSOR)
    return capabilities


def room_capabilities(valves: list[set[str] | None]) -> set[str]:
    """What every valve in a room can do, from each valve's capabilities.

    A valve of no known kind (None: its entity renamed or its device removed in HA) takes
    nothing away; only a known valve that can't do something (a Sonoff TRVZB, the clock) does.
    """
    return set(ALL_CAPABILITIES).intersection(*(c for c in valves if c is not None))


NAME_MAX = 40


# Readings outside this are a sensor reporting nonsense (-80 "no reading", 6553.5 from an
# unset 0xFFFF), not a room. The same in °C and °F, so it holds in either unit system.
SENSOR_MIN = -40.0
SENSOR_MAX = 140.0


def room_sensors(room: dict[str, Any]) -> list[str]:
    """A room's temperature sensors: `sensors`, or a room saved before #23 with one `sensor`."""
    if "sensors" in room:
        return list(room.get("sensors") or [])
    return [room["sensor"]] if room.get("sensor") else []


def sensor_value(value: Any) -> float | None:
    """A sensor's reading as a number, or None when it's not one or not plausible."""
    number = _number(value)
    return number if number is not None and SENSOR_MIN <= number <= SENSOR_MAX else None


def average(values: list[float]) -> float | None:
    """The room temperature from its sensors' readings: one as it is, several averaged."""
    if not values:
        return None
    return values[0] if len(values) == 1 else round(sum(values) / len(values), 1)


class RoomError(ValueError):
    """Raised for invalid room definitions (shown to the user)."""


def new_room_id(existing: set[str]) -> str:
    while (room_id := secrets.token_hex(3)) in existing:
        pass
    return room_id


def clean_room(
    raw: dict[str, Any],
    *,
    known_valves: set[str],
    known_sensors: set[str],
    receivers: list[str],
    known_windows: set[str] | None = None,
) -> dict[str, Any]:
    """Validate a room from the panel: a name, valves, its sensors, and its receiver.

    With one receiver the room is heated by it; with several the panel must say which.
    """
    name = " ".join(str(raw.get("name") or "").split())
    if not name:
        raise RoomError("Give the room a name")
    if len(name) > NAME_MAX:
        raise RoomError(f"Room names can be at most {NAME_MAX} characters")
    valves = list(dict.fromkeys(raw.get("valves") or []))
    if not valves:
        raise RoomError("Pick at least one radiator valve")
    if unknown := [v for v in valves if v not in known_valves]:
        raise RoomError(f"Not a radiator valve Hive Local can use: {', '.join(unknown)}")
    # `sensors`, or one `sensor` from a panel from before #23.
    sensors = list(dict.fromkeys(raw.get("sensors") if raw.get("sensors") is not None else [raw.get("sensor")]))
    sensors = [s for s in sensors if s]
    if unknown := [s for s in sensors if s not in known_sensors]:
        raise RoomError(f"Not a temperature sensor: {', '.join(unknown)}")
    receiver = raw.get("receiver") or None
    if receiver is None and len(receivers) == 1:
        receiver = receivers[0]
    if receiver is None:
        raise RoomError("Choose which receiver heats this room")
    if receiver not in receivers:
        raise RoomError("That receiver isn't set up in Hive Local")
    sensor_on_valves = raw.get("sensor_on_valves")
    windows = list(dict.fromkeys(raw.get("windows") or []))
    if unknown := [w for w in windows if w not in (known_windows or set())]:
        raise RoomError(f"Not a window sensor: {', '.join(unknown)}")
    window_detection = raw.get("window_detection")
    return {
        "name": name,
        "valves": valves,
        "sensors": sensors,
        "receiver": receiver,
        "sensor_on_valves": True if sensor_on_valves is None else bool(sensor_on_valves),
        "windows": windows,
        "window_detection": True if window_detection is None else bool(window_detection),
    }


def suggest_rooms(
    valves: list[dict[str, Any]], sensors: list[dict[str, Any]], taken: set[str]
) -> list[dict[str, Any]]:
    """A room per HA area that has Hive valves not in a room yet, for first-time setup.

    valves: {"entity_id", "area"}; sensors: {"entity_id", "area"} (temperature sensors
    that aren't on a valve). Each suggestion takes the area's free valves and all its
    sensors, averaged (none: the valves' own readings). Valves with no area aren't suggested.
    """
    by_area: dict[str, list[str]] = {}
    for valve in valves:
        if valve.get("area") and valve["entity_id"] not in taken:
            by_area.setdefault(valve["area"], []).append(valve["entity_id"])
    out = []
    for area in sorted(by_area, key=str.lower):
        found = [s["entity_id"] for s in sensors if s.get("area") == area]
        out.append({"name": area[:NAME_MAX], "valves": by_area[area], "sensors": found})
    return out


def _number(value: Any) -> float | None:
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    return number if number == number else None  # drop NaN


def _heating(valve: dict[str, Any], room_temperature: float | None) -> bool:
    """A valve heating: it says so and the room is below its target (or either isn't known).

    A Hive valve turned down, or set to frost protection, closes over several minutes and
    keeps reporting "heating" meanwhile, which showed "Heating to 6.5°" in a warm room.
    """
    if valve.get("hvac_action") != "heating":
        return False
    target = _number(valve.get("target"))
    reading = room_temperature if room_temperature is not None else _number(valve.get("current_temperature"))
    return target is None or reading is None or reading < target


def summarise(valves: list[dict[str, Any]], sensor_temperature: Any = None) -> dict[str, Any]:
    """One room's status from its valves' states and its sensors' (averaged) reading."""
    live = [v for v in valves if v.get("available")]
    sensor = _number(sensor_temperature)
    readings = [t for v in live if (t := _number(v.get("current_temperature"))) is not None]
    if sensor is not None:
        current, source = sensor, "sensor"
    elif readings:
        current, source = round(sum(readings) / len(readings), 1), "valves"
    else:
        current, source = None, None

    targets = sorted({t for v in live if (t := _number(v.get("target"))) is not None})
    batteries = [b for v in valves if (b := _number(v.get("battery"))) is not None]
    heating = [v["entity_id"] for v in live if _heating(v, current)]
    return {
        "current_temperature": current,
        "temperature_source": source,
        # One target if the valves agree; otherwise the spread, so the panel can say so.
        "target": targets[0] if len(targets) == 1 else None,
        "target_range": [targets[0], targets[-1]] if len(targets) > 1 else None,
        "heating": bool(heating),
        "heating_valves": heating,
        "unavailable": [v["entity_id"] for v in valves if not v.get("available")],
        "lowest_battery": min(batteries) if batteries else None,
        "battery_low": bool(batteries) and min(batteries) <= LOW_BATTERY,
    }
