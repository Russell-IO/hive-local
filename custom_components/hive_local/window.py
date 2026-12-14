"""Open windows in rooms (issue #9): pure decisions (no Home Assistant imports, so unit-testable).

A room finds out a window's open in one of three ways, best first:

- **Window sensors** chosen for the room (binary sensors, device class window, door, opening
  or garage door): any of them open for OPEN_DELAY turns the room's valves down to frost
  protection until they're all closed.
- **The valves' own detection.** A Hive valve is a Danfoss Ally, which closes itself when it
  sees the temperature fall fast, for up to 30 min. ZHA shows that as an enum sensor
  `…-open_window_detection` (quarantine / closed / maybe / open / external; translation key
  `open_window_detected`) with a switch `…-window_open_feature` to turn it on or off;
  Zigbee2MQTT as `window_open_internal` (quarantine / closed / hold / open / external_open)
  and `window_open_feature`. We leave the valve to it (its target stays as it was) and only
  say so, and keep the boiler from firing for the room meanwhile.
- **A sharp drop** in the room's temperature, for rooms with neither: DROP within DROP_WITHIN
  while the room wants heat turns its valves down for DROP_HOLD, or until it's warmed RECOVER
  from its lowest (the window was closed).

The per-room toggle (`window_detection`, on by default) covers what we do ourselves (the
first and last); the valves' own detection is theirs, so it's always reported.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

OPEN_DELAY = 60  # s a window sensor must stay open before the room is turned down
DROP = 1.5  # °C ...
DROP_WITHIN = 5 * 60  # ... within this many seconds counts as a window opened
DROP_HOLD = 30 * 60  # s the room is held down after a drop
RECOVER = 0.5  # °C above the lowest reading that ends a drop's hold early
HISTORY = DROP_WITHIN + 60  # s of readings kept

WINDOW_CLASSES = ("window", "door", "opening", "garage_door")

SENSOR = "sensor"  # a window sensor
DROP_SOURCE = "drop"  # the room's temperature fell sharply
VALVE = "valve"  # a valve's own detection

STATE = "state"  # the valve's open window detection sensor
FEATURE = "feature"  # the valve's switch for its own detection

_STATE_KEYS = ("open_window_detection", "window_open_internal")
_STATE_TRANSLATIONS = ("open_window_detected", "open_window_detection", "window_open_internal")
_FEATURE_KEYS = ("window_open_feature",)
_FEATURE_TRANSLATIONS = ("use_internal_window_detection", "window_open_feature")

_VALVE_OPEN = {"open", "external", "external_open"}
_VALVE_CLOSED = {"closed", "quarantine", "maybe", "hold"}


def entity_role(domain: str, unique_id: str | None, translation_key: str | None, entity_id: str) -> str | None:
    """Which part an entity on a valve's device plays: STATE (sensor), FEATURE (switch) or None."""
    unique_id = (unique_id or "").lower().removesuffix("_zigbee2mqtt")
    object_id = entity_id.split(".", 1)[-1].lower()

    def matches(keys: tuple[str, ...], translations: tuple[str, ...]) -> bool:
        return (
            translation_key in translations
            or any(unique_id.endswith((f"-{k}", f"_{k}")) or unique_id == k for k in keys)
            or any(object_id.endswith(k) for k in keys)
        )

    if domain == "sensor" and matches(_STATE_KEYS, _STATE_TRANSLATIONS):
        return STATE
    if domain == "switch" and matches(_FEATURE_KEYS, _FEATURE_TRANSLATIONS):
        return FEATURE
    return None


def valve_open(state: str | None) -> bool | None:
    """A valve's own detection: True (it's closed itself for an open window), False, or None (unknown)."""
    value = str(state or "").strip().lower().replace(" ", "_")
    if value in _VALVE_OPEN:
        return True
    if value in _VALVE_CLOSED:
        return False
    return None


def valve_detects(state: str | None, feature: str | None) -> bool:
    """The valve can see open windows itself: it reports its detection, and it isn't turned off."""
    return state is not None and state not in ("unavailable", "unknown") and feature != "off"


def sensors_open(states: list[str | None]) -> bool | None:
    """Window sensors' states → True (any open), False (all closed) or None (none has a state)."""
    known = [s for s in states if s in ("on", "off")]
    if not known:
        return None
    return "on" in known


def dropped(readings: list[tuple[float, float]], now: float, current: float | None) -> bool:
    """The room fell DROP or more within DROP_WITHIN: the warmest recent reading against now."""
    if current is None:
        return False
    recent = [t for at, t in readings if now - at <= DROP_WITHIN]
    return bool(recent) and max(recent) - current >= DROP - 1e-9


def remember(readings: list[tuple[float, float]], now: float, current: float | None) -> list[tuple[float, float]]:
    """Add a reading and forget the old ones."""
    kept = [(at, t) for at, t in readings if now - at <= HISTORY]
    if current is not None:
        kept.append((now, current))
    return kept


@dataclass
class Hold:
    """A room turned down for an open window, and each valve's target to put back."""

    room_id: str
    source: str  # SENSOR or DROP_SOURCE
    since: float
    until: float | None = None  # a drop's hold ends by then
    low: float | None = None  # the lowest reading since (a drop's)
    targets: dict[str, float | None] = field(default_factory=dict)

    def as_store(self) -> dict[str, Any]:
        return {
            "room_id": self.room_id,
            "source": self.source,
            "since": self.since,
            "until": self.until,
            "low": self.low,
            "targets": dict(self.targets),
        }

    @classmethod
    def from_store(cls, data: Any) -> Hold | None:
        try:
            return cls(
                room_id=str(data["room_id"]),
                source=data["source"] if data["source"] in (SENSOR, DROP_SOURCE) else SENSOR,
                since=float(data["since"]),
                until=float(data["until"]) if data.get("until") is not None else None,
                low=float(data["low"]) if data.get("low") is not None else None,
                targets={str(k): (float(v) if v is not None else None) for k, v in (data.get("targets") or {}).items()},
            )
        except (KeyError, TypeError, ValueError):
            return None


START_SENSOR = "start_sensor"
START_DROP = "start_drop"
END = "end"


def decide(
    hold: Hold | None,
    *,
    enabled: bool,
    off: bool,
    sensors: bool | None,
    open_for: float,
    use_drop: bool,
    dropped_now: bool,
    current: float | None,
    now: float,
) -> str | None:
    """What to do with a room now: START_SENSOR, START_DROP, END or None (leave it).

    enabled: the room's toggle. off: the room's Off (or away), which already holds frost
    protection. sensors: its window sensors (None without any, or none reporting). open_for:
    seconds they've been open. use_drop: look for a sharp drop (no sensors, the valves can't
    see open windows themselves, and the room wants heat). current: the room's temperature.
    """
    if hold is not None:
        if not enabled or off:
            return END
        if hold.source == SENSOR:
            # Closed, or the sensors went (removed, unavailable): back to heating.
            return None if sensors is True else END
        # A drop: over after DROP_HOLD, or once the room warms again; sensors added decide instead.
        if sensors is not None or (hold.until is not None and now >= hold.until):
            return END
        if current is not None and hold.low is not None and current >= hold.low + RECOVER - 1e-9:
            return END
        return None
    if not enabled or off:
        return None
    if sensors is True and open_for >= OPEN_DELAY:
        return START_SENSOR
    if sensors is None and use_drop and dropped_now:
        return START_DROP
    return None


def wants_heat(target: float | None, target_range: list[float] | None, frost: float) -> bool:
    """The room is set above frost protection (so a window open is losing heat we're paying for)."""
    top = target if target is not None else (target_range[1] if target_range else None)
    return top is not None and top > frost + 0.05


def same(a: float | None, b: float | None) -> bool:
    return a is not None and b is not None and abs(a - b) < 0.05
