"""House-wide rooms: radiator valves, temperature sensors (averaged), and the
receiver whose zone heats each room.

Valves are used through their Home Assistant climate entities, so they work on ZHA
and Zigbee2MQTT alike. Only the valves rooms.valve_kind knows are offered: Hive valves,
and Sonoff TRVZBs (#62), which can't do what rooms.valve_capabilities
leaves out (their own clock; the room sensor on ZHA, #133). One RoomManager per HA,
in hass.data[DATA_ROOMS], stored in .storage/hive_local.rooms.
"""

from __future__ import annotations

import asyncio
import logging
from typing import Any

from homeassistant.components.climate import ATTR_CURRENT_TEMPERATURE, ATTR_HVAC_ACTION
from homeassistant.const import ATTR_TEMPERATURE, STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import device_registry as dr, entity_registry as er
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.storage import Store

from ..const import DOMAIN, SIGNAL_ROOMS
from ..helpers import area_name, poke_demand, room_sensor_temperature, sensor_reading, user_context
from ..valves import valve_sensor
from ..valves.trv import valve_address
from .rooms import (
    SONOFF_TRVZB,
    RoomError,
    clean_room,
    new_room_id,
    room_capabilities,
    room_sensors,
    suggest_rooms,
    summarise,
    valve_capabilities,
    valve_kind,
)
from .window import WINDOW_CLASSES

STORAGE_VERSION = 1
DATA_ROOMS = f"{DOMAIN}_rooms"
_LOGGER = logging.getLogger(__name__)

# A room's mode, as its climate entity shows it (auto / heat / off).
ROOM_SCHEDULE = "schedule"
ROOM_MANUAL = "manual"
ROOM_OFF = "off"
ROOM_MODES = (ROOM_SCHEDULE, ROOM_MANUAL, ROOM_OFF)
# A Hive valve can't switch off: "off" holds the room at frost protection, the same number the
# heating shows in its schedule's off periods (Settings → Frost protection, default 12 °C).
ROOM_OFF_TEMPERATURE = 12.0


class RoomManager:
    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self._store: Store[dict[str, Any]] = Store(hass, STORAGE_VERSION, f"{DOMAIN}.rooms")
        self.rooms: list[dict[str, Any]] = []
        # valve_sensor_controller.ValveSensors, set in async_setup: each valve's use of the room sensor.
        self.valve_sensors: Any = None
        # window_controller.Windows, set in async_setup: open windows (#9).
        self.windows: Any = None
        # Away per receiver: what was asked last, and one pass over its rooms at a time (#109).
        self._away_wanted: dict[str, bool] = {}
        self._away_locks: dict[str, asyncio.Lock] = {}

    async def async_load(self) -> None:
        data = await self._store.async_load()
        if data is None:
            await self._async_import_per_receiver()
            return
        self.rooms = data.get("rooms", [])
        if self._sensors_to_list():
            await self._store.async_save({"rooms": self.rooms})

    def _sensors_to_list(self) -> bool:
        """Rooms saved before #23 have one `sensor`; give them `sensors`. True if any changed."""
        changed = False
        for room in self.rooms:
            if "sensors" not in room:
                room["sensors"] = room_sensors(room)
                changed = True
            if "sensor" in room:
                del room["sensor"]
                changed = True
        return changed

    async def _async_import_per_receiver(self) -> None:
        """0.3.0 kept rooms per receiver; bring them into the house-wide list."""
        for entry in self.hass.config_entries.async_entries(DOMAIN):
            old: Store[dict[str, Any]] = Store(self.hass, STORAGE_VERSION, f"{DOMAIN}.rooms.{entry.entry_id}")
            if data := await old.async_load():
                self.rooms += [room | {"receiver": entry.entry_id} for room in data.get("rooms", [])]
            await old.async_remove()
        self._sensors_to_list()
        if self.rooms:
            await self._store.async_save({"rooms": self.rooms})

    async def _async_save(self) -> None:
        await self._store.async_save({"rooms": self.rooms})
        async_dispatcher_send(self.hass, SIGNAL_ROOMS)

    @callback
    def receivers(self) -> list[dict[str, str]]:
        """Hive Local receivers (each one a heating zone), in setup order."""
        return [
            {"entry_id": e.entry_id, "name": e.title}
            for e in self.hass.config_entries.async_entries(DOMAIN)
        ]

    def _room(self, room_id: str) -> dict[str, Any]:
        for room in self.rooms:
            if room["id"] == room_id:
                return room
        raise RoomError("That room no longer exists")

    # --- what can go in a room --------------------------------------------------

    def valve_kind(self, entity_id: str) -> str | None:
        """rooms.HIVE or rooms.SONOFF_TRVZB for a valve rooms can use, else None."""
        entry = er.async_get(self.hass).async_get(entity_id)
        device = dr.async_get(self.hass).async_get(entry.device_id) if entry and entry.device_id else None
        if device is None:
            return None
        kind = valve_kind(device.model, device.model_id)
        if kind == SONOFF_TRVZB and valve_address(device.identifiers) is None:
            return None  # only on ZHA or Zigbee2MQTT, where its schedule can reach it
        return kind

    def valve_capabilities(self, entity_id: str) -> set[str] | None:
        """What a valve can do (SCHEDULE, ROOM_SENSOR, CLOCK), by its kind and transport; None
        for a valve of no known kind."""
        if (kind := self.valve_kind(entity_id)) is None:
            return None
        entry = er.async_get(self.hass).async_get(entity_id)
        device = dr.async_get(self.hass).async_get(entry.device_id) if entry and entry.device_id else None
        address = valve_address(device.identifiers) if device else None
        return valve_capabilities(kind, address[0] if address else None)

    def supports(self, entity_id: str, capability: str) -> bool:
        """Whether a valve can do one of rooms' capabilities (SCHEDULE, ROOM_SENSOR, CLOCK).

        A valve of no known kind (renamed or removed in HA) isn't ruled out: it's tried as before.
        """
        capabilities = self.valve_capabilities(entity_id)
        return capabilities is None or capability in capabilities

    async def async_set_valve(self, entity_id: str, temperature: float) -> None:
        """Set one valve to temperature (room target, boost, pre-heat, open-window hold). Raises
        HomeAssistantError.

        A Sonoff TRVZB has its own off and auto (its schedule, #62) as well as heat. Off the
        room's Schedule a setpoint means heat, or it could stay off or follow its schedule
        instead; on Schedule it's left on auto, holding the setpoint until its next change. On
        ZHA its auto shows as heat_cool, where a plain temperature does nothing, so the setpoint
        is written to the valve itself (occupied_heating_setpoint).
        """
        on_schedule = any(entity_id in r["valves"] and r.get("mode") == ROOM_SCHEDULE for r in self.rooms)
        trvzb = self.valve_kind(entity_id) == SONOFF_TRVZB
        if trvzb and self._transport(entity_id) == "zha":
            from ..valves import valve_schedule  # noqa: PLC0415 - avoid an import cycle

            link = await valve_schedule.async_link(self.hass, entity_id)
            await link.async_set_setpoint(temperature, heat=not on_schedule)
            return
        data: dict[str, Any] = {"entity_id": entity_id, ATTR_TEMPERATURE: temperature}
        if trvzb and not on_schedule:
            data["hvac_mode"] = "heat"
        await self.hass.services.async_call("climate", "set_temperature", data, blocking=True, context=user_context())

    def _transport(self, entity_id: str) -> str | None:
        """"zha" or "z2m" for a valve's device, or None."""
        entry = er.async_get(self.hass).async_get(entity_id)
        device = dr.async_get(self.hass).async_get(entry.device_id) if entry and entry.device_id else None
        address = valve_address(device.identifiers) if device else None
        return address[0] if address else None

    def capabilities(self, room_id: str) -> set[str]:
        """What every valve in the room can do."""
        return room_capabilities([self.valve_capabilities(v) for v in self._room(room_id)["valves"]])

    @callback
    def candidates(self) -> dict[str, list[dict[str, Any]]]:
        """Radiator valves' climate entities, temperature sensors, window sensors and receivers."""
        valves, sensors, windows = [], [], []
        for state in self.hass.states.async_all("climate"):
            if (kind := self.valve_kind(state.entity_id)) is None:
                continue
            valves.append({"entity_id": state.entity_id, "name": state.name, "area": area_name(self.hass, state.entity_id),
                           "kind": kind, "capabilities": sorted(self.valve_capabilities(state.entity_id) or ())})
        for state in self.hass.states.async_all("sensor"):
            if state.attributes.get("device_class") == "temperature":
                # Its reading now, shown beside it in the room editor's list (#23).
                sensors.append({"entity_id": state.entity_id, "name": state.name, "area": area_name(self.hass, state.entity_id),
                                "temperature": sensor_reading(self.hass, state.entity_id)})
        for state in self.hass.states.async_all("binary_sensor"):
            if (device_class := state.attributes.get("device_class")) in WINDOW_CLASSES:
                # The class picks the panel's icon; the state shows whether it's open now.
                windows.append({"entity_id": state.entity_id, "name": state.name, "area": area_name(self.hass, state.entity_id),
                                "device_class": device_class, "state": state.state})
        key = lambda c: ((c["area"] or "~").lower(), c["name"].lower())  # noqa: E731
        return {
            "valves": sorted(valves, key=key),
            "sensors": sorted(sensors, key=key),
            "windows": sorted(windows, key=key),
            "receivers": self.receivers(),
        }

    def _device_id(self, entity_id: str) -> str | None:
        entry = er.async_get(self.hass).async_get(entity_id)
        return entry.device_id if entry else None

    @callback
    def suggestions(self) -> list[dict[str, Any]]:
        """A room per area with Hive valves that aren't in a room yet (first-time setup)."""
        found = self.candidates()
        valve_devices = {self._device_id(v["entity_id"]) for v in found["valves"]} - {None}
        # A valve's own temperature sensor isn't a room sensor.
        sensors = [s for s in found["sensors"] if self._device_id(s["entity_id"]) not in valve_devices]
        taken = {v for room in self.rooms for v in room["valves"]}
        return suggest_rooms(found["valves"], sensors, taken)

    def _identify_button(self, entity_id: str) -> str | None:
        """The Identify button on the valve's device (ZHA, or Z2M if it exposes one), if any."""
        registry = er.async_get(self.hass)
        entry = registry.async_get(entity_id)
        if not entry or not entry.device_id:
            return None
        for other in er.async_entries_for_device(registry, entry.device_id):
            if other.domain == "button" and (other.device_class or other.original_device_class) == "identify":
                return other.entity_id
        return None

    async def async_identify(self, entity_id: str) -> None:
        """Make a valve flash its light, to tell which one it is."""
        if self.valve_kind(entity_id) is None:
            raise RoomError("Not a radiator valve Hive Local can use")
        button = self._identify_button(entity_id)
        if button is None:
            raise RoomError("This valve can't flash its light (no Identify button in Home Assistant)")
        try:
            await self.hass.services.async_call(
                "button", "press", {"entity_id": button}, blocking=True, context=user_context()
            )
        except HomeAssistantError as err:
            raise RoomError(f"The valve didn't respond: {err}") from err

    # --- live state ----------------------------------------------------------------

    def _battery_entity(self, entity_id: str) -> str | None:
        """The battery sensor on the same device as this valve, if any."""
        registry = er.async_get(self.hass)
        entry = registry.async_get(entity_id)
        if not entry or not entry.device_id:
            return None
        for other in er.async_entries_for_device(registry, entry.device_id):
            if other.domain == "sensor" and (other.device_class or other.original_device_class) == "battery":
                return other.entity_id
        return None

    def _valve(self, entity_id: str) -> dict[str, Any]:
        state = self.hass.states.get(entity_id)
        available = state is not None and state.state not in (STATE_UNAVAILABLE, STATE_UNKNOWN)
        battery_id = self._battery_entity(entity_id)
        battery = self.hass.states.get(battery_id) if battery_id else None
        return {
            "entity_id": entity_id,
            "name": state.name if state else entity_id,
            "available": available,
            "current_temperature": state.attributes.get(ATTR_CURRENT_TEMPERATURE) if state else None,
            "target": state.attributes.get(ATTR_TEMPERATURE) if state else None,
            "hvac_action": state.attributes.get(ATTR_HVAC_ACTION) if state else None,
            "battery": battery.state if battery else None,
            "battery_entity": battery_id,
            "identify": self._identify_button(entity_id) is not None,
            "kind": self.valve_kind(entity_id),
        } | (self.valve_sensors.valve_status(entity_id) if self.valve_sensors else {})

    @callback
    def status(self) -> dict[str, Any]:
        """Everything the Rooms tab shows: the receivers and every room's live state."""
        names = {r["entry_id"]: r["name"] for r in self.receivers()}
        boosts = self.hass.data.get(f"{DOMAIN}_room_boosts")  # room_boost_controller.DATA_ROOM_BOOSTS
        preheat = self.hass.data.get(f"{DOMAIN}_room_preheat")  # room_preheat_controller.DATA_ROOM_PREHEAT
        library = self.hass.data.get(f"{DOMAIN}_schedule_library")  # schedule_library_store.DATA_SCHEDULE_LIBRARY
        out = []
        for room in self.rooms:
            valves = [self._valve(v) for v in room["valves"]]
            capabilities = room_capabilities([self.valve_capabilities(v) for v in room["valves"]])
            sensors = []
            for entity_id in room_sensors(room):
                state = self.hass.states.get(entity_id)
                sensors.append({"entity_id": entity_id, "name": state.name if state else entity_id,
                                "temperature": sensor_reading(self.hass, entity_id)})
            out.append(
                room
                | {
                    # Each of the room's sensors and its reading now (None: not reporting), #23.
                    "sensor_states": sensors,
                    "receiver_name": names.get(room.get("receiver")),
                    "valve_states": valves,
                    "sensor_on_valves": room.get("sensor_on_valves", True),
                    "external_sensor": valve_sensor.room_status(
                        [v["external_sensor"] for v in valves if "external_sensor" in v]
                    ),
                    "boost": boosts.as_dict(room["id"]) if boosts else None,
                    "preheat": preheat.as_dict(room["id"]) if preheat else None,
                    "frost": self.frost(room["id"]),
                    "away": "away_restore" in room,
                    # A schedule has been read from or written to its valves, so "back to
                    # schedule" has something known to go back to (a new valve's is the factory's).
                    "has_schedule": room.get("mode") == ROOM_SCHEDULE
                    or bool(library and library.get(f"room/{room['id']}")["versions"]),
                    # What every valve can do: the panel hides the room sensor on the valves
                    # when none can take it (a Sonoff TRVZB, #62).
                    "capabilities": sorted(capabilities),
                    "windows": room.get("windows") or [],
                    "window_detection": room.get("window_detection", True),
                    "window": self.windows.as_dict(room["id"]) if self.windows else None,
                    "window_method": self.windows.method(room["id"]) if self.windows else None,
                    # While a window's open the valves sit at frost protection: what they go back to.
                    "window_target": self.windows.saved_target(room["id"]) if self.windows else None,
                }
                | summarise(valves, room_sensor_temperature(self.hass, room))
            )
        return {"receivers": self.receivers(), "rooms": out}

    @callback
    def valves(self) -> list[dict[str, Any]]:
        """Every radiator valve rooms can use, for the Devices tab: live state, area and room."""
        in_room = {v: room["name"] for room in self.rooms for v in room["valves"]}
        return [
            self._valve(c["entity_id"]) | {"area": c["area"], "room": in_room.get(c["entity_id"])}
            for c in self.candidates()["valves"]
        ]

    @callback
    def tracked_entities(self) -> set[str]:
        """Entities whose changes affect the rooms' status (valves, sensors, batteries)."""
        entities: set[str] = set()
        for room in self.rooms:
            entities.update(room["valves"])
            entities.update(room_sensors(room))
            entities.update(b for v in room["valves"] if (b := self._battery_entity(v)))
            if self.valve_sensors:  # a TRVZB's sensor select says whether it uses the room sensor (#133)
                entities.update(select for v in room["valves"] if (select := self.valve_sensors.entities(v)[2]))
        if self.windows:
            entities |= self.windows.tracked_entities()
        return entities

    # --- changes -------------------------------------------------------------------

    async def async_save_room(self, raw: dict[str, Any], room_id: str | None = None) -> dict[str, Any]:
        found = self.candidates()
        if raw.get("sensor_on_valves") is None and room_id is not None:
            # Not given (an older panel): keep the room's setting.
            raw = raw | {"sensor_on_valves": self._room(room_id).get("sensor_on_valves", True)}
        known_windows = {w["entity_id"] for w in found["windows"]}
        known_sensors = {s["entity_id"] for s in found["sensors"]}
        if room_id is not None:
            # Not given (an older panel): keep the room's window settings.
            existing = self._room(room_id)
            if raw.get("windows") is None:
                raw = raw | {"windows": existing.get("windows") or []}
            if raw.get("window_detection") is None:
                raw = raw | {"window_detection": existing.get("window_detection", True)}
            # A window sensor that's gone for now (unavailable, removed) mustn't stop a save.
            known_windows |= set(existing.get("windows") or [])
            # Nor a room sensor that's unavailable for now (it loses its device class meanwhile).
            known_sensors |= set(room_sensors(existing))
        room = clean_room(
            raw,
            known_valves={v["entity_id"] for v in found["valves"]},
            known_sensors=known_sensors,
            receivers=[r["entry_id"] for r in self.receivers()],
            known_windows=known_windows,
        )
        for valve in room["valves"]:
            # One valve can't follow two rooms' modes and schedules (#62).
            other = next((r for r in self.rooms if r["id"] != room_id and valve in r["valves"]), None)
            if other and self.valve_kind(valve) == SONOFF_TRVZB:
                state = self.hass.states.get(valve)
                raise RoomError(f"{state.name if state else valve} is already in {other['name']}: a Sonoff TRVZB can be in one room only")
        if room_id is None:
            room = {"id": new_room_id({r["id"] for r in self.rooms})} | room
            self.rooms.append(room)
            before = None
            joined = room["valves"]
        else:
            existing = self._room(room_id)
            before = existing | {"valves": list(existing["valves"])}
            joined = [v for v in room["valves"] if v not in before["valves"]]
            if any(self.valve_kind(v) == SONOFF_TRVZB for v in joined):
                from ..valves import valve_schedule  # noqa: PLC0415 - avoid an import cycle

                try:
                    valve_schedule.check_join(self.hass, room_id)
                except HomeAssistantError as err:
                    raise RoomError(str(err)) from err
            existing.update(room)
            room = existing
        await self._async_save()
        # A Sonoff TRVZB joining a room gets the room's schedule (#62). If one couldn't be sent it,
        # the edit is undone, so the room doesn't claim a schedule it isn't running; saving retries.
        if trvzbs := [v for v in joined if self.valve_kind(v) == SONOFF_TRVZB]:
            from ..valves import valve_schedule  # noqa: PLC0415 - avoid an import cycle

            if not (failed := await valve_schedule.async_join(self.hass, self, room["id"], trvzbs)):
                if room.get("mode") == ROOM_OFF:
                    # Off (or Away): it holds frost protection like the room's other valves, and
                    # its own target comes back when the room is turned on.
                    room.setdefault("off_targets", {}).update({v: self._target(v) for v in trvzbs})
                    await self._async_set_valves(trvzbs, self.frost(room["id"]))
                    await self._async_save()
            elif failed:
                if before is None:
                    self.rooms.remove(room)
                else:
                    room.clear()
                    room.update(before)
                await self._async_save()
                reasons = "; ".join(f"{s.name if (s := self.hass.states.get(v)) else v}: {why}" for v, why in failed.items())
                raise RoomError(f"Not saved, as a valve couldn't be sent the room's schedule ({reasons}). Try again in a moment")
        return room

    # --- the room's mode (its climate entity: auto / heat / off) ---------------------

    def frost(self, room_id: str) -> float:
        """The frost protection temperature of the receiver that heats the room: what "off" means
        for its valves, which can't switch off."""
        room = self._room(room_id)
        entries = self.hass.config_entries.async_loaded_entries(DOMAIN)
        entry = next((e for e in entries if e.entry_id == room.get("receiver")), entries[0] if entries else None)
        if entry is None:
            return ROOM_OFF_TEMPERATURE
        return float(entry.runtime_data.boost_defaults("heat").frost)

    def mode(self, room_id: str) -> str:
        """"schedule" (the valves follow their own schedule), "manual" (they hold the target) or "off"."""
        return self._room(room_id).get("mode", ROOM_MANUAL)

    async def async_set_mode(self, room_id: str, mode: str, *, away: bool = False) -> list[str]:
        """Change the room's mode. Returns the valves that didn't take it.

        Off: a Hive valve can't switch off, so each goes to its lowest (5 °C) and its target
        is kept to go back to. Schedule turns on the valves' own weekly schedule (#5).
        """
        from ..valves import valve_schedule  # noqa: PLC0415 - avoid an import cycle

        if mode not in ROOM_MODES:
            raise RoomError(f"Unknown mode: {mode}")
        room = self._room(room_id)
        if not away and room.pop("away_restore", None) is not None:
            # Changed by hand while away: it stays as set when you come back.
            await self._async_save()
        before = room.get("mode", ROOM_MANUAL)
        if mode == before:
            return []
        failed: set[str] = set()
        preheat = self.hass.data.get(f"{DOMAIN}_room_preheat")  # room_preheat_controller.DATA_ROOM_PREHEAT
        if preheat is not None and (target := preheat.hand_over(room_id, skip=False)) is not None:
            # Leaving the schedule mid pre-heat: the valves back to what the schedule holds now
            # first, so Manual holds (and Off later puts back) that, not the pre-heat's temperature.
            failed |= set(await self._async_set_valves(room["valves"], target))
        if before == ROOM_SCHEDULE:
            failed |= set((await valve_schedule.async_set_room_schedule_mode(self.hass, self, room_id, False))["failed"])
        if mode == ROOM_OFF:
            # A window open: Off holds frost protection anyway; keep the targets from before it.
            held = self.windows.release(room_id) if self.windows else None
            room["off_targets"] = {v: (held or {}).get(v, self._target(v)) for v in room["valves"]}
            failed |= set(await self.async_set_target(room_id, self.frost(room_id)))
        elif before == ROOM_OFF:
            for entity_id, target in (room.pop("off_targets", None) or {}).items():
                if target is not None and entity_id in room["valves"]:
                    failed |= set(await self._async_set_valves([entity_id], target))
        if mode == ROOM_SCHEDULE:
            failed |= set((await valve_schedule.async_set_room_schedule_mode(self.hass, self, room_id, True))["failed"])
        room["mode"] = mode
        await self._async_save()
        poke_demand(self.hass)
        return sorted(failed)

    async def async_away(self, entry_id: str, away: bool) -> None:
        """Away (the holiday or the Away toggle) on a receiver: its rooms go Off (frost
        protection) and remember their mode; coming back puts each one back.

        The valves are slow (a sleepy one can take minutes), so Away turned off while it's still
        turning rooms Off must not race it (#109): one pass per receiver at a time, and a pass
        stops between rooms once the other way has been asked for, leaving the rest to that one.
        """
        self._away_wanted[entry_id] = away
        async with self._away_locks.setdefault(entry_id, asyncio.Lock()):
            if self._away_wanted.get(entry_id) == away:
                await self._async_away(entry_id, away)

    async def _async_away(self, entry_id: str, away: bool) -> None:
        entries = self.hass.config_entries.async_loaded_entries(DOMAIN)
        first = entries[0].entry_id if entries else None
        for room in list(self.rooms):
            if self._away_wanted.get(entry_id) != away:
                break
            if (room.get("receiver") or first) != entry_id:
                continue
            try:
                if away and "away_restore" not in room:
                    room["away_restore"] = room.get("mode", ROOM_MANUAL)
                    await self.async_set_mode(room["id"], ROOM_OFF, away=True)
                elif not away and "away_restore" in room:
                    mode = room.pop("away_restore")
                    await self.async_set_mode(room["id"], mode, away=True)
            except Exception:  # noqa: BLE001 - one room mustn't stop the others
                _LOGGER.warning("Away: couldn't change %s", room.get("name"), exc_info=True)
        await self._async_save()

    def _target(self, entity_id: str) -> float | None:
        state = self.hass.states.get(entity_id)
        value = state.attributes.get(ATTR_TEMPERATURE) if state else None
        return float(value) if isinstance(value, (int, float)) and not isinstance(value, bool) else None

    async def async_delete_room(self, room_id: str) -> None:
        self.rooms.remove(self._room(room_id))
        if self.windows:
            self.windows.room_deleted(room_id)
        await self._async_save()

    async def async_set_target(self, room_id: str, temperature: float) -> list[str]:
        """Set every valve in the room to temperature. Returns the valves that refused.

        While a window's open the valves stay at frost protection, and this is what they go back to.
        """
        if self.windows and self.windows.holding(room_id) and self.mode(room_id) != ROOM_OFF:
            self.windows.set_saved(room_id, temperature)
            poke_demand(self.hass)
            return []
        failed = await self._async_set_valves(self._room(room_id)["valves"], temperature)
        poke_demand(self.hass)
        return failed

    async def _async_set_valves(self, valves: list[str], temperature: float) -> list[str]:
        failed = []
        for entity_id in valves:
            try:
                await self.async_set_valve(entity_id, temperature)
            except HomeAssistantError:
                failed.append(entity_id)
        return failed
