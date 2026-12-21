"""Rooms and their valves: setting them up, their targets, modes, boosts, pre-heat and the schedule kept on the valves."""

from __future__ import annotations

from typing import Any

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.event import async_track_state_change_event

from ..const import PREHEAT_MAX_LEAD_MAX, PREHEAT_MAX_LEAD_MIN, SIGNAL_ROOMS
from ..rooms.insights_controller import DATA_ROOM_INSIGHTS
from ..rooms.room_boost_controller import DATA_ROOM_BOOSTS, RoomBoosts
from ..rooms.room_manager import DATA_ROOMS, RoomManager
from ..rooms.room_preheat_controller import DATA_ROOM_PREHEAT, RoomPreheat
from ..schedules import schedule_library
from ..valves import valve_schedule
from ..valves.valve_sensor_controller import SIGNAL_VALVE_SENSORS
from .access import ADMIN, CONTROL, READ, access, room, valve
from .common import ROOM, STILL_READING, get_library, is_being_read, mark_reading, rooms_handler


@websocket_api.websocket_command({vol.Required("type"): "hive_local/rooms/subscribe"})
@access(READ)
@callback
def ws_rooms_subscribe(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
    rooms: RoomManager = hass.data[DATA_ROOMS]
    unsub_states = None

    @callback
    def _send(*_args: Any) -> None:
        connection.send_message(websocket_api.event_message(msg["id"], rooms.status()))

    @callback
    def _track() -> None:
        # Follow exactly the entities the rooms use; re-done whenever rooms change.
        nonlocal unsub_states
        if unsub_states:
            unsub_states()
        unsub_states = async_track_state_change_event(hass, list(rooms.tracked_entities()), _send)

    @callback
    def _rooms_changed() -> None:
        _track()
        _send()

    unsub_rooms = async_dispatcher_connect(hass, SIGNAL_ROOMS, _rooms_changed)
    unsub_valve_sensors = async_dispatcher_connect(hass, SIGNAL_VALVE_SENSORS, _send)
    _track()

    @callback
    def _unsubscribe() -> None:
        unsub_rooms()
        unsub_valve_sensors()
        if unsub_states:
            unsub_states()

    connection.subscriptions[msg["id"]] = _unsubscribe
    connection.send_result(msg["id"])
    _send()


@websocket_api.websocket_command({vol.Required("type"): "hive_local/rooms/candidates"})
@access(READ)
@websocket_api.async_response
@rooms_handler
async def ws_rooms_candidates(hass, connection, msg: dict[str, Any], rooms: RoomManager) -> None:
    connection.send_result(msg["id"], rooms.candidates())


@websocket_api.websocket_command({vol.Required("type"): "hive_local/rooms/suggest"})
@access(READ)
@websocket_api.async_response
@rooms_handler
async def ws_rooms_suggest(hass, connection, msg: dict[str, Any], rooms: RoomManager) -> None:
    connection.send_result(msg["id"], {"rooms": rooms.suggestions(), "receivers": rooms.receivers()})


@websocket_api.websocket_command({vol.Required("type"): "hive_local/rooms/identify", vol.Required("entity_id"): str})
@access(CONTROL, valve)
@websocket_api.async_response
@rooms_handler
async def ws_rooms_identify(hass, connection, msg: dict[str, Any], rooms: RoomManager) -> None:
    await rooms.async_identify(msg["entity_id"])
    connection.send_result(msg["id"], {"ok": True})


@websocket_api.websocket_command({vol.Required("type"): "hive_local/rooms/valves"})
@access(READ)
@websocket_api.async_response
@rooms_handler
async def ws_rooms_valves(hass, connection, msg: dict[str, Any], rooms: RoomManager) -> None:
    connection.send_result(msg["id"], {"valves": rooms.valves()})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "hive_local/rooms/save",
        vol.Optional("room_id"): str,
        vol.Required("name"): str,
        vol.Required("valves"): [str],
        vol.Optional("sensors"): [str],
        vol.Optional("sensor"): vol.Any(str, None),  # one sensor, from a panel before #23
        vol.Optional("receiver"): vol.Any(str, None),
        vol.Optional("sensor_on_valves"): bool,
        vol.Optional("windows"): [str],
        vol.Optional("window_detection"): bool,
    }
)
@access(ADMIN)
@websocket_api.async_response
@rooms_handler
async def ws_rooms_save(hass, connection, msg: dict[str, Any], rooms: RoomManager) -> None:
    room = await rooms.async_save_room(
        {k: msg.get(k) for k in ("name", "valves", "sensors", "sensor", "receiver", "sensor_on_valves", "windows", "window_detection")},
        msg.get("room_id"),
    )
    connection.send_result(msg["id"], {"room": room})


@websocket_api.websocket_command({vol.Required("type"): "hive_local/rooms/delete"} | ROOM)
@access(ADMIN)
@websocket_api.async_response
@rooms_handler
async def ws_rooms_delete(hass, connection, msg: dict[str, Any], rooms: RoomManager) -> None:
    await hass.data[DATA_ROOM_BOOSTS].async_cancel(msg["room_id"], "room deleted")
    hass.data[DATA_ROOM_PREHEAT].room_deleted(msg["room_id"])
    if (insights := hass.data.get(DATA_ROOM_INSIGHTS)) is not None:
        insights.room_deleted(msg["room_id"])
    await rooms.async_delete_room(msg["room_id"])
    get_library(hass).forget(schedule_library.room_key(msg["room_id"]))
    connection.send_result(msg["id"], {"ok": True})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "hive_local/rooms/set_target",
        vol.Required("temperature"): vol.All(vol.Coerce(float), vol.Range(4, 35)),
    }
    | ROOM
)
@access(CONTROL, room)
@websocket_api.async_response
@rooms_handler
async def ws_rooms_set_target(hass, connection, msg: dict[str, Any], rooms: RoomManager) -> None:
    boosts: RoomBoosts = hass.data[DATA_ROOM_BOOSTS]
    if boosts.get(msg["room_id"]) is not None:
        failed = await boosts.async_set_temperature(msg["room_id"], msg["temperature"])
    else:
        failed = await rooms.async_set_target(msg["room_id"], msg["temperature"])
    connection.send_result(msg["id"], {"failed": failed})


@websocket_api.websocket_command(
    {vol.Required("type"): "hive_local/rooms/mode", vol.Required("mode"): vol.In(["schedule", "manual", "off"])} | ROOM
)
@access(CONTROL, room)
@websocket_api.async_response
@rooms_handler
async def ws_rooms_mode(hass, connection, msg: dict[str, Any], rooms: RoomManager) -> None:
    """Schedule (the valves follow their own schedule), manual (they hold the target) or off (5 °C)."""
    if msg["mode"] == "schedule" and is_being_read(hass, ("room", msg["room_id"])):
        connection.send_error(msg["id"], "busy", STILL_READING)
        return
    failed = await rooms.async_set_mode(msg["room_id"], msg["mode"])
    connection.send_result(msg["id"], {"failed": failed})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "hive_local/rooms/boost",
        vol.Required("minutes"): vol.Coerce(int),
        vol.Required("temperature"): vol.Coerce(float),
    }
    | ROOM
)
@access(CONTROL, room)
@websocket_api.async_response
@rooms_handler
async def ws_rooms_boost(hass, connection, msg: dict[str, Any], rooms: RoomManager) -> None:
    failed = await hass.data[DATA_ROOM_BOOSTS].async_boost(msg["room_id"], msg["minutes"], msg["temperature"])
    connection.send_result(msg["id"], {"failed": failed})


@websocket_api.websocket_command({vol.Required("type"): "hive_local/rooms/cancel_boost"} | ROOM)
@access(CONTROL, room)
@websocket_api.async_response
@rooms_handler
async def ws_rooms_cancel_boost(hass, connection, msg: dict[str, Any], rooms: RoomManager) -> None:
    await hass.data[DATA_ROOM_BOOSTS].async_cancel(msg["room_id"])
    connection.send_result(msg["id"], {"ok": True})


@websocket_api.websocket_command({vol.Required("type"): "hive_local/rooms/back_to_schedule"} | ROOM)
@access(CONTROL, room)
@websocket_api.async_response
@rooms_handler
async def ws_rooms_back_to_schedule(hass, connection, msg: dict[str, Any], rooms: RoomManager) -> None:
    """A room boost ends, then the valves follow their own schedule (Manual / Off / Away)."""
    if is_being_read(hass, ("room", msg["room_id"])):
        connection.send_error(msg["id"], "busy", STILL_READING)
        return
    rooms._room(msg["room_id"])  # noqa: SLF001 - unknown room -> "invalid"
    await hass.data[DATA_ROOM_BOOSTS].async_cancel(msg["room_id"])
    failed = await rooms.async_set_mode(msg["room_id"], "schedule")
    connection.send_result(msg["id"], {"failed": failed})


@websocket_api.websocket_command({vol.Required("type"): "hive_local/rooms/schedule/get"} | ROOM)
@access(READ)
@websocket_api.async_response
@rooms_handler
async def ws_rooms_schedule_get(hass, connection, msg: dict[str, Any], rooms: RoomManager) -> None:
    with mark_reading(hass, ("room", msg["room_id"])):
        result = await valve_schedule.async_read_room(hass, rooms, msg["room_id"])
    key = schedule_library.room_key(msg["room_id"])
    # Only when no valve can be read (every one a Sonoff TRVZB that Zigbee2MQTT has no copy of):
    # a valve that answered, or failed to, isn't shown an old week. The panel says so likewise.
    pushed = bool(result["valves"]) and all(v.get("pushed_only") for v in result["valves"])
    if not result["schedule"] and pushed and (versions := get_library(hass).get(key)["versions"]):
        # Nothing read (a Sonoff TRVZB can't be asked, #62): the last schedule Hive Local sent.
        result |= {"schedule": versions[0]["schedule"], "complete": versions[0]["complete"]}
    else:
        get_library(hass).seen(key, result["schedule"], schedule_library.READ)
    hass.data[DATA_ROOM_PREHEAT].schedule_seen(msg["room_id"], result["schedule"])
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command(
    {vol.Required("type"): "hive_local/rooms/schedule/set", vol.Required("schedule"): dict} | ROOM
)
@access(CONTROL, room)
@websocket_api.async_response
@rooms_handler
async def ws_rooms_schedule_set(hass, connection, msg: dict[str, Any], rooms: RoomManager) -> None:
    if is_being_read(hass, ("room", msg["room_id"])):
        connection.send_error(msg["id"], "busy", STILL_READING)
        return
    result = await valve_schedule.async_write_room(hass, rooms, msg["room_id"], msg["schedule"])
    hass.data[DATA_ROOM_PREHEAT].schedule_seen(msg["room_id"], result["schedule"])
    # Only the days at least one valve took.
    if len(result["failed"]) < len(result["valves"]):
        get_library(hass).seen(schedule_library.room_key(msg["room_id"]), result["schedule"], schedule_library.WRITE)
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command(
    {
        vol.Required("type"): "hive_local/rooms/preheat",
        vol.Optional("enabled"): bool,
        vol.Optional("max_lead"): vol.All(vol.Coerce(int), vol.Range(PREHEAT_MAX_LEAD_MIN, PREHEAT_MAX_LEAD_MAX)),
        vol.Optional("stop"): bool,
    }
    | ROOM
)
@access(CONTROL, room)
@websocket_api.async_response
@rooms_handler
async def ws_rooms_preheat(hass, connection, msg: dict[str, Any], rooms: RoomManager) -> None:
    """Pre-heat a room (opt-in): its settings, or stop the one running now (skipping that change)."""
    preheat: RoomPreheat = hass.data[DATA_ROOM_PREHEAT]
    if msg.get("stop"):
        await preheat.async_stop(msg["room_id"])
    if "enabled" in msg or "max_lead" in msg:
        await preheat.async_set(msg["room_id"], enabled=msg.get("enabled"), max_lead=msg.get("max_lead"))
    connection.send_result(msg["id"], preheat.as_dict(msg["room_id"]))
