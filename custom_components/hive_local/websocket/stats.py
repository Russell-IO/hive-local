"""Heating history from the recorder, for a receiver channel or a room."""

from __future__ import annotations

from datetime import datetime, timedelta
from typing import Any

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er
from homeassistant.util import dt as dt_util

from ..const import CHANNEL_HEAT, DOMAIN
from ..data import HiveConfigEntry
from ..rooms.insights_controller import DATA_ROOM_INSIGHTS
from ..settings import DATA_SETTINGS, HouseSettings
from ..stats.history import async_outdoor, async_samples, channel_entity_id
from ..stats.stats import summarise
from .access import READ, access
from .common import CHANNEL, ENTRY, ROOM, with_entry

# Chart bucket length for each period: 15 min over a day, 1 h over a week, 6 h over a month.
STATS_BUCKETS = {1: timedelta(minutes=15), 7: timedelta(hours=1), 30: timedelta(hours=6)}
@websocket_api.websocket_command(
    {
        vol.Required("type"): "hive_local/stats",
        vol.Optional("days", default=7): vol.In(list(STATS_BUCKETS)),
        vol.Optional("offset", default=0): vol.All(vol.Coerce(int), vol.Range(0, 400)),
    }
    | ENTRY
    | CHANNEL
)
@access(READ)
@websocket_api.async_response
@with_entry
async def ws_stats(hass: HomeAssistant, connection, msg: dict[str, Any], entry: HiveConfigEntry) -> None:
    channel = msg["channel"]
    if "recorder" not in hass.config.components:
        connection.send_error(msg["id"], "no_recorder", "Stats need Home Assistant's recorder")
        return
    entity_id = channel_entity_id(hass, entry.entry_id, channel)
    if entity_id is None:
        connection.send_error(msg["id"], "not_found", "This receiver has no entity for that channel")
        return
    connection.send_result(msg["id"], await _async_stats(hass, entity_id, channel, msg["days"], msg["offset"], cost=channel == CHANNEL_HEAT))


@websocket_api.websocket_command(
    {
        vol.Required("type"): "hive_local/rooms/stats",
        vol.Optional("days", default=7): vol.In(list(STATS_BUCKETS)),
        vol.Optional("offset", default=0): vol.All(vol.Coerce(int), vol.Range(0, 400)),
    }
    | ROOM
)
@access(READ)
@websocket_api.async_response
async def ws_rooms_stats(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
    """A room's history, from its climate entity (the valves heating, the room's temperature)."""
    if "recorder" not in hass.config.components:
        connection.send_error(msg["id"], "no_recorder", "Stats need Home Assistant's recorder")
        return
    entity_id = er.async_get(hass).async_get_entity_id("climate", DOMAIN, f"room_{msg['room_id']}")
    if entity_id is None:
        connection.send_error(msg["id"], "not_found", "This room has no climate entity yet")
        return
    result = await _async_stats(hass, entity_id, CHANNEL_HEAT, msg["days"], msg["offset"], cost=False)
    # Room insights (#122): what's been learned about the room, shown under its history.
    insights = hass.data.get(DATA_ROOM_INSIGHTS)
    result["insights"] = insights.for_room(msg["room_id"]) if insights is not None else None
    connection.send_result(msg["id"], result)


async def _async_stats(
    hass: HomeAssistant, entity_id: str, channel: str, days: int, offset: int, *, cost: bool
) -> dict[str, Any]:
    now = dt_util.now()
    # offset 0 is the period up to now; 1 the one before it, and so on.
    last_day = dt_util.start_of_local_day(now) - timedelta(days=days * offset)
    # Local calendar days, so "Today" starts at midnight. Wall-clock arithmetic keeps DST right.
    day_starts = [last_day - timedelta(days=i) for i in range(days - 1, -1, -1)]
    start, period_end = day_starts[0], last_day + timedelta(days=1)
    end = min(now, period_end)
    step = STATS_BUCKETS[days]
    buckets, b = [], start
    while b < period_end:
        buckets.append(b)
        b += step
    # The same stretch of the previous period, for "vs last week" and so on.
    prev_start, prev_end = start - timedelta(days=days), end - timedelta(days=days)

    samples = await async_samples(hass, channel, entity_id, prev_start, end)
    # The house's optional outdoor temperature (a weather entity or a sensor), from Settings.
    settings: HouseSettings = hass.data[DATA_SETTINGS]
    outdoor_id = settings.outdoor_entity
    outdoor = await async_outdoor(hass, outdoor_id, prev_start, end) if outdoor_id else None

    def ts(d: datetime) -> float:
        return dt_util.as_utc(d).timestamp()

    result = summarise(
        samples,
        ts(start),
        end.timestamp(),
        day_starts=[ts(d) for d in day_starts],
        bucket_starts=[ts(d) for d in buckets],
        period_end=ts(period_end),
        previous=(ts(prev_start), ts(prev_end)),
        outdoor=outdoor,
    )
    # The estimated cost (heating only: hot water shares the boiler, and would count it twice).
    # The panel multiplies the boiler's time on by `per_hour`.
    estimate = await settings.async_cost() if cost else None
    return {**result, "entity_id": entity_id, "outdoor_entity": outdoor_id, "cost": estimate, "period": days, "offset": offset, "period_end": ts(period_end)}
