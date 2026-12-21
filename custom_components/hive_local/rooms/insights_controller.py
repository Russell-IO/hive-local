"""Room insights (#122), house-wide: learned from each room's history every few hours.

For each room: its climate entity's history (`room_<id>`), heating only while its receiver's
boiler fired (`room_preheat.with_boiler`), and the outside temperature when there is one.
From that, the cool-down and warm-up rates (`preheat.learn_cooling` / `learn_rate`) for the
room's History tab, and whether it's been short of its target (`insights.short_of_target`),
which raises a Repairs issue that clears itself. Kept in memory only: a restart learns again.
"""

from __future__ import annotations

import logging
from collections.abc import Callable
from datetime import datetime, timedelta
from typing import TYPE_CHECKING, Any

from homeassistant.const import EVENT_HOMEASSISTANT_STOP
from homeassistant.core import Event, HomeAssistant, callback
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.event import async_call_later, async_track_time_interval
from homeassistant.util import dt as dt_util

from ..const import CHANNEL_HEAT, DOMAIN, PREHEAT_LEARN_DAYS
from ..health.health import Issues
from ..health.problems import ROOM_SHORT
from ..heating.preheat import learn_cooling, learn_rate
from ..helpers import outdoor_entity
from ..stats.history import async_outdoor, async_samples, channel_entity_id
from .insights import SHORT_WINDOW, compare, cools_fast, short_of_target
from .room_preheat import with_boiler

if TYPE_CHECKING:
    from .room_manager import RoomManager

_LOGGER = logging.getLogger(__name__)

DATA_ROOM_INSIGHTS = f"{DOMAIN}_room_insights"
LEARN_INTERVAL = timedelta(hours=3)
START_DELAY = 120  # seconds: give the recorder a moment after startup


class RoomInsights:
    def __init__(self, hass: HomeAssistant, rooms: RoomManager) -> None:
        self.hass = hass
        self.rooms = rooms
        # room id -> {short, cooling, cooling_k, cooldowns, warming, warmups}
        self.found: dict[str, dict[str, Any]] = {}
        self.learned_at: datetime | None = None
        self._issues = Issues(hass)
        self._unsubs: list[Callable[[], None]] = []
        self._learning = False

    @callback
    def start(self) -> None:
        self._unsubs += [
            async_track_time_interval(self.hass, self._later, LEARN_INTERVAL),
            async_call_later(self.hass, START_DELAY, self._later),
        ]
        self.hass.bus.async_listen_once(EVENT_HOMEASSISTANT_STOP, self.stop)

    @callback
    def stop(self, _event: Event | None = None) -> None:
        while self._unsubs:
            self._unsubs.pop()()

    @callback
    def _later(self, _now: datetime) -> None:
        self.hass.async_create_task(self.async_learn())

    @callback
    def room_deleted(self, room_id: str) -> None:
        if self.found.pop(room_id, None) is not None:
            self._sync_issues()

    async def async_learn(self) -> None:
        if self._learning or "recorder" not in self.hass.config.components:
            return
        self._learning = True
        try:
            await self._async_learn()
        finally:
            self._learning = False

    async def _async_learn(self) -> None:
        now = dt_util.now()
        end = dt_util.utcnow()
        start = end - timedelta(days=PREHEAT_LEARN_DAYS)
        # The last SHORT_WINDOW local days, today (so far) included, so a fixed radiator
        # clears the issue the same day.
        today = dt_util.start_of_local_day(now)
        day_starts = [(today - timedelta(days=i)).timestamp() for i in range(SHORT_WINDOW - 1, -1, -1)]
        registry = er.async_get(self.hass)
        outdoor = None
        if (outdoor_id := outdoor_entity(self.hass)) is not None:
            try:
                outdoor = await async_outdoor(self.hass, outdoor_id, start, end)
            except Exception:  # noqa: BLE001 - learn without it
                _LOGGER.warning("Room insights couldn't read the outside temperature's history", exc_info=True)
        boilers: dict[str, list | None] = {}
        found: dict[str, dict[str, Any]] = {}
        for room in list(self.rooms.rooms):
            entity_id = registry.async_get_entity_id("climate", DOMAIN, f"room_{room['id']}")
            if entity_id is None:
                continue
            try:
                samples = await async_samples(self.hass, CHANNEL_HEAT, entity_id, start, end)
            except Exception:  # noqa: BLE001 - try again later
                _LOGGER.warning("Room insights couldn't read %s's history", room.get("name"), exc_info=True)
                continue
            receiver = self._receiver(room)
            if receiver is not None and receiver not in boilers:
                boilers[receiver] = await self._async_boiler(receiver, start, end)
            if boiler := boilers.get(receiver) if receiver else None:
                samples = with_boiler(samples, boiler)
            cooling = learn_cooling(samples, outdoor)
            warming = learn_rate(samples, outdoor)
            found[room["id"]] = {
                "short": short_of_target(samples, day_starts, end.timestamp()),
                "cooling": cooling.per_hour,
                "cooling_k": cooling.k,
                "cooldowns": cooling.cooldowns,
                "warming": warming.per_hour,
                "warmups": warming.warmups,
            }
        self.found, self.learned_at = found, end
        self._sync_issues()

    @callback
    def _sync_issues(self) -> None:
        names = {r["id"]: r.get("name") or r["id"] for r in self.rooms.rooms}
        wanted = {}
        for room_id, f in self.found.items():
            if (short := f.get("short")) is None or room_id not in names:
                continue
            wanted[f"{ROOM_SHORT}_{room_id}"] = (
                ROOM_SHORT,
                {
                    "name": names[room_id],
                    "target": f"{short.target:g}",
                    "shortfall": f"{short.shortfall:g}",
                    "days": str(short.days),
                    "of": str(short.of),
                },
                None,
            )
        self._issues.sync(wanted)

    def _receiver(self, room: dict[str, Any]) -> str | None:
        if room.get("receiver"):
            return room["receiver"]
        entries = self.hass.config_entries.async_loaded_entries(DOMAIN)
        return entries[0].entry_id if entries else None

    async def _async_boiler(self, entry_id: str, start: datetime, end: datetime) -> list | None:
        entity_id = channel_entity_id(self.hass, entry_id, CHANNEL_HEAT)
        if entity_id is None:
            return None
        try:
            return await async_samples(self.hass, CHANNEL_HEAT, entity_id, start, end)
        except Exception:  # noqa: BLE001 - from the room alone
            _LOGGER.warning("Room insights couldn't read the heating's history", exc_info=True)
            return None

    def for_room(self, room_id: str) -> dict[str, Any] | None:
        """For the room's History tab: what's been learned, with comparisons. None until learned."""
        f = self.found.get(room_id)
        if f is None:
            return None
        names = {r["id"]: r.get("name") or r["id"] for r in self.rooms.rooms}
        cooling = {names.get(k, k): v["cooling"] for k, v in self.found.items() if v.get("cooling")}
        warming = {names.get(k, k): v["warming"] for k, v in self.found.items() if v.get("warming")}
        name = names.get(room_id, room_id)
        cool_c = compare(cooling, name)
        warm_c = compare(warming, name)
        short = f["short"]
        return {
            "short": None if short is None else {"target": short.target, "shortfall": short.shortfall, "days": short.days, "of": short.of},
            "cooling": f["cooling"],
            "warming": f["warming"],
            "cools_fast": cools_fast(cool_c),
            "cooling_compare": None if cool_c is None else {"room": cool_c.room, "rate": cool_c.rate, "ratio": cool_c.ratio, "rank": cool_c.rank},
            "warming_compare": None if warm_c is None else {"room": warm_c.room, "rate": warm_c.rate, "ratio": warm_c.ratio, "rank": warm_c.rank},
            "learned_at": dt_util.as_local(self.learned_at).isoformat() if self.learned_at else None,
        }

    def diagnostics(self) -> dict[str, Any]:
        return {
            "learned_at": self.learned_at.isoformat() if self.learned_at else None,
            "rooms": {
                room_id: {**f, "short": None if f["short"] is None else vars(f["short"])} for room_id, f in self.found.items()
            },
            "issues": self._issues.raised,
        }
