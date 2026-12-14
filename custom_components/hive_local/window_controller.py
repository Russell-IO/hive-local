"""Open windows in rooms (issue #9, house-wide): `window.py` decides, this acts.

Every 30 s, and whenever a room's window sensor changes, each room is looked at. A room with
a window open (its sensors, or a sharp drop in its temperature) is held at its receiver's frost
protection: every valve's target is kept and the valves are set down, and anything that moves
a valve back up meanwhile (a room boost, the valves' schedule, someone at the valve) is kept as
the target to go back to and turned down again. When the window's closed (or a drop's hold is
over) each valve gets its target back. Holds are kept in `.storage/hive_local.window`, so a
restart still puts the targets back.

A valve's own detection (the Danfoss Ally closes itself) is left to the valve; it's reported,
and like a held room it doesn't call for heat (`is_open`, read by each receiver's rooms demand)
or start a pre-heat.
"""

from __future__ import annotations

import asyncio
import logging
from collections.abc import Callable
from datetime import timedelta
from typing import TYPE_CHECKING, Any

from homeassistant.const import ATTR_TEMPERATURE, EVENT_HOMEASSISTANT_STOP, STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.core import Event, HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.dispatcher import async_dispatcher_connect, async_dispatcher_send
from homeassistant.helpers.event import async_track_state_change_event, async_track_time_interval
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from . import window as w
from .const import DOMAIN, SIGNAL_STATUS
from .rooms import summarise

if TYPE_CHECKING:
    from .room_manager import RoomManager

_LOGGER = logging.getLogger(__name__)

DATA_WINDOWS = f"{DOMAIN}_windows"
STORE_VERSION = 1
TICK = timedelta(seconds=30)
# Send frost protection again to a valve still showing its old target after this long (it may
# have been asleep, or the command lost).
RESEND = 5 * 60
# Give up putting a valve's target back after this long.
RESTORE_GIVE_UP = 6 * 3600


class Windows:
    def __init__(self, hass: HomeAssistant, rooms: RoomManager) -> None:
        self.hass = hass
        self.rooms = rooms
        self.holds: dict[str, w.Hold] = {}
        # Targets still to put back (a valve was unavailable when its hold ended): room → entity → (target, since).
        self.pending: dict[str, dict[str, tuple[float, float]]] = {}
        self._readings: dict[str, list[tuple[float, float]]] = {}
        self._open_since: dict[str, float] = {}
        self._sent: dict[str, float] = {}
        self._open: dict[str, str] = {}  # room → source, as last told to the rest
        self._store: Store[dict[str, Any]] = Store(hass, STORE_VERSION, f"{DOMAIN}.window")
        self._lock = asyncio.Lock()
        self._unsubs: list[Callable[[], None]] = []
        self._unsub_sensors: Callable[[], None] | None = None
        self._tracked: list[str] = []

    async def async_load(self) -> None:
        data = await self._store.async_load() or {}
        for raw in data.get("holds") or []:
            if hold := w.Hold.from_store(raw):
                self.holds[hold.room_id] = hold
        for room_id, targets in (data.get("pending") or {}).items():
            self.pending[room_id] = {e: (float(t), float(s)) for e, (t, s) in targets.items()}
        self._open = {room_id: hold.source for room_id, hold in self.holds.items()}

    @callback
    def start(self) -> None:
        from .room_manager import SIGNAL_ROOMS  # noqa: PLC0415 - avoid an import cycle

        self._unsubs.append(async_track_time_interval(self.hass, self._tick, TICK))
        self._unsubs.append(async_dispatcher_connect(self.hass, SIGNAL_ROOMS, self._rooms_changed))
        self._track_sensors()
        # House-wide, so nothing unloads it: stop when HA stops.
        self.hass.bus.async_listen_once(EVENT_HOMEASSISTANT_STOP, self.stop)

    @callback
    def stop(self, _event: Event | None = None) -> None:
        for unsub in self._unsubs:
            unsub()
        self._unsubs.clear()
        if self._unsub_sensors:
            self._unsub_sensors()
            self._unsub_sensors = None

    @callback
    def _track_sensors(self) -> None:
        if self._unsub_sensors:
            self._unsub_sensors()
        self._tracked = sorted({s for room in self.rooms.rooms for s in room.get("windows") or []})
        self._unsub_sensors = async_track_state_change_event(self.hass, self._tracked, self._tick)

    @callback
    def _rooms_changed(self) -> None:
        """Rooms were saved, or something about them changed (fired by us too, so don't check here:
        the next tick does)."""
        if sorted({s for room in self.rooms.rooms for s in room.get("windows") or []}) != self._tracked:
            self._track_sensors()
            self._tick()

    @callback
    def _tick(self, *_args: Any) -> None:
        self.hass.async_create_background_task(self.async_check(), f"{DOMAIN} windows")

    # -- what the rest asks ----------------------------------------------------------------

    def holding(self, room_id: str) -> bool:
        """The room's valves are turned down for an open window."""
        return room_id in self.holds

    def is_open(self, room_id: str) -> bool:
        """A window's open in the room (turned down by us, or a valve closed itself): it doesn't
        call for heat or pre-heat."""
        return room_id in self.holds or bool(self._valves_open(room_id))

    def targets_for(self, room_id: str, valves: list[str]) -> dict[str, float | None]:
        """Each valve's real target: the one kept while the window's open, else what it holds."""
        hold = self.holds.get(room_id)
        return {v: hold.targets[v] if hold and v in hold.targets else self.rooms._target(v) for v in valves}  # noqa: SLF001

    def saved_target(self, room_id: str) -> float | None:
        """The room's target while held (the highest kept), for its climate entity."""
        hold = self.holds.get(room_id)
        targets = [t for t in (hold.targets.values() if hold else []) if t is not None]
        return max(targets) if targets else None

    @callback
    def set_saved(self, room_id: str, temperature: float) -> None:
        """The room's target was changed while held: it's what the valves go back to."""
        hold = self.holds[room_id]
        for entity_id in self.rooms._room(room_id)["valves"]:  # noqa: SLF001
            hold.targets[entity_id] = temperature
        self._save()
        self._changed(rooms_only=True)

    @callback
    def release(self, room_id: str) -> dict[str, float | None] | None:
        """Let the room go without putting the targets back (it's being turned Off, which holds
        frost protection anyway). Returns the targets kept, for Off to put back later."""
        hold = self.holds.pop(room_id, None)
        pending = self.pending.pop(room_id, None)
        if hold is None and pending is None:
            return None
        targets = {e: t for e, (t, _s) in (pending or {}).items()} | (hold.targets if hold else {})
        self._readings.pop(room_id, None)
        self._save()
        self._changed()
        return targets

    @callback
    def room_deleted(self, room_id: str) -> None:
        if self.holds.pop(room_id, None) or self.pending.pop(room_id, None):
            self._save()
        self._readings.pop(room_id, None)
        self._open_since.pop(room_id, None)

    def as_dict(self, room_id: str) -> dict[str, Any] | None:
        """For the panel: the room's open window (None when there isn't one)."""
        room = self._find(room_id)
        if room is None:
            return None
        hold = self.holds.get(room_id)
        valves = self._valves_open(room_id)
        if hold is None and not valves:
            return None
        names = []
        if hold is not None and hold.source == w.SENSOR:
            names = [s.name for e in room.get("windows") or [] if (s := self.hass.states.get(e)) and s.state == "on"]
        return {
            "source": hold.source if hold else w.VALVE,
            "since": _iso(hold.since) if hold else None,
            "until": _iso(hold.until) if hold and hold.until else None,
            "sensors": names,
            "valves": [self._name(v) for v in valves],
        }

    def method(self, room_id: str) -> str:
        """How the room finds open windows: "sensors", "valves", "drop" or "off"."""
        room = self._find(room_id)
        if room is None or not room.get("window_detection", True):
            return "off"
        if room.get("windows"):
            return "sensors"
        if self._valves_detect(room):
            return "valves"
        return "drop"

    # -- the valves' own detection ------------------------------------------------------------

    def _valve_entities(self, valve: str) -> tuple[str | None, str | None]:
        """The valve device's open window detection sensor and its on/off switch."""
        registry = er.async_get(self.hass)
        entry = registry.async_get(valve)
        state = feature = None
        if entry and entry.device_id:
            for other in er.async_entries_for_device(registry, entry.device_id):
                if other.disabled_by is not None:
                    continue
                role = w.entity_role(other.domain, other.unique_id, other.translation_key, other.entity_id)
                if role == w.STATE and state is None:
                    state = other.entity_id
                elif role == w.FEATURE and feature is None:
                    feature = other.entity_id
        return state, feature

    def _state(self, entity_id: str | None) -> str | None:
        state = self.hass.states.get(entity_id) if entity_id else None
        return state.state if state else None

    def _valves_detect(self, room: dict[str, Any]) -> bool:
        """Every valve in the room sees open windows itself."""
        if not room["valves"]:
            return False
        for valve in room["valves"]:
            state, feature = self._valve_entities(valve)
            if not w.valve_detects(self._state(state), self._state(feature)):
                return False
        return True

    def _valves_open(self, room_id: str) -> list[str]:
        room = self._find(room_id)
        if room is None:
            return []
        out = []
        for valve in room["valves"]:
            state, feature = self._valve_entities(valve)
            if self._state(feature) != "off" and w.valve_open(self._state(state)):
                out.append(valve)
        return out

    @callback
    def tracked_entities(self) -> set[str]:
        """Window sensors and the valves' detection sensors, for the rooms subscription."""
        out: set[str] = set()
        for room in self.rooms.rooms:
            out.update(room.get("windows") or [])
            for valve in room["valves"]:
                state, feature = self._valve_entities(valve)
                out.update(e for e in (state, feature) if e)
        return out

    # -- the check ---------------------------------------------------------------------------------

    async def async_check(self) -> None:
        async with self._lock:
            now = dt_util.utcnow().timestamp()
            for room in list(self.rooms.rooms):
                try:
                    await self._async_room(room, now)
                except Exception:  # noqa: BLE001 - one room mustn't stop the others
                    _LOGGER.warning("Open window check failed for %s", room.get("name"), exc_info=True)
            for room_id in [r for r in self.holds if self._find(r) is None]:
                self.room_deleted(room_id)
            if self.pending:
                await self._async_retry(now)
            now_open = {
                room["id"]: (self.holds[room["id"]].source if room["id"] in self.holds else w.VALVE)
                for room in self.rooms.rooms
                if self.is_open(room["id"])
            }
            if now_open != self._open:
                self._open = now_open
                self._changed()

    async def _async_room(self, room: dict[str, Any], now: float) -> None:
        room_id = room["id"]
        frost = self.rooms.frost(room_id)
        states = [self._state(e) for e in room.get("windows") or []]
        sensors = w.sensors_open(states)
        if sensors is True:
            self._open_since.setdefault(room_id, now)
        else:
            self._open_since.pop(room_id, None)
        valves = [self.rooms._valve(v) for v in room["valves"]]  # noqa: SLF001
        sensor = self.hass.states.get(room["sensor"]) if room.get("sensor") else None
        summary = summarise(valves, sensor.state if sensor else None)
        current = summary.get("current_temperature")
        readings = w.remember(self._readings.get(room_id, []), now, current)
        self._readings[room_id] = readings
        hold = self.holds.get(room_id)
        if hold is not None and hold.source == w.DROP_SOURCE and current is not None:
            hold.low = current if hold.low is None else min(hold.low, current)
        verdict = w.decide(
            hold,
            enabled=room.get("window_detection", True),
            off=self.rooms.mode(room_id) == "off" or "away_restore" in room,
            sensors=sensors,
            open_for=now - self._open_since.get(room_id, now),
            use_drop=not room.get("windows")
            and not self._valves_detect(room)
            and w.wants_heat(summary.get("target"), summary.get("target_range"), frost),
            dropped_now=w.dropped(readings, now, current),
            current=current,
            now=now,
        )
        if verdict in (w.START_SENSOR, w.START_DROP):
            await self._async_start(room, verdict, frost, current, now)
        elif verdict == w.END and hold is not None:
            await self._async_end(room, hold, frost, now)
        elif hold is not None:
            await self._async_keep_down(room, hold, frost, now)

    async def _async_start(self, room: dict[str, Any], verdict: str, frost: float, current: float | None, now: float) -> None:
        room_id = room["id"]
        targets = {v: self.rooms._target(v) for v in room["valves"]}  # noqa: SLF001
        # A target still waiting to go back from an earlier hold is the real one.
        for entity_id, (target, _since) in self.pending.pop(room_id, {}).items():
            if entity_id in targets:
                targets[entity_id] = target
        if verdict == w.START_SENSOR:
            hold = w.Hold(room_id, w.SENSOR, now, targets=targets)
            _LOGGER.info("A window's open in %s: turning its valves down to %s °C", room.get("name"), frost)
        else:
            hold = w.Hold(room_id, w.DROP_SOURCE, now, until=now + w.DROP_HOLD, low=current, targets=targets)
            _LOGGER.info(
                "%s's temperature dropped sharply (window open?): turning its valves down to %s °C for %s min",
                room.get("name"), frost, w.DROP_HOLD // 60,
            )
        self.holds[room_id] = hold
        self._readings.pop(room_id, None)
        self._save()
        for entity_id in room["valves"]:
            if not w.same(targets.get(entity_id), frost):
                await self._async_set_one(entity_id, frost)
        self._changed()

    async def _async_keep_down(self, room: dict[str, Any], hold: w.Hold, frost: float, now: float) -> None:
        """Anything that moved a valve up meanwhile is what it goes back to; turn it down again."""
        changed = False
        for entity_id in room["valves"]:
            target = self.rooms._target(entity_id)  # noqa: SLF001
            if target is None or w.same(target, frost) or not self._available(entity_id):
                continue
            if entity_id not in hold.targets or not w.same(target, hold.targets[entity_id]):
                _LOGGER.debug("%s moved to %s °C with the window open: kept for later", entity_id, target)
                hold.targets[entity_id] = target
                changed = True
            elif now - self._sent.get(entity_id, 0) < RESEND:
                continue  # still waiting for it to take frost protection
            await self._async_set_one(entity_id, frost)
        if changed:
            self._save()

    async def _async_end(self, room: dict[str, Any], hold: w.Hold, frost: float, now: float) -> None:
        room_id = room["id"]
        del self.holds[room_id]
        self._readings.pop(room_id, None)
        _LOGGER.info("%s: window closed, putting the valves' targets back", room.get("name"))
        for entity_id, target in hold.targets.items():
            if target is None or entity_id not in room["valves"]:
                continue
            current = self.rooms._target(entity_id)  # noqa: SLF001
            if current is not None and not w.same(current, frost) and not w.same(current, target):
                continue  # changed since the last check: leave it as it was set
            if not await self._async_set_one(entity_id, target):
                self.pending.setdefault(room_id, {})[entity_id] = (target, now)
        self._save()
        self._changed()

    async def _async_retry(self, now: float) -> None:
        changed = False
        for room_id, targets in list(self.pending.items()):
            room = self._find(room_id)
            frost = self.rooms.frost(room_id) if room else None
            for entity_id, (target, since) in list(targets.items()):
                current = self.rooms._target(entity_id)  # noqa: SLF001
                if room is None or entity_id not in room["valves"] or now - since > RESTORE_GIVE_UP:
                    done = True
                elif current is not None and not w.same(current, frost):
                    done = True  # set since (or never took frost protection)
                else:
                    done = await self._async_set_one(entity_id, target)
                if done:
                    del targets[entity_id]
                    changed = True
            if not targets:
                del self.pending[room_id]
        if changed:
            self._save()

    # -- valves -----------------------------------------------------------------------------------

    def _available(self, entity_id: str) -> bool:
        state = self.hass.states.get(entity_id)
        return state is not None and state.state not in (STATE_UNAVAILABLE, STATE_UNKNOWN)

    async def _async_set_one(self, entity_id: str, temperature: float) -> bool:
        if not self._available(entity_id):
            return False
        self._sent[entity_id] = dt_util.utcnow().timestamp()
        try:
            await self.hass.services.async_call(
                "climate", "set_temperature", {"entity_id": entity_id, ATTR_TEMPERATURE: temperature}, blocking=True
            )
        except HomeAssistantError:
            _LOGGER.warning("Couldn't set %s to %s °C", entity_id, temperature)
            return False
        return True

    # -- telling the rest ---------------------------------------------------------------------------

    def _find(self, room_id: str) -> dict[str, Any] | None:
        return next((r for r in self.rooms.rooms if r["id"] == room_id), None)

    def _name(self, entity_id: str) -> str:
        state = self.hass.states.get(entity_id)
        return state.name if state else entity_id

    @callback
    def _save(self) -> None:
        self._store.async_delay_save(
            lambda: {
                "holds": [h.as_store() for h in self.holds.values()],
                "pending": {r: {e: list(v) for e, v in t.items()} for r, t in self.pending.items()},
            },
            1,
        )

    @callback
    def _changed(self, rooms_only: bool = False) -> None:
        from .room_manager import SIGNAL_ROOMS  # noqa: PLC0415 - avoid an import cycle

        self._open = {
            room["id"]: (self.holds[room["id"]].source if room["id"] in self.holds else w.VALVE)
            for room in self.rooms.rooms
            if self.is_open(room["id"])
        }
        async_dispatcher_send(self.hass, SIGNAL_ROOMS)
        if rooms_only:
            return
        # Each receiver's rooms demand acts on it at once rather than at its next minute.
        for entry in self.hass.config_entries.async_loaded_entries(DOMAIN):
            if (demand := getattr(entry.runtime_data, "demand", None)) is not None:
                demand.poke()
        async_dispatcher_send(self.hass, SIGNAL_STATUS)

    def diagnostics(self) -> dict[str, Any]:
        rooms = {}
        for room in self.rooms.rooms:
            valves = {}
            for valve in room["valves"]:
                state, feature = self._valve_entities(valve)
                valves[valve] = {"state": state, "state_value": self._state(state), "feature": feature, "feature_value": self._state(feature)}
            rooms[room["id"]] = {
                "method": self.method(room["id"]),
                "windows": {e: self._state(e) for e in room.get("windows") or []},
                "valves": valves,
                "readings": self._readings.get(room["id"], [])[-5:],
            }
        return {
            "holds": [h.as_store() for h in self.holds.values()],
            "pending": {r: {e: list(v) for e, v in t.items()} for r, t in self.pending.items()},
            "rooms": rooms,
        }


def _iso(ts: float) -> str:
    return dt_util.as_local(dt_util.utc_from_timestamp(ts)).isoformat()

