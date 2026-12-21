"""Pre-heat for rooms (house-wide): start warming a room early, so it's warm at its scheduled time.

Opt-in per room, only while the room is on its valves' schedule (mode "schedule"). Like the
receiver's pre-heat (`preheat_controller`), with these differences:

- the schedule is the room's (kept on its valves, #5), cached here whenever the panel reads
  or writes it, and read from the valves when pre-heat is turned on without a whole week;
- the warm-up rate is learned from the room's climate entity (`room_<id>`): its valves
  heating while its receiver's boiler was firing (`room_preheat.with_boiler`), and the
  room's temperature;
- it sets the valves to the coming temperature rather than boosting. The valves hold that
  until their next scheduled change, which is the one we pre-heat for, so there's nothing
  to undo when it's done, and if Home Assistant stops the room carries on with its schedule;
- the boiler: each receiver's rooms demand treats a pre-heating room like a boosted one
  (`active_rooms`), so the boiler fires for it even with "Rooms call for heat" off.

Someone turning a valve (or the room's target), a room boost, or leaving the schedule
(Manual, Off, Away) ends it; the first two skip that change. Stopping early or turning
pre-heat off puts the valves back to what the schedule holds now.

Kept in `.storage/hive_local.room_preheat`: per room, the settings, the cached schedule,
the learned rate and a running pre-heat.
"""

from __future__ import annotations

import logging
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from typing import TYPE_CHECKING, Any

from homeassistant.const import EVENT_HOMEASSISTANT_STOP
from homeassistant.core import Event, HomeAssistant, callback
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.event import (
    async_call_later,
    async_track_state_change_event,
    async_track_time_interval,
)
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from ..const import (
    CHANNEL_HEAT,
    DEFAULT_PREHEAT_MAX_LEAD,
    DOMAIN,
    PREHEAT_LEARN_DAYS,
    PREHEAT_LEARN_INTERVAL,
    SIGNAL_ROOMS,
)
from ..heating.preheat import (
    MIN_WARMUPS,
    SLOPE_MIN_SPREAD,
    Plan,
    Rate,
    Schedule,
    learn_rate as _learn_rate,
    plan,
    rate_dict,
    rate_from_store,
    rate_to_store,
    still_wanted,
)
from ..helpers import degrees, outdoor_entity, outdoor_now, room_sensor_temperature, rooms_changed
from ..schedules.schedule import DAYS
from ..stats.history import async_outdoor, async_samples, channel_entity_id
from .room_preheat import judge, scheduled_now, with_boiler
from .rooms import summarise

if TYPE_CHECKING:
    from .room_manager import RoomManager

_LOGGER = logging.getLogger(__name__)

DATA_ROOM_PREHEAT = f"{DOMAIN}_room_preheat"
STORE_VERSION = 1
TICK = timedelta(minutes=1)


@dataclass
class _Room:
    """One room's pre-heat."""

    enabled: bool = False
    max_lead: int = DEFAULT_PREHEAT_MAX_LEAD
    schedule: Schedule = field(default_factory=dict)
    rate: Rate = field(default_factory=lambda: Rate(None, 0))
    rate_known: bool = False
    # Running: the scheduled change (UTC) we're pre-heating for, and the temperature.
    active_for: datetime | None = None
    setpoint: float | None = None
    # Valves seen at our setpoint (to tell when someone turns one), and changes someone stopped.
    taken: set[str] = field(default_factory=set)
    skipped: set[datetime] = field(default_factory=set)
    # The next rise worth pre-heating for, and when it is (UTC, on the minute).
    plan: Plan | None = None
    plan_at: datetime | None = None
    reading: bool = False
    last_learn: dict[str, Any] | None = None

    def complete(self) -> bool:
        return all(self.schedule.get(d) for d in DAYS)

    def as_store(self) -> dict[str, Any]:
        return {
            "enabled": self.enabled,
            "max_lead": self.max_lead,
            "schedule": self.schedule,
            "rate": rate_to_store(self.rate) if self.rate_known else None,
            "active_for": self.active_for.isoformat() if self.active_for else None,
            "setpoint": self.setpoint,
        }

    @classmethod
    def from_store(cls, data: Any) -> _Room:
        room = cls()
        if not isinstance(data, dict):
            return room
        room.enabled = bool(data.get("enabled"))
        try:
            room.max_lead = int(data.get("max_lead") or DEFAULT_PREHEAT_MAX_LEAD)
        except (TypeError, ValueError):
            pass
        if isinstance(data.get("schedule"), dict):
            room.schedule = data["schedule"]
        if isinstance(saved := data.get("rate"), dict):
            try:
                room.rate = rate_from_store(saved)
                room.rate_known = True
            except (TypeError, ValueError):
                pass
        at = dt_util.parse_datetime(data.get("active_for") or "")
        if at is not None and at > dt_util.utcnow() and isinstance(data.get("setpoint"), (int, float)):
            room.active_for, room.setpoint = at, float(data["setpoint"])
        return room


def _details(p: Plan | None) -> tuple[float, int] | None:
    return None if p is None else (p.setpoint, p.lead)


class RoomPreheat:
    def __init__(self, hass: HomeAssistant, rooms: RoomManager) -> None:
        self.hass = hass
        self.rooms = rooms
        self.state: dict[str, _Room] = {}
        self._store: Store[dict[str, Any]] = Store(hass, STORE_VERSION, f"{DOMAIN}.room_preheat")
        self._unsubs: list[Callable[[], None]] = []
        self._busy: set[str] = set()
        # Following the valves of the rooms pre-heating now, to notice one being turned at once.
        self._watching: frozenset[str] = frozenset()
        self._unsub_valves: Callable[[], None] | None = None

    # -- lifecycle -------------------------------------------------------------

    async def async_load(self) -> None:
        data = await self._store.async_load() or {}
        for room_id, raw in (data.get("rooms") or {}).items():
            self.state[room_id] = _Room.from_store(raw)

    @callback
    def start(self) -> None:
        self._unsubs += [
            async_track_time_interval(self.hass, self._tick, TICK),
            async_track_time_interval(self.hass, self._learn_later, PREHEAT_LEARN_INTERVAL),
            # Give the recorder (and the valves) a moment after startup.
            async_call_later(self.hass, 60, self._startup),
        ]
        self._unsubs.append(async_dispatcher_connect(self.hass, SIGNAL_ROOMS, self._watch))
        self._watch()
        # House-wide, so nothing unloads it: stop when HA stops.
        self.hass.bus.async_listen_once(EVENT_HOMEASSISTANT_STOP, self.stop)

    @callback
    def stop(self, _event: Event | None = None) -> None:
        while self._unsubs:
            self._unsubs.pop()()
        if self._unsub_valves:
            self._unsub_valves()
            self._unsub_valves = None

    @callback
    def _watch(self, *_args: Any) -> None:
        """Follow the valves of the rooms pre-heating now (re-done whenever rooms change)."""
        valves = frozenset(
            v for room in self.rooms.rooms if self.is_active(room["id"]) for v in room.get("valves") or []
        )
        if valves == self._watching:
            return
        self._watching = valves
        if self._unsub_valves:
            self._unsub_valves()
            self._unsub_valves = None
        if valves:
            self._unsub_valves = async_track_state_change_event(self.hass, list(valves), self._valve_changed)

    @callback
    def _valve_changed(self, event: Event) -> None:
        entity_id = event.data["entity_id"]
        for room in self.rooms.rooms:
            if entity_id in (room.get("valves") or []) and self.is_active(room["id"]):
                self._evaluate_room(room["id"])

    @callback
    def _startup(self, _now: datetime) -> None:
        self.hass.async_create_task(self.async_learn())
        for room_id, st in self.state.items():
            if st.enabled and not st.complete():
                self.hass.async_create_task(self.async_refresh_schedule(room_id))

    @callback
    def _learn_later(self, _now: datetime) -> None:
        self.hass.async_create_task(self.async_learn())

    def _room_state(self, room_id: str) -> _Room:
        return self.state.setdefault(room_id, _Room())

    def _exists(self, room_id: str) -> bool:
        return any(r["id"] == room_id for r in self.rooms.rooms)

    # -- settings ---------------------------------------------------------------

    async def async_set(self, room_id: str, *, enabled: bool | None = None, max_lead: int | None = None) -> None:
        self.rooms._room(room_id)  # noqa: SLF001 - raises RoomError if it's gone
        st = self._room_state(room_id)
        if max_lead is not None:
            st.max_lead = int(max_lead)
        if enabled is not None and enabled != st.enabled:
            st.enabled = enabled
            if enabled:
                st.skipped.clear()
                if not st.complete():
                    self.hass.async_create_task(self.async_refresh_schedule(room_id))
            elif st.active_for is not None:
                await self.async_stop(room_id, skip=False)
        self._save()
        self._changed()
        self._evaluate_room(room_id)

    async def async_stop(self, room_id: str, *, skip: bool = True) -> None:
        """Stop pre-heating now (the panel's Stop, or turned off): the valves back to the schedule's."""
        st = self.state.get(room_id)
        if st is None or st.active_for is None:
            return
        at = st.active_for
        target = self.hand_over(room_id, skip=skip)
        if target is not None:
            _LOGGER.info("Room pre-heat stopped: %s back to %s °C", self._name(room_id), target)
            await self.rooms._async_set_valves(self.rooms._room(room_id)["valves"], target)  # noqa: SLF001
        elif skip:
            st.skipped.add(at)

    @callback
    def hand_over(self, room_id: str, *, skip: bool = True) -> float | None:
        """Something else takes the room over (a mode change, a boost, Stop): end the pre-heat
        without touching the valves. Returns what the schedule holds now, to put the valves
        back to (None if we weren't pre-heating, or don't know)."""
        st = self.state.get(room_id)
        if st is None or st.active_for is None:
            return None
        if skip:
            st.skipped.add(st.active_for)
        self._end(room_id, st)
        now = dt_util.now()
        try:
            frost = self.rooms.frost(room_id)
        except Exception:  # noqa: BLE001 - the room was deleted
            return None
        return scheduled_now(st.schedule, weekday=now.weekday(), minute=now.hour * 60 + now.minute, frost=frost)

    @callback
    def room_deleted(self, room_id: str) -> None:
        if self.state.pop(room_id, None) is not None:
            self._save()
            self._changed()

    # -- the schedule and the rate ----------------------------------------------------

    @callback
    def schedule_seen(self, room_id: str, schedule: Schedule) -> None:
        """The panel read or wrote these days of the room's schedule."""
        if not schedule:
            return
        st = self._room_state(room_id)
        st.schedule = {**st.schedule, **{d: list(t) for d, t in schedule.items() if t}}
        self._save()
        self._changed()
        if st.active_for is not None:
            self._check_active(room_id, st)
        self._evaluate_room(room_id)

    @callback
    def _check_active(self, room_id: str, st: _Room) -> None:
        """After a schedule change: is the running pre-heat still wanted, and at that temperature?"""
        at = dt_util.as_local(st.active_for)  # type: ignore[arg-type]
        setpoint = still_wanted(st.schedule, weekday=at.weekday(), minute=at.hour * 60 + at.minute)
        if setpoint is None:
            _LOGGER.info("%s's schedule no longer changes at %s; stopping its pre-heat", self._name(room_id), at.strftime("%H:%M"))
            self.hass.async_create_task(self.async_stop(room_id, skip=False))
        elif st.setpoint is None or abs(setpoint - st.setpoint) > 0.25:
            _LOGGER.info("Pre-heating %s to %s °C instead", self._name(room_id), setpoint)
            st.setpoint, st.taken = setpoint, set()
            self._save()
            self.hass.async_create_task(self._async_set(room_id, setpoint))

    async def async_refresh_schedule(self, room_id: str) -> None:
        """Read the room's schedule from its valves (they may be asleep: this can take a while)."""
        from ..valves import valve_schedule  # noqa: PLC0415 - avoid an import cycle

        st = self._room_state(room_id)
        if st.reading or not self._exists(room_id):
            return
        st.reading = True
        try:
            result = await valve_schedule.async_read_room(self.hass, self.rooms, room_id)
        except Exception:  # noqa: BLE001 - the panel's next read fills it in
            _LOGGER.warning("Room pre-heat couldn't read %s's schedule", self._name(room_id), exc_info=True)
            return
        finally:
            st.reading = False
        if result.get("schedule"):
            self.schedule_seen(room_id, result["schedule"])

    async def async_learn(self) -> None:
        """Every room's warm-up rate, from its climate entity's history."""
        if "recorder" not in self.hass.config.components:
            return
        end = dt_util.utcnow()
        registry = er.async_get(self.hass)
        changed = False
        start = end - timedelta(days=PREHEAT_LEARN_DAYS)
        boilers: dict[str, list | None] = {}  # each receiver's heating history, read once
        outdoor = None
        if (outdoor_id := outdoor_entity(self.hass)) is not None:
            try:
                outdoor = await async_outdoor(self.hass, outdoor_id, start, end)
            except Exception:  # noqa: BLE001 - learn without it
                _LOGGER.warning("Room pre-heat couldn't read the outside temperature's history", exc_info=True)
        min_spread = degrees(self.hass, SLOPE_MIN_SPREAD)
        for room in list(self.rooms.rooms):
            room_id = room["id"]
            st = self._room_state(room_id)
            st.last_learn = {"at": end.isoformat()}
            entity_id = registry.async_get_entity_id("climate", DOMAIN, f"room_{room_id}")
            if entity_id is None:
                st.last_learn["error"] = "room entity not found"
                continue
            try:
                samples = await async_samples(self.hass, CHANNEL_HEAT, entity_id, start, end)
            except Exception as err:  # noqa: BLE001 - try again later
                st.last_learn["error"] = repr(err)
                _LOGGER.warning("Room pre-heat couldn't read %s's history", room.get("name"), exc_info=True)
                continue
            receiver = self._receiver(room)
            if receiver is not None and receiver not in boilers:
                boilers[receiver] = await self._async_boiler(receiver, start, end)
            boiler = boilers.get(receiver) if receiver else None
            if boiler:
                # Only while the boiler was firing: a valve open with the boiler off barely warms the room.
                samples = with_boiler(samples, boiler)
            rate = _learn_rate(samples, outdoor, min_spread=min_spread)
            st.last_learn.update(
                samples=len(samples), boiler=bool(boiler), rate=rate.per_hour, warmups=rate.warmups, slope=rate.slope
            )
            if rate.per_hour is None and st.rate.per_hour is not None:
                rate = st.rate  # too few warm-ups in the window now: keep the last rate
            if rate != st.rate or not st.rate_known:
                st.rate, st.rate_known = rate, True
                changed = True
        if changed:
            self._save()
            self._changed()
            self._evaluate()

    def _receiver(self, room: dict[str, Any]) -> str | None:
        """The receiver that heats the room (the first one for a room without one)."""
        if room.get("receiver"):
            return room["receiver"]
        entries = self.hass.config_entries.async_loaded_entries(DOMAIN)
        return entries[0].entry_id if entries else None

    async def _async_boiler(self, entry_id: str, start: datetime, end: datetime) -> list | None:
        """When the receiver's boiler was firing (its heating entity's history), or None."""
        entity_id = channel_entity_id(self.hass, entry_id, CHANNEL_HEAT)
        if entity_id is None:
            return None
        try:
            return await async_samples(self.hass, CHANNEL_HEAT, entity_id, start, end)
        except Exception:  # noqa: BLE001 - learn from the room alone
            _LOGGER.warning("Room pre-heat couldn't read the heating's history", exc_info=True)
            return None

    # -- what the rest asks -----------------------------------------------------------------

    def active_rooms(self, entry_id: str) -> list[str]:
        """Names of the pre-heating rooms this receiver heats: they call for heat (rooms with
        no receiver count for any, as with boosts)."""
        return [
            room.get("name") or room["id"]
            for room in self.rooms.rooms
            if (st := self.state.get(room["id"])) and st.active_for is not None and room.get("receiver") in (entry_id, None)
        ]

    def is_active(self, room_id: str) -> bool:
        st = self.state.get(room_id)
        return st is not None and st.active_for is not None

    def as_dict(self, room_id: str) -> dict[str, Any]:
        """For the panel (the room's status), like the receiver's pre-heat."""
        st = self.state.get(room_id) or _Room()
        nxt = None
        if st.plan is not None and st.plan_at is not None:
            at = dt_util.as_local(st.plan_at)
            nxt = {
                "at": at.strftime("%H:%M"),
                "setpoint": st.plan.setpoint,
                "start": (at - timedelta(minutes=st.plan.lead)).strftime("%H:%M"),
                "skipped": st.plan_at in st.skipped,
            }
        return {
            "enabled": st.enabled,
            "max_lead": st.max_lead,
            **rate_dict(st.rate, outdoor_now(self.hass)),
            "rate": st.rate.per_hour,
            "warmups": st.rate.warmups,
            "warmups_needed": MIN_WARMUPS,
            "rate_known": st.rate_known,
            "schedule_known": st.complete(),
            "active_for": dt_util.as_local(st.active_for).strftime("%H:%M") if st.active_for else None,
            "setpoint": st.setpoint if st.active_for else None,
            "next": nxt,
        }

    def diagnostics(self) -> dict[str, Any]:
        return {
            room_id: self.as_dict(room_id)
            | {
                "last_learn": st.last_learn,
                "skipped": sorted(t.isoformat() for t in st.skipped),
                "taken": sorted(st.taken),
                "schedule_days": sorted(d for d, t in st.schedule.items() if t),
            }
            for room_id, st in self.state.items()
        }

    # -- deciding -------------------------------------------------------------------------------

    @callback
    def _tick(self, _now: datetime) -> None:
        self._evaluate()

    @callback
    def _evaluate(self) -> None:
        for room_id in list(self.state):
            self._evaluate_room(room_id)

    @callback
    def _evaluate_room(self, room_id: str) -> None:
        st = self.state.get(room_id)
        if st is None or room_id in self._busy:
            return
        room = next((r for r in self.rooms.rooms if r["id"] == room_id), None)
        if room is None:
            return
        now = dt_util.now()
        if st.active_for is not None and now >= st.active_for:
            # Done: the valves' schedule has taken over at the same temperature.
            _LOGGER.debug("Room pre-heat for %s done", room.get("name"))
            self._end(room_id, st)
        st.skipped = {t for t in st.skipped if t > now}
        mode = self.rooms.mode(room_id)
        boosts = self.hass.data.get(f"{DOMAIN}_room_boosts")  # room_boost_controller.DATA_ROOM_BOOSTS
        boosted = boosts is not None and boosts.get(room_id) is not None

        if st.active_for is not None:
            if mode != "schedule" or boosted:
                self._end(room_id, st)  # taken over (the mode change or boost handed over already)
            else:
                st.taken, changed = judge(st.setpoint, {v: self.rooms._target(v) for v in room["valves"]}, st.taken)  # type: ignore[arg-type]  # noqa: SLF001
                if changed:
                    _LOGGER.info("%s's valves were changed while pre-heating; leaving %s alone", room.get("name"), dt_util.as_local(st.active_for).strftime("%H:%M"))
                    st.skipped.add(st.active_for)
                    self._end(room_id, st)

        new_plan = None
        windows = self.hass.data.get(f"{DOMAIN}_windows")  # window_controller.DATA_WINDOWS
        window_open = windows is not None and windows.is_open(room_id)
        if st.enabled and mode == "schedule" and not boosted and not window_open and "away_restore" not in room:
            valves = [self.rooms._valve(v) for v in room["valves"]]  # noqa: SLF001
            current = summarise(valves, room_sensor_temperature(self.hass, room)).get("current_temperature")
            new_plan = plan(
                st.schedule,
                weekday=now.weekday(),
                minute=now.hour * 60 + now.minute,
                current=current,
                rate=st.rate.at(outdoor_now(self.hass)),
                max_lead=st.max_lead,
            )
        new_at = None if new_plan is None else dt_util.as_utc(now.replace(second=0, microsecond=0) + timedelta(minutes=new_plan.minutes_until))
        changed_plan = (new_at, _details(new_plan)) != (st.plan_at, _details(st.plan))
        st.plan, st.plan_at = new_plan, new_at
        if changed_plan:
            self._changed()
        if (
            new_plan is None
            or new_at is None
            or new_plan.start_in > 0
            or st.active_for is not None
            or new_at in st.skipped
        ):
            return
        # Claim it now, so a second evaluation before the valves are set doesn't start it twice.
        st.active_for, st.setpoint, st.taken = new_at, new_plan.setpoint, set()
        self._save()
        self._changed()
        self.hass.async_create_task(self._async_begin(room_id, new_at, new_plan))

    async def _async_begin(self, room_id: str, at: datetime, p: Plan) -> None:
        _LOGGER.info(
            "Pre-heating %s to %s °C for %s (%s min early)",
            self._name(room_id), p.setpoint, dt_util.as_local(at).strftime("%H:%M"), p.lead,
        )
        failed, valves = await self._async_set(room_id, p.setpoint)
        st = self.state.get(room_id)
        if st is not None and valves and len(failed) == len(valves) and st.active_for == at:
            _LOGGER.warning("No valve in %s took the pre-heat; skipping %s", self._name(room_id), dt_util.as_local(at).strftime("%H:%M"))
            st.skipped.add(at)
            self._end(room_id, st)

    async def _async_set(self, room_id: str, setpoint: float) -> tuple[list[str], list[str]]:
        self._busy.add(room_id)
        try:
            valves = list(self.rooms._room(room_id)["valves"])  # noqa: SLF001
            failed = await self.rooms._async_set_valves(valves, setpoint)  # noqa: SLF001
        except Exception:  # noqa: BLE001 - the room was deleted
            return [], []
        finally:
            self._busy.discard(room_id)
        self._changed()
        return failed, valves

    @callback
    def _end(self, room_id: str, st: _Room) -> None:
        st.active_for, st.setpoint, st.taken = None, None, set()
        self._save()
        self._changed()

    # -- telling the rest ---------------------------------------------------------------------

    def _name(self, room_id: str) -> str:
        room = next((r for r in self.rooms.rooms if r["id"] == room_id), None)
        return (room or {}).get("name") or room_id

    @callback
    def _save(self) -> None:
        self._store.async_delay_save(lambda: {"rooms": {r: st.as_store() for r, st in self.state.items()}}, 1)

    @callback
    def _changed(self) -> None:
        # A pre-heating room calls for heat, so each receiver's rooms demand acts on it at once.
        rooms_changed(self.hass)
