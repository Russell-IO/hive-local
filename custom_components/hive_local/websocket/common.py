"""Shared by the websocket commands: argument schemas, the receiver and room lookups, and which schedules are being read."""

from __future__ import annotations

from collections import Counter
from collections.abc import Awaitable, Callable, Iterator
from contextlib import contextmanager
from functools import wraps
from typing import Any

import voluptuous as vol
from homeassistant.core import HomeAssistant

from ..const import CHANNEL_HEAT, CHANNEL_WATER, DOMAIN
from ..data import HiveConfigEntry
from ..rooms.room_manager import DATA_ROOMS, RoomManager
from ..schedules.schedule import ScheduleError
from ..schedules.schedule_library_store import DATA_SCHEDULE_LIBRARY, ScheduleLibrary

CHANNEL = {vol.Optional("channel", default=CHANNEL_HEAT): vol.In([CHANNEL_HEAT, CHANNEL_WATER])}
ENTRY = {vol.Required("entry_id"): str}


# Schedules being read now, by ("receiver", entry_id, channel) or ("room", room_id): a write
# (or a valve schedule-mode change) waits until the read is over, so it can't cross it.
DATA_READING = f"{DOMAIN}_schedule_reading"
STILL_READING = "Still reading the schedule. Save once it's finished."


@contextmanager
def mark_reading(hass: HomeAssistant, key: tuple[str, ...]) -> Iterator[None]:
    reading: Counter[tuple[str, ...]] = hass.data.setdefault(DATA_READING, Counter())
    reading[key] += 1
    try:
        yield
    finally:
        reading[key] -= 1
        if reading[key] <= 0:
            del reading[key]


def is_being_read(hass: HomeAssistant, key: tuple[str, ...]) -> bool:
    return hass.data.get(DATA_READING, Counter())[key] > 0


def loaded_entries(hass: HomeAssistant) -> list[HiveConfigEntry]:
    return hass.config_entries.async_loaded_entries(DOMAIN)


def with_entry(
    func: Callable[[HomeAssistant, Any, dict[str, Any], HiveConfigEntry], Awaitable[None]],
):
    """Look up msg["entry_id"] and turn ScheduleError/ValueError into websocket errors."""

    @wraps(func)
    async def wrapper(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
        entry = next((e for e in loaded_entries(hass) if e.entry_id == msg["entry_id"]), None)
        if entry is None:
            connection.send_error(msg["id"], "not_found", "Unknown receiver")
            return
        try:
            await func(hass, connection, msg, entry)
        except (ScheduleError, ValueError) as err:
            connection.send_error(msg["id"], "invalid", str(err))

    return wrapper


ROOM = {vol.Required("room_id"): str}


def rooms_handler(func: Callable[[HomeAssistant, Any, dict[str, Any], RoomManager], Awaitable[None]]):
    """Find the house-wide RoomManager; RoomError (a ValueError) -> "invalid"."""

    @wraps(func)
    async def wrapper(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
        try:
            await func(hass, connection, msg, hass.data[DATA_ROOMS])
        except ValueError as err:
            connection.send_error(msg["id"], "invalid", str(err))

    return wrapper


def get_library(hass: HomeAssistant) -> ScheduleLibrary:
    return hass.data[DATA_SCHEDULE_LIBRARY]
