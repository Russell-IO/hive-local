"""Weekly schedules on the Hive radiator valves of a room (#5).

Each Hive valve (a Danfoss Ally) keeps its own weekly schedule. A room's schedule is
read from its valves and written to every one of them, like the receiver's: one
command per day, padded to 6 transitions, and the panel sends only the days that
changed. The valve follows it only in its "schedule" programming mode.

ZHA: endpoint 1's Thermostat cluster (transports/zha_valve.py). The schedule runs on the
valve's clock, so before writing we check it and set it when it's more than
trv.CLOCK_TOLERANCE out (what Zigbee2MQTT does for the Ally anyway); if it's still wrong
that valve isn't written.

Zigbee2MQTT: the Ally's `schedule_<day>` keys (zigbee-herdsman-converters
`danfossWeeklySchedule`, one setWeeklySchedule per key) on the valve's own topic, found
from its IEEE address in bridge/devices. Z2M keeps the valve's clock set itself.

A Sonoff TRVZB (#62) takes its days in its own form (trvzb.py: from midnight). On ZHA that's the
same ZCL commands (transports/zha_valve.ZHASonoffValve). On Zigbee2MQTT it's written with
`weekly_schedule_<day>`. It
can't be asked for its schedule, so a read takes what Zigbee2MQTT last set or heard from it,
from the valve's `weekly_schedule_<day>` text entities; without those it shows the last one
Hive Local sent (the schedule library). It follows it in its own "auto" mode, which the room's
Schedule turns on.

Unverified on real valves: the timings for a sleepy valve, and whether the Ally takes
6 transitions with repeats as the receiver does.
"""

from __future__ import annotations

import asyncio
import json
import logging
from typing import Any, Protocol

from homeassistant.components import mqtt
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import device_registry as dr, entity_registry as er

from ..const import (
    CONF_BASE_TOPIC,
    CONF_TRANSPORT,
    DEFAULT_BASE_TOPIC,
    DOMAIN,
    MAX_TRANSITIONS,
    TRANSPORT_Z2M,
    VALVE_READ_TIMEOUT,
)
from ..helpers import user_context
from ..rooms.room_manager import RoomManager
from ..rooms.rooms import SONOFF_TRVZB, valve_kind
from ..schedules.schedule import DAYS, validate
from .trv import (
    VALVE_MAX,
    VALVE_MIN,
    combine_reads,
    parse_z2m_state,
    valve_address,
    z2m_friendly_name,
    z2m_payloads,
)
from .trvzb import payloads as trvzb_payloads, read_week as trvzb_read_week

_LOGGER = logging.getLogger(__name__)

Schedule = dict[str, list[dict[str, Any]]]

# What the panel's schedule editor needs to know about a valve schedule.
LIMITS = {"max_transitions": MAX_TRANSITIONS, "heat_min": VALVE_MIN, "heat_max": VALVE_MAX}

Z2M_MODE = "programming_operation_mode"


class ValveLink(Protocol):
    transport: str

    async def async_read(self) -> Schedule: ...
    async def async_write(self, schedule: Schedule) -> int: ...
    async def async_clock(self, *, fix: bool) -> dict[str, Any]: ...
    async def async_schedule_mode(self) -> bool | None: ...
    async def async_set_schedule_mode(self, enabled: bool) -> None: ...


class Z2MValve:
    """A valve on Zigbee2MQTT, through its `schedule_<day>` keys."""

    transport = "z2m"

    def __init__(self, hass: HomeAssistant, topic: str) -> None:
        self.hass = hass
        self.topic = topic
        self._mode: bool | None = None

    async def _publish(self, verb: str, payload: dict[str, Any]) -> None:
        _LOGGER.debug("%s/%s: %s", self.topic, verb, payload)
        await mqtt.async_publish(self.hass, f"{self.topic}/{verb}", json.dumps(payload))

    async def async_read(self) -> Schedule:
        collected: Schedule = {}
        all_days = asyncio.Event()
        request_sent = False

        @callback
        def _on_state(message) -> None:
            # Z2M's state messages carry everything it has cached; ignore what came
            # before our request.
            if not request_sent:
                return
            try:
                payload = json.loads(message.payload)
            except (ValueError, TypeError):
                return
            if not isinstance(payload, dict):
                return
            if isinstance(mode := payload.get(Z2M_MODE), str):
                self._mode = mode.startswith("schedule")
            collected.update(parse_z2m_state(payload))
            if all(day in collected for day in DAYS):
                all_days.set()

        unsub = await mqtt.async_subscribe(self.hass, self.topic, _on_state, qos=0)
        try:
            request_sent = True
            # Each key is one getWeeklySchedule for that day.
            await self._publish("get", {f"schedule_{day}": "" for day in DAYS} | {Z2M_MODE: ""})
            try:
                await asyncio.wait_for(all_days.wait(), VALVE_READ_TIMEOUT)
            except TimeoutError:
                pass
        finally:
            unsub()
        return {d: collected[d] for d in DAYS if d in collected}

    async def async_write(self, schedule: Schedule) -> int:
        payloads = z2m_payloads(schedule)
        for payload in payloads:
            await self._publish("set", payload)
            await asyncio.sleep(0.5)
        return len(payloads)

    async def async_clock(self, *, fix: bool) -> dict[str, Any]:
        # Zigbee2MQTT sets the Ally's clock itself (on pairing, rejoining and daily).
        return {"offset": None, "ok": True, "set": False, "managed": "z2m"}

    async def async_schedule_mode(self) -> bool | None:
        return self._mode

    async def async_set_schedule_mode(self, enabled: bool) -> None:
        await self._publish("set", {Z2M_MODE: "schedule" if enabled else "setpoint"})


class TRVZBValve:
    """A Sonoff TRVZB on Zigbee2MQTT (#62): written with weekly_schedule_<day>, read from what
    Zigbee2MQTT keeps of it (the valve's text entities)."""

    transport = "z2m"

    def __init__(self, hass: HomeAssistant, ieee: str, entity_id: str, device_id: str, week: Schedule) -> None:
        self.hass = hass
        self.ieee = ieee
        self.entity_id = entity_id
        self.device_id = device_id
        self.week = week  # the room's last known week, for what a day carries on from
        self.pushed_only = True  # until Zigbee2MQTT's copy of its schedule is found

    async def async_read(self) -> Schedule:
        texts = {}
        for entry in er.async_entries_for_device(er.async_get(self.hass), self.device_id):
            # By unique id (Zigbee2MQTT's "<ieee>_weekly_schedule_<day>_zigbee2mqtt"), which a
            # rename doesn't change; the entity id as well, in case.
            day = next((d for d in DAYS if entry.domain == "text" and f"weekly_schedule_{d}" in (entry.unique_id or "")), None)
            day = day or next((d for d in DAYS if entry.domain == "text" and entry.entity_id.endswith(f"weekly_schedule_{d}")), None)
            if day and (state := self.hass.states.get(entry.entity_id)):
                texts[day] = state.state
        week = trvzb_read_week(texts, self.week)
        self.pushed_only = not week
        return week

    async def async_write(self, schedule: Schedule) -> int:
        try:
            payloads = trvzb_payloads(schedule, self.week | schedule)
        except ValueError as err:
            raise HomeAssistantError(str(err)) from err
        topic = await _async_z2m_topic(self.hass, self.ieee)  # only writing needs it
        for payload in payloads:
            _LOGGER.debug("%s/set: %s", topic, payload)
            await mqtt.async_publish(self.hass, f"{topic}/set", json.dumps(payload))
            await asyncio.sleep(0.5)
        return len(payloads)

    async def async_clock(self, *, fix: bool) -> dict[str, Any]:
        return {"offset": None, "ok": True, "set": False, "managed": "z2m"}

    async def async_schedule_mode(self) -> bool | None:
        state = self.hass.states.get(self.entity_id)
        return state.state == "auto" if state else None

    async def async_set_schedule_mode(self, enabled: bool) -> None:
        await self.hass.services.async_call(
            "climate", "set_hvac_mode", {"entity_id": self.entity_id, "hvac_mode": "auto" if enabled else "heat"},
            blocking=True, context=user_context(),
        )


async def _async_z2m_topic(hass: HomeAssistant, ieee: str) -> str:
    """<base>/<friendly name> for a valve, from Z2M's retained bridge/devices."""
    from ..config_flow import _async_fetch_z2m_devices  # noqa: PLC0415

    bases = [
        e.data.get(CONF_BASE_TOPIC, DEFAULT_BASE_TOPIC)
        for e in hass.config_entries.async_entries(DOMAIN)
        if e.data.get(CONF_TRANSPORT, TRANSPORT_Z2M) == TRANSPORT_Z2M
    ]
    for base in dict.fromkeys([*bases, DEFAULT_BASE_TOPIC]):
        if (name := z2m_friendly_name(await _async_fetch_z2m_devices(hass, base), ieee)) is not None:
            return f"{base}/{name}"
    raise HomeAssistantError("Couldn't find it in Zigbee2MQTT's device list")


async def async_link(hass: HomeAssistant, entity_id: str, week: Schedule | None = None) -> ValveLink:
    """How to reach the valve behind a room's climate entity. `week`: the room's last known
    schedule, which a Sonoff TRVZB needs to write a day (what it carries on from)."""
    entry = er.async_get(hass).async_get(entity_id)
    device = dr.async_get(hass).async_get(entry.device_id) if entry and entry.device_id else None
    address = valve_address(device.identifiers) if device else None
    if address is None:
        raise HomeAssistantError("It isn't a ZHA or Zigbee2MQTT device")
    kind, ieee = address
    if kind == "zha":
        from ..transports.zha_valve import ZHASonoffValve, ZHAValve  # noqa: PLC0415  (only with ZHA)

        if valve_kind(device.model, device.model_id) == SONOFF_TRVZB:
            return ZHASonoffValve(hass, device.id, entity_id, week or {})
        return ZHAValve(hass, device.id, entity_id)
    if valve_kind(device.model, device.model_id) == SONOFF_TRVZB:
        return TRVZBValve(hass, ieee, entity_id, device.id, week or {})
    return Z2MValve(hass, await _async_z2m_topic(hass, ieee))


def _name(hass: HomeAssistant, entity_id: str) -> str:
    state = hass.states.get(entity_id)
    return state.name if state else entity_id


async def _read_one(hass: HomeAssistant, entity_id: str, week: Schedule) -> tuple[dict[str, Any], Schedule]:
    out: dict[str, Any] = {"entity_id": entity_id, "name": _name(hass, entity_id), "transport": None}
    try:
        link = await async_link(hass, entity_id, week)
        out["transport"] = link.transport
        schedule = await link.async_read()
        out["pushed_only"] = getattr(link, "pushed_only", False)
    except HomeAssistantError as err:
        return out | {"days": 0, "complete": False, "error": str(err)}, {}
    out |= {"days": len(schedule), "complete": len(schedule) == len(DAYS), "error": None}
    try:
        out["clock"] = await link.async_clock(fix=False)
    except HomeAssistantError as err:
        out["clock"] = {"offset": None, "ok": False, "set": False, "error": str(err)}
    out["schedule_mode"] = await link.async_schedule_mode()
    return out, schedule


async def async_read_room(hass: HomeAssistant, rooms: RoomManager, room_id: str) -> dict[str, Any]:
    """Read every valve in the room. The schedule is the first valve's (see combine_reads)."""
    room = rooms._room(room_id)  # noqa: SLF001
    week = _last_week(hass, room_id)
    results = await asyncio.gather(*(_read_one(hass, v, week) for v in room["valves"]))
    valves = [info for info, _ in results]
    schedule, differs = combine_reads([s for _, s in results if s])
    return {
        "schedule": schedule,
        "complete": len(schedule) == len(DAYS),
        "differs": differs,
        "valves": valves,
        # "Off" on the valves is frost protection (they can't switch off), as on the heating.
        # A Sonoff TRVZB's day starts with a change at midnight, so one of its 6 is taken.
        "limits": LIMITS
        | {"frost": rooms.frost(room_id)}
        | ({"max_transitions": MAX_TRANSITIONS - 1} if _has_trvzb(rooms, room_id) else {}),
    }


def _last_week(hass: HomeAssistant, room_id: str) -> Schedule:
    """The room's newest schedule in the library, for what a Sonoff TRVZB's day carries on from."""
    library = hass.data.get(f"{DOMAIN}_schedule_library")  # schedule_library_store.DATA_SCHEDULE_LIBRARY
    versions = library.get(f"room/{room_id}")["versions"] if library else []
    return versions[0]["schedule"] if versions else {}


def _has_trvzb(rooms: RoomManager, room_id: str) -> bool:
    return any(rooms.valve_kind(v) == SONOFF_TRVZB for v in rooms._room(room_id)["valves"])  # noqa: SLF001


async def _write_one(hass: HomeAssistant, entity_id: str, schedule: Schedule, week: Schedule) -> dict[str, Any]:
    out: dict[str, Any] = {"entity_id": entity_id, "name": _name(hass, entity_id), "commands": 0, "error": None}
    try:
        link = await async_link(hass, entity_id, week)
        out["transport"] = link.transport
        try:
            # Before writing: a valve on the wrong time runs the schedule at the wrong times.
            out["clock"] = await link.async_clock(fix=True)
        except HomeAssistantError as err:
            raise HomeAssistantError(f"Not written, its clock may be wrong: {err}") from err
        out["commands"] = await link.async_write(schedule)
    except HomeAssistantError as err:
        out["error"] = str(err)
    return out


async def async_write_room(
    hass: HomeAssistant, rooms: RoomManager, room_id: str, schedule: Schedule
) -> dict[str, Any]:
    """Write the given days to every valve in the room (one command per day each)."""
    room = rooms._room(room_id)  # noqa: SLF001
    clean = validate(schedule, max_transitions=MAX_TRANSITIONS, min_setpoint=VALVE_MIN, max_setpoint=VALVE_MAX)
    week = _last_week(hass, room_id)
    if _has_trvzb(rooms, room_id):
        # A Sonoff TRVZB's day starts with a change at midnight: refuse a day that won't fit
        # before anything is sent, rather than leave the valves disagreeing.
        try:
            trvzb_payloads(clean, week | clean)
        except ValueError as err:
            raise HomeAssistantError(str(err)) from err
    valves = await asyncio.gather(*(_write_one(hass, v, clean, week) for v in room["valves"]))
    failed = [v["entity_id"] for v in valves if v["error"]]
    if valves and len(failed) == len(valves):
        raise HomeAssistantError(
            "No valve took the schedule: " + "; ".join(f"{v['name']}: {v['error']}" for v in valves)
        )
    return {
        "schedule": clean,
        "commands": sum(v["commands"] for v in valves),
        "valves": valves,
        "failed": failed,
    }


def check_join(hass: HomeAssistant, room_id: str) -> None:
    """Refuse (before a Sonoff TRVZB joins) a room whose schedule has a day it can't take: its
    day starts with a change at midnight, so 6 changes after it won't fit."""
    week = _last_week(hass, room_id)
    try:
        trvzb_payloads(week, week)
    except ValueError as err:
        raise HomeAssistantError(f"{err}: take a change out of the room's schedule first") from err


async def async_join(hass: HomeAssistant, rooms: RoomManager, room_id: str, valves: list[str]) -> dict[str, str]:
    """Valves that just joined the room take its schedule (the newest in the library) and the
    room's mode: on Schedule they follow it, otherwise they hold a setpoint (one may come on its
    own auto). Returns the valves that didn't, with why. For a Sonoff TRVZB (#62)."""
    week = _last_week(hass, room_id)
    on_schedule = rooms.mode(room_id) == "schedule"
    failed: dict[str, str] = {}
    for entity_id in valves:
        try:
            link = await async_link(hass, entity_id, week)
            if week:
                await link.async_write(week)
            await link.async_set_schedule_mode(on_schedule)
        except HomeAssistantError as err:
            failed[entity_id] = str(err)
    return failed


async def async_set_room_schedule_mode(
    hass: HomeAssistant, rooms: RoomManager, room_id: str, enabled: bool
) -> dict[str, Any]:
    """Make every valve in the room follow its schedule (or go back to a fixed setpoint)."""
    failed = []
    for entity_id in rooms._room(room_id)["valves"]:  # noqa: SLF001
        try:
            await (await async_link(hass, entity_id)).async_set_schedule_mode(enabled)
        except HomeAssistantError as err:
            _LOGGER.debug("Schedule mode on %s: %s", entity_id, err)
            failed.append(entity_id)
    return {"failed": failed}
