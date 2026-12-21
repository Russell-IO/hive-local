"""Push each room's sensor reading into its Hive valves (issue #3).

A room with several sensors sends their average (#23), so the valves get one steady number.

House-wide, one per HA (hass.data[DATA_VALVE_SENSORS]), next to the RoomManager. Every
minute, and whenever a room sensor changes, each valve in a room with a sensor (and the
room's "Use room sensor on valves" on) gets the reading in its external room sensor number
entity, at the rate valve_sensor.decide allows for its radiator_covered mode. When the
sensor goes unavailable, or the room stops pushing, the valve is cleared once (-80 °C, "not
used") so it falls back to its own sensor. What was sent is kept in memory only: after a
restart it's simply sent again.

A Sonoff TRVZB (#133) is given the reading in its external_temperature_input and switched to
it (temperature_sensor_select remote_temperature, again if someone puts it back); letting go
sets the select back to local_temperature instead of writing -80.
"""

from __future__ import annotations

import asyncio
import logging
from datetime import datetime, timedelta
from typing import Any

from homeassistant.const import (
    EVENT_HOMEASSISTANT_STOP,
    STATE_OFF,
    STATE_ON,
    STATE_UNAVAILABLE,
    UnitOfTemperature,
)
from homeassistant.core import CALLBACK_TYPE, Event, HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.dispatcher import async_dispatcher_connect, async_dispatcher_send
from homeassistant.helpers.event import async_track_state_change_event, async_track_time_interval
from homeassistant.helpers.start import async_at_started
from homeassistant.util import dt as dt_util
from homeassistant.util.unit_conversion import TemperatureConverter

from ..const import DOMAIN, SIGNAL_ROOMS
from ..helpers import room_sensor_temperature
from ..rooms.room_manager import RoomManager
from ..rooms.rooms import HIVE, ROOM_SENSOR, room_sensors
from . import valve_sensor as vs

_LOGGER = logging.getLogger(__name__)

DATA_VALVE_SENSORS = f"{DOMAIN}_valve_sensors"
# Fired when what a valve uses changes (the rooms subscription re-sends).
SIGNAL_VALVE_SENSORS = f"{DOMAIN}_valve_sensors"
CHECK_INTERVAL = timedelta(minutes=1)


class ValveSensors:
    def __init__(self, hass: HomeAssistant, rooms: RoomManager) -> None:
        self.hass = hass
        self.rooms = rooms
        self._sent: dict[str, vs.Sent] = {}
        # When a TRVZB was last switched to the room sensor: put back no more often than its
        # least interval, so a valve that never takes it isn't written to every minute.
        self._switched: dict[str, datetime] = {}
        # TRVZBs being let go (switched back to their own sensor) and when last asked: asked
        # again until the select reads local_temperature, as a call that went through isn't
        # proof the valve took it.
        self._releasing: dict[str, datetime] = {}
        self._errors: dict[str, str] = {}
        self._lock = asyncio.Lock()
        self._unsubs: list[CALLBACK_TYPE] = []
        self._unsub_sensors: CALLBACK_TYPE | None = None

    @callback
    def start(self) -> None:
        self._unsubs.append(async_track_time_interval(self.hass, self._tick, CHECK_INTERVAL))
        self._unsubs.append(async_dispatcher_connect(self.hass, SIGNAL_ROOMS, self._rooms_changed))
        self._unsubs.append(async_at_started(self.hass, self._started))
        self._track_sensors()
        # House-wide, so nothing unloads it: stop when HA stops.
        self.hass.bus.async_listen_once(EVENT_HOMEASSISTANT_STOP, self._stop)

    @callback
    def _stop(self, _event: Event | None = None) -> None:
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
        sensors = sorted({s for room in self.rooms.rooms for s in room_sensors(room)})
        self._unsub_sensors = async_track_state_change_event(self.hass, sensors, self._tick)

    @callback
    def _rooms_changed(self) -> None:
        self._track_sensors()
        self._tick()

    async def _started(self, _hass: HomeAssistant) -> None:
        await self.async_check()

    @callback
    def _tick(self, *_args: Any) -> None:
        self.hass.async_create_background_task(self.async_check(), f"{DOMAIN} valve sensors")

    # --- what each valve should have ---------------------------------------------

    def entities(self, valve: str) -> tuple[str | None, str | None, str | None]:
        """The valve device's external room sensor number, radiator_covered switch (a Hive
        valve) and temperature_sensor_select (a Sonoff TRVZB)."""
        if not self.rooms.supports(valve, ROOM_SENSOR):
            return None, None, None
        registry = er.async_get(self.hass)
        entry = registry.async_get(valve)
        found: dict[str, str] = {}
        if entry and entry.device_id:
            for other in er.async_entries_for_device(registry, entry.device_id):
                if other.disabled_by is not None:
                    continue  # no state, can't be called: as good as missing
                role = vs.entity_role(other.domain, other.unique_id, other.translation_key, other.entity_id)
                if role is not None:
                    found.setdefault(role, other.entity_id)
        kind = self.rooms.valve_kind(valve)
        if kind == HIVE or (kind is None and vs.SELECT not in found):
            # A Hive valve (or one of no known kind without a TRVZB's select): its Danfoss number
            # only, never a TRVZB's input (which would take a -80 clear as 0 °C).
            return found.get(vs.EXTERNAL), found.get(vs.COVERED), None
        # A TRVZB, or a valve of no known kind with a TRVZB's select. Without its sensor select
        # it can't be switched to the room sensor; without its input it can't be given the
        # reading (but can still be let go).
        return (found.get(vs.INPUT) if vs.SELECT in found else None), None, found.get(vs.SELECT)

    def _room_of(self, valve: str) -> dict[str, Any] | None:
        return next((room for room in self.rooms.rooms if valve in room["valves"]), None)

    @staticmethod
    def _wanted(room: dict[str, Any] | None) -> bool:
        return bool(room and room_sensors(room) and room.get("sensor_on_valves", True))

    def _temperature(self, room: dict[str, Any] | None) -> float | None:
        """The room sensors' reading (their average), when this room pushes it and has one."""
        if not self._wanted(room):
            return None
        value = room_sensor_temperature(self.hass, room)  # type: ignore[arg-type]
        unit = self.hass.config.units.temperature_unit
        if value is not None and unit == UnitOfTemperature.FAHRENHEIT:  # the valve takes °C
            value = TemperatureConverter.convert(value, unit, UnitOfTemperature.CELSIUS)
        return value

    def _covered(self, switch: str | None) -> bool | None:
        state = self.hass.states.get(switch) if switch else None
        if state is None or state.state not in (STATE_ON, STATE_OFF):
            return None
        return state.state == STATE_ON

    def _mode(self, switch: str | None, select: str | None) -> bool | str | None:
        """What valve_sensor's rates go by: a TRVZB's REMOTE, else radiator_covered."""
        return vs.REMOTE if select else self._covered(switch)

    def _option(self, select: str | None) -> str | None:
        state = self.hass.states.get(select) if select else None
        return state.state if state else None

    # --- writing ---------------------------------------------------------------------

    async def async_check(self) -> None:
        async with self._lock:
            now = dt_util.utcnow()
            valves = {v for room in self.rooms.rooms for v in room["valves"]} | set(self._sent) | set(self._releasing)
            results = await asyncio.gather(*(self._async_valve(v, now) for v in sorted(valves)))
        if any(results):
            async_dispatcher_send(self.hass, SIGNAL_VALVE_SENSORS)

    async def _async_valve(self, valve: str, now: datetime) -> bool:
        """Write to one valve if it's due. True if what it uses changed."""
        number, switch, select = self.entities(valve)
        if select:
            return await self._async_trvzb(valve, number, select, now)
        if number is None:
            # Nothing to write to (or no longer a TRVZB with its select): forget it.
            for memory in (self._sent, self._releasing, self._switched):
                memory.pop(valve, None)
            return False
        state = self.hass.states.get(number)
        if state is None or state.state == STATE_UNAVAILABLE:
            return False  # gone for now: try again next time
        last = self._sent.get(valve)
        value = vs.decide(last, self._temperature(self._room_of(valve)), self._covered(switch), now)
        if value is None:
            return False
        native = vs.native(value, state.attributes.get("min"), state.attributes.get("max"))
        if not await self._async_call(valve, "number", "set_value", {"entity_id": number, "value": native}):
            return False
        if value == vs.NOT_USED:
            self._sent.pop(valve, None)
            _LOGGER.debug("%s: room sensor cleared, the valve uses its own", valve)
        else:
            self._sent[valve] = vs.Sent(value, now)
            _LOGGER.debug("%s: room temperature %.1f °C sent to %s", valve, value, number)
        return True

    async def _async_trvzb(self, valve: str, number: str | None, select: str, now: datetime) -> bool:
        """A Sonoff TRVZB (#133): the reading into its number and its select to remote_temperature
        while the room pushes it; otherwise back to local_temperature. True if anything changed."""
        option = self._option(select)
        least = vs.intervals(vs.REMOTE)[0]
        temperature = self._temperature(self._room_of(valve)) if number else None
        if temperature is None:
            return await self._async_let_go(valve, select, option, least, now)
        state = self.hass.states.get(number)  # type: ignore[arg-type]
        if state is None or state.state == STATE_UNAVAILABLE:
            return False  # gone for now: try again next time
        # Held to what the valve takes (0-99.9 °C) before comparing, so a reading outside it
        # isn't a change every time, and what's kept is what it got.
        low, high = state.attributes.get("min"), state.attributes.get("max")
        temperature = vs.celsius(vs.native(temperature, low, high), low, high)
        last = self._sent.get(valve)
        if option == vs.OFFLINE_OPTION and last is not None and now - last.at >= least:
            last = None  # it gave up on the last value: send one now, not at the next refresh
        changed = False
        value = vs.decide(last, temperature, vs.REMOTE, now)
        if value is not None:
            native = vs.native(value, low, high)
            if not await self._async_call(valve, "number", "set_value", {"entity_id": number, "value": native}):
                return False
            self._sent[valve] = vs.Sent(value, now)
            self._releasing.pop(valve, None)  # given the reading again: no longer being let go
            _LOGGER.debug("%s: room temperature %.1f °C sent to %s", valve, value, number)
            changed = True
        # Given the reading, it uses it: switched to it, and again (not more often than its least
        # interval) if it's back on its own sensor: someone changed it, it went
        # remote_source_offline, or Zigbee2MQTT hasn't read the select yet.
        switched = self._switched.get(valve)
        if (
            valve in self._sent
            and option not in (vs.REMOTE_OPTION, STATE_UNAVAILABLE)
            and (switched is None or now - switched >= least)
        ):
            self._switched[valve] = now
            changed |= await self._async_call(valve, "select", "select_option", {"entity_id": select, "option": vs.REMOTE_OPTION})
        return changed

    async def _async_let_go(self, valve: str, select: str, option: str | None, least: timedelta, now: datetime) -> bool:
        """Back to its own sensor, a TRVZB we put on the room's (it has no "not used" value):
        asked again, not more often than its least interval, until its select reads local."""
        if option == vs.LOCAL_OPTION:
            for memory in (self._sent, self._releasing, self._switched):
                memory.pop(valve, None)
            return False
        if valve not in self._sent and valve not in self._releasing:
            return False  # not ours to let go (memory only: after a restart it falls back by itself)
        asked = self._releasing.get(valve)
        if option == STATE_UNAVAILABLE or (asked is not None and now - asked < least):
            return False
        self._releasing[valve] = now  # asked (if it fails, asked again after the least interval)
        if not await self._async_call(valve, "select", "select_option", {"entity_id": select, "option": vs.LOCAL_OPTION}):
            return False
        self._sent.pop(valve, None)
        self._switched.pop(valve, None)
        _LOGGER.debug("%s: room sensor let go, the valve uses its own", valve)
        return True

    async def _async_call(self, valve: str, domain: str, service: str, data: dict[str, Any]) -> bool:
        """Call a service on a valve's entity; a failure is logged once per distinct error."""
        try:
            await self.hass.services.async_call(domain, service, data, blocking=True)
        except (HomeAssistantError, ValueError) as err:
            if self._errors.get(valve) != str(err):
                _LOGGER.warning("Couldn't call %s.%s on %s for %s's room sensor: %s", domain, service, data["entity_id"], valve, err)
            self._errors[valve] = str(err)
            return False
        self._errors.pop(valve, None)
        return True

    # --- status ------------------------------------------------------------------------

    @callback
    def valve_status(self, valve: str) -> dict[str, Any]:
        """For the panel: whether the valve uses its room's sensor, and what it was given."""
        number, switch, select = self.entities(valve)
        room = self._room_of(valve)
        last = self._sent.get(valve)
        state = self.hass.states.get(number) if number else None
        return {
            "external_sensor": vs.valve_status(
                wanted=self._wanted(room),
                supported=number is not None,
                last=last,
                covered=self._mode(switch, select),
                now=dt_util.utcnow(),
                option=self._option(select),
            ),
            "external_sensor_sent": last.value if last else None,
            "external_sensor_reported": vs.celsius(state.state, state.attributes.get("min"), state.attributes.get("max"))
            if state
            else None,
            "radiator_covered": self._covered(switch),
        }

    def diagnostics(self) -> dict[str, Any]:
        out = {}
        for valve in sorted({v for room in self.rooms.rooms for v in room["valves"]} | set(self._sent) | set(self._releasing)):
            number, switch, select = self.entities(valve)
            last = self._sent.get(valve)
            state = self.hass.states.get(number) if number else None
            out[valve] = {
                "number": number,
                "select": select,
                "select_state": self._option(select),
                "releasing": self._releasing[valve].isoformat() if valve in self._releasing else None,
                "number_state": state.state if state else None,
                "number_range": [state.attributes.get("min"), state.attributes.get("max")] if state else None,
                "switch": switch,
                "covered": self._covered(switch),
                "sent": last.value if last else None,
                "sent_at": last.at.isoformat() if last else None,
                "error": self._errors.get(valve),
                "status": self.valve_status(valve)["external_sensor"],
            }
        return out
