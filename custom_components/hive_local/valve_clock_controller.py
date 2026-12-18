"""Keep Hive valves' clocks set on ZHA.

House-wide, one per HA (hass.data[DATA_VALVE_CLOCKS]), next to the RoomManager. The
valve (a Danfoss Ally) only knows the time if the gateway sets it, and loses it on a
battery change, an OTA update or a reset. Zigbee2MQTT sets it itself (on pairing,
rejoining and daily); ZHA doesn't, so a ZHA valve that has never had a room schedule
saved can sit years out (Elliot's Nursery valve read January 2017, the Ally's boot
default, 2026-12-12). Saving a schedule still checks first (valve_schedule.py); this
covers the rest of the time, as Danfoss asks of a gateway: at startup, when a valve
is added, when one comes back from unavailable, and weekly after that.

Every Hive valve HA knows about is covered, in a room or not. Zigbee2MQTT valves are
skipped without asking the bridge anything: their transport is read from the device
registry identifiers, and Z2M manages their clocks. The check itself is light: a
five-minute tick that only does radio work for valves that are due, one Time cluster
read (and a write only if it's wrong), and failures back off (valve_clock.py) rather
than retrying at every tick. An unavailable valve is left alone until it returns.
"""

from __future__ import annotations

import asyncio
from datetime import datetime, timedelta
import logging
from typing import Any

from homeassistant.const import EVENT_HOMEASSISTANT_STOP, STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.core import CALLBACK_TYPE, Event, EventStateChangedData, HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.event import (
    async_track_point_in_utc_time,
    async_track_state_change_event,
    async_track_time_interval,
)
from homeassistant.helpers.start import async_at_started
from homeassistant.util import dt as dt_util

from . import valve_clock as vc
from . import valve_schedule
from .const import DOMAIN
from .room_manager import SIGNAL_ROOMS, RoomManager
from .rooms import CLOCK
from .trv import valve_address

_LOGGER = logging.getLogger(__name__)

DATA_VALVE_CLOCKS = f"{DOMAIN}_valve_clocks"
# How often to look for valves that are due (new, returned, or a week since the last
# check). Looking is cheap; only a due valve is woken.
CHECK_INTERVAL = timedelta(minutes=5)
# Valves coming back together (HA or ZHA restarting) are gathered into one check.
RETURN_DELAY = timedelta(seconds=2)


class ValveClocks:
    def __init__(self, hass: HomeAssistant, rooms: RoomManager) -> None:
        self.hass = hass
        self.rooms = rooms
        self._states: dict[str, vc.ClockState] = {}
        self._logged: dict[str, str] = {}
        self._lock = asyncio.Lock()
        self._again = False
        self._unsubs: list[CALLBACK_TYPE] = []
        self._unsub_valves: CALLBACK_TYPE | None = None
        self._tracked: set[str] = set()
        self._unsub_return: CALLBACK_TYPE | None = None

    @callback
    def start(self) -> None:
        self._unsubs.append(async_track_time_interval(self.hass, self._tick, CHECK_INTERVAL))
        self._unsubs.append(async_dispatcher_connect(self.hass, SIGNAL_ROOMS, self._tick))
        self._unsubs.append(async_at_started(self.hass, self._started))
        self._track_valves()
        # House-wide, so nothing unloads it: stop when HA stops.
        self.hass.bus.async_listen_once(EVENT_HOMEASSISTANT_STOP, self._stop)

    @callback
    def _stop(self, _event: Event | None = None) -> None:
        for unsub in self._unsubs:
            unsub()
        self._unsubs.clear()
        if self._unsub_valves:
            self._unsub_valves()
            self._unsub_valves = None
        if self._unsub_return:
            self._unsub_return()
            self._unsub_return = None

    async def _started(self, _hass: HomeAssistant) -> None:
        await self.async_check()

    @callback
    def _tick(self, *_args: Any) -> None:
        self.hass.async_create_background_task(self.async_check(), f"{DOMAIN} valve clocks")

    # --- which valves ------------------------------------------------------------------

    def _valves(self) -> list[tuple[str, str | None]]:
        """Every valve HA knows about that keeps a clock (Hive's), with its transport ("zha" / "z2m" / None)."""
        entities = er.async_get(self.hass)
        devices = dr.async_get(self.hass)
        out = []
        for candidate in self.rooms.candidates()["valves"]:
            if CLOCK not in candidate["capabilities"]:
                continue
            entity_id = candidate["entity_id"]
            entry = entities.async_get(entity_id)
            device = devices.async_get(entry.device_id) if entry and entry.device_id else None
            address = valve_address(device.identifiers) if device else None
            out.append((entity_id, address[0] if address else None))
        return out

    @callback
    def _track_valves(self, entity_ids: set[str] | None = None) -> None:
        """Follow the valves' entities, so one coming back is noticed at once.

        The set changes as valves are paired or removed, so it's re-read on every
        check and the subscription only remade when it actually changed.
        """
        if entity_ids is None:
            entity_ids = {entity_id for entity_id, _transport in self._valves()}
        if entity_ids == self._tracked and self._unsub_valves is not None:
            return
        self._tracked = entity_ids
        if self._unsub_valves:
            self._unsub_valves()
        self._unsub_valves = async_track_state_change_event(
            self.hass, sorted(entity_ids), self._valve_changed
        )

    @callback
    def _valve_changed(self, event: Event[EventStateChangedData]) -> None:
        old, new = event.data["old_state"], event.data["new_state"]
        if new is None or new.state in (STATE_UNAVAILABLE, STATE_UNKNOWN):
            return
        if old is not None and old.state not in (STATE_UNAVAILABLE, STATE_UNKNOWN):
            return  # an ordinary change, not a valve coming back
        entity_id = event.data["entity_id"]
        state = self._states.setdefault(entity_id, vc.ClockState())
        if not vc.returned(state, dt_util.utcnow()):
            return
        _LOGGER.debug("%s is back: checking its clock", entity_id)
        if self._unsub_return:
            self._unsub_return()
        self._unsub_return = async_track_point_in_utc_time(
            self.hass, self._returned, dt_util.utcnow() + RETURN_DELAY
        )

    @callback
    def _returned(self, _now: datetime) -> None:
        self._unsub_return = None
        self._tick()

    def _available(self, entity_id: str) -> bool:
        state = self.hass.states.get(entity_id)
        return state is not None and state.state not in (STATE_UNAVAILABLE, STATE_UNKNOWN)

    # --- checking ------------------------------------------------------------------------

    async def async_check(self) -> None:
        if self._lock.locked():
            self._again = True  # a valve returned mid-check: look again straight after
            return
        async with self._lock:
            while True:
                self._again = False
                await self._async_check()
                if not self._again:
                    return

    async def _async_check(self) -> None:
        now = dt_util.utcnow()
        valves = self._valves()
        self._track_valves({entity_id for entity_id, _transport in valves})
        # Forget valves HA no longer knows about.
        self._states = {e: s for e, s in self._states.items() if e in self._tracked}
        self._logged = {e: m for e, m in self._logged.items() if e in self._tracked}
        due = [
            entity_id
            for entity_id, transport in valves
            # Zigbee2MQTT keeps its valves' clocks set itself; only ZHA needs us.
            if transport == "zha"
            and self._available(entity_id)  # unavailable: leave it until it returns
            and vc.due(self._states.get(entity_id), now)
        ]
        if due:
            await asyncio.gather(*(self._async_sync(entity_id) for entity_id in due))

    async def _async_sync(self, entity_id: str) -> None:
        state = self._states.setdefault(entity_id, vc.ClockState())
        try:
            link = await valve_schedule.async_link(self.hass, entity_id)
        except HomeAssistantError as err:
            # ZHA hasn't got the valve right now (still loading, or reloaded): no
            # radio was used, so don't burn the retry backoff; the next check, or
            # the valve coming back, tries again.
            _LOGGER.debug("Not checking the clock on %s yet: %s", entity_id, err)
            return
        try:
            result = await link.async_clock(fix=True)
            if not result.get("ok"):
                raise HomeAssistantError(result.get("error") or "Its clock is still wrong")
        except Exception as err:  # noqa: BLE001 - one valve mustn't stop the others
            vc.failed(state, dt_util.utcnow(), str(err))
            if self._logged.get(entity_id) != str(err):
                _LOGGER.warning("Couldn't set the clock on %s: %s", entity_id, err)
            self._logged[entity_id] = str(err)
            return
        self._logged.pop(entity_id, None)
        vc.checked(
            state, dt_util.utcnow(), offset=result.get("offset"), was_set=bool(result.get("set"))
        )
        if result.get("set"):
            # zha_valve already logs the setting itself, with how far out it was.
            _LOGGER.debug("%s: clock set, next check in a week", entity_id)
        else:
            _LOGGER.debug("%s: clock already right (%s s out)", entity_id, result.get("offset"))

    def diagnostics(self) -> dict[str, Any]:
        return {
            entity_id: {
                "transport": transport,
                "available": self._available(entity_id),
                **({"managed": "z2m"} if transport == "z2m" else vc.as_dict(self._states.get(entity_id))),
            }
            for entity_id, transport in sorted(self._valves())
        }
