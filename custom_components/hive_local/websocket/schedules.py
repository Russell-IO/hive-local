"""Schedule versions and profiles (#7), for a receiver channel or a room."""

from __future__ import annotations

from collections.abc import Callable
from functools import wraps
from typing import Any

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant

from ..const import CHANNEL_HEAT, CHANNEL_WATER, HEAT_MAX, HEAT_MIN, MAX_TRANSITIONS
from ..rooms.room_manager import DATA_ROOMS
from ..schedules import schedule_library
from ..schedules.schedule import ScheduleError, validate
from ..schedules.schedule_library_store import ScheduleLibrary
from .access import ADMIN, READ, access
from .common import get_library, loaded_entries

# Which schedule: a receiver's channel, or a room's valves.
WHICH = {
    vol.Optional("entry_id"): str,
    vol.Optional("channel", default=CHANNEL_HEAT): vol.In([CHANNEL_HEAT, CHANNEL_WATER]),
    vol.Optional("room_id"): str,
}


def _library_handler(func: Callable[[HomeAssistant, Any, dict[str, Any], ScheduleLibrary, str], None]):
    """Find which schedule msg is about; LibraryError / ScheduleError -> "invalid"."""

    @wraps(func)
    async def wrapper(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
        if room_id := msg.get("room_id"):
            if not any(r["id"] == room_id for r in hass.data[DATA_ROOMS].rooms):
                connection.send_error(msg["id"], "not_found", "Unknown room")
                return
            key = schedule_library.room_key(room_id)
        elif any(e.entry_id == msg.get("entry_id") for e in loaded_entries(hass)):
            key = schedule_library.receiver_key(msg["entry_id"], msg["channel"])
        else:
            connection.send_error(msg["id"], "not_found", "Unknown receiver")
            return
        try:
            func(hass, connection, msg, get_library(hass), key)
        except (ScheduleError, ValueError) as err:
            connection.send_error(msg["id"], "invalid", str(err))

    return wrapper


@websocket_api.websocket_command({vol.Required("type"): "hive_local/schedules"} | WHICH)
@access(READ)
@websocket_api.async_response
@_library_handler
def ws_schedules(hass, connection, msg: dict[str, Any], library: ScheduleLibrary, key: str) -> None:
    connection.send_result(msg["id"], library.get(key))


@websocket_api.websocket_command(
    {
        vol.Required("type"): "hive_local/schedules/profile/save",
        vol.Required("name"): str,
        vol.Required("schedule"): dict,
    }
    | WHICH
)
@access(ADMIN)
@websocket_api.async_response
@_library_handler
def ws_schedules_profile_save(hass, connection, msg: dict[str, Any], library: ScheduleLibrary, key: str) -> None:
    # Hot water's on / off (22 / 1) and the valves' 5–32 all fit in the heating's range.
    clean = validate(msg["schedule"], max_transitions=MAX_TRANSITIONS, min_setpoint=HEAT_MIN, max_setpoint=HEAT_MAX)
    replaced = library.save_profile(key, msg["name"], clean)
    connection.send_result(msg["id"], library.get(key) | {"replaced": replaced})


@websocket_api.websocket_command(
    {vol.Required("type"): "hive_local/schedules/profile/delete", vol.Required("name"): str} | WHICH
)
@access(ADMIN)
@websocket_api.async_response
@_library_handler
def ws_schedules_profile_delete(hass, connection, msg: dict[str, Any], library: ScheduleLibrary, key: str) -> None:
    library.delete_profile(key, msg["name"])
    connection.send_result(msg["id"], library.get(key))
