"""Websocket API used by the sidebar panel.

hive_local/devices                                  -> configured receivers + limits
hive_local/subscribe                                -> pushes {"status": {entry_id: {...}}} on every change
hive_local/get   {entry_id, channel}                -> {"schedule": {day: [...]}, "complete": bool}
hive_local/set   {entry_id, channel, schedule}
hive_local/mode  {entry_id, channel, mode, setpoint?}   mode = schedule | manual | off
hive_local/boost {entry_id, channel, minutes?, temperature?}
hive_local/cancel_boost {entry_id, channel}
hive_local/back_to_schedule {entry_id, channel}  a boost ends and Manual / Off go back to the schedule
hive_local/target {entry_id, temperature}  like turning the thermostat dial (heating)
hive_local/preheat {entry_id, channel?, enabled?, max_lead?}  pre-heat settings (heating only)
hive_local/demand {entry_id, channel?, enabled?, outside_schedule?, from_manual?}  rooms call for heat (heating only, through its switches)
hive_local/defaults {entry_id, channel, boost_minutes?, boost_temperature?, frost_temperature?} (through the number entities)
hive_local/settings                                -> {"outdoor_entity", "outdoor_candidates", "gas_meter", "gas_meter_candidates", "fit", "output_kw", "output_basis", "boiler_kw", "price_source", "fixed_price", "price_candidates", "energy_price", "price", "currency"} (house-wide)
hive_local/tidy | tidy/apply | tidy/undo      -> {receiver: [...], valves: [...], pending, undoable} (ZHA/Z2M duplicates)
hive_local/settings/set {outdoor_entity?, gas_meter?, boiler_kw?, price_source?: "energy"|"fixed"|entity_id|null, fixed_price?}
hive_local/stats {entry_id, channel, days: 1|7|30, offset?: periods back} -> heating time, cycles, modes, temperatures, outdoor temperature and the cost per hour of heating if set (from the recorder)
hive_local/holiday/set {until?, temperature?, entry_id?}  away until `until`, or until you're back without it (every receiver without entry_id; the rooms go Off too)
hive_local/holiday/cancel {entry_id?}               back to the previous modes now
Rooms are house-wide, so these don't take an entry_id:
hive_local/rooms/subscribe                         -> pushes {"receivers", "rooms"} on any room/valve/sensor/battery change
hive_local/rooms/candidates                        -> {"valves", "sensors", "windows", "receivers"} for the room editor
hive_local/rooms/valves                            -> {"valves": every Hive valve with state, battery, area, room and identify} for the Devices tab
hive_local/rooms/suggest                           -> {"rooms": a room per area with free Hive valves, "receivers"} for first-time setup
hive_local/rooms/identify {entity_id}              -> presses the valve's Identify button (it flashes its light)
hive_local/rooms/save {room_id?, name, valves, sensor?, receiver?, sensor_on_valves?, windows?, window_detection?}
hive_local/rooms/delete {room_id}
hive_local/rooms/set_target {room_id, temperature} -> {"failed": [valves that refused]} (while boosting: the boost's temperature)
hive_local/rooms/mode {room_id, mode: schedule|manual|off} -> {"failed": [...]} (as the room's climate entity)
hive_local/rooms/stats {room_id, days?, offset?}      -> like hive_local/stats, from the room's climate entity
hive_local/rooms/boost {room_id, minutes, temperature} -> {"failed": [...]} (the valves for a while, and the boiler)
hive_local/rooms/cancel_boost {room_id}            -> {"ok": true} (the valves' own targets back)
hive_local/rooms/back_to_schedule {room_id}        -> {"failed": [...]} (a boost ends, then the valves' own schedule)
hive_local/rooms/preheat {room_id, enabled?, max_lead?, stop?} -> the room's pre-heat (warm it up early for its valves' schedule)
Schedules on the room's valves (#5; valve_schedule.py):
hive_local/rooms/schedule/get {room_id}            -> {"schedule", "complete", "differs": [days the valves disagree on], "valves": [per valve: days, error, clock, schedule_mode], "limits"}
hive_local/rooms/schedule/set {room_id, schedule}  -> {"schedule", "commands", "valves": [per valve: commands, clock, error], "failed"}  (every valve, one command per day)
Schedule versions and profiles (#7; schedule_library.py), for a receiver channel {entry_id, channel} or a room {room_id}:
hive_local/schedules                    -> {"versions": [{id, at, source: read|write, schedule, complete}], "profiles": [{name, at, schedule}], "presets": [{name, description, schedule}] (built-in recommended weeks, never stored)}
hive_local/schedules/profile/save {name, schedule} -> the same, plus "replaced"
hive_local/schedules/profile/delete {name}         -> the same
"""

from __future__ import annotations

from collections import Counter
from collections.abc import Awaitable, Callable, Iterator
from contextlib import contextmanager
from datetime import datetime, timedelta
from functools import wraps
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.util import dt as dt_util
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.event import async_track_state_change_event

from .const import (
    PREHEAT_MAX_LEAD_MAX,
    PREHEAT_MAX_LEAD_MIN,
    BOOST_MIN_TEMP,
    FROST_MAX,
    FROST_MIN,
    CHANNEL_HEAT,
    CHANNEL_WATER,
    CONF_TRANSPORT,
    CONF_Z2M_MODEL,
    DOMAIN,
    HEAT_MAX,
    HEAT_MIN,
    MAX_TRANSITIONS,
    SIGNAL_STATUS,
    TRANSPORT_Z2M,
    WATER_OFF,
    WATER_ON,
)
from .data import HiveConfigEntry
from . import valve_schedule
from .room_manager import DATA_ROOMS, SIGNAL_ROOMS, RoomManager
from .valve_sensor_controller import SIGNAL_VALVE_SENSORS
from .settings import DATA_SETTINGS, HouseSettings, SettingsError
from .schedule import ScheduleError, split_rewrite, validate
from . import schedule_library
from .schedule_library_store import DATA_SCHEDULE_LIBRARY, ScheduleLibrary
from .history import async_outdoor, async_samples, channel_entity_id
from .room_boost_controller import DATA_ROOM_BOOSTS, RoomBoosts
from .room_preheat_controller import DATA_ROOM_PREHEAT, RoomPreheat
from .stats import summarise
from .tidy import DATA_TIDY
from .z2m import BOOST_MAX_MINUTES, MODE_MANUAL, MODE_OFF, MODE_SCHEDULE

CHANNEL = {vol.Optional("channel", default=CHANNEL_HEAT): vol.In([CHANNEL_HEAT, CHANNEL_WATER])}
ENTRY = {vol.Required("entry_id"): str}


@callback
def async_register(hass: HomeAssistant) -> None:
    for command in (
        ws_devices,
        ws_subscribe,
        ws_get,
        ws_set,
        ws_mode,
        ws_boost,
        ws_cancel_boost,
        ws_back_to_schedule,
        ws_target,
        ws_preheat,
        ws_demand,
        ws_defaults,
        ws_settings,
        ws_settings_set,
        ws_tidy,
        ws_tidy_apply,
        ws_tidy_undo,
        ws_holiday_set,
        ws_holiday_cancel,
        ws_stats,
        ws_rooms_subscribe,
        ws_rooms_candidates,
        ws_rooms_valves,
        ws_rooms_suggest,
        ws_rooms_identify,
        ws_rooms_save,
        ws_rooms_delete,
        ws_rooms_set_target,
        ws_rooms_boost,
        ws_rooms_stats,
        ws_rooms_mode,
        ws_rooms_cancel_boost,
        ws_rooms_back_to_schedule,
        ws_rooms_preheat,
        ws_rooms_schedule_get,
        ws_rooms_schedule_set,
        ws_schedules,
        ws_schedules_profile_save,
        ws_schedules_profile_delete,
    ):
        websocket_api.async_register_command(hass, command)


# Schedules being read now, by ("receiver", entry_id, channel) or ("room", room_id): a write
# (or a valve schedule-mode change) waits until the read is over, so it can't cross it.
DATA_READING = f"{DOMAIN}_schedule_reading"
STILL_READING = "Still reading the schedule. Save once it's finished."


@contextmanager
def _reading(hass: HomeAssistant, key: tuple[str, ...]) -> Iterator[None]:
    reading: Counter[tuple[str, ...]] = hass.data.setdefault(DATA_READING, Counter())
    reading[key] += 1
    try:
        yield
    finally:
        reading[key] -= 1
        if reading[key] <= 0:
            del reading[key]


def _being_read(hass: HomeAssistant, key: tuple[str, ...]) -> bool:
    return hass.data.get(DATA_READING, Counter())[key] > 0


def _entries(hass: HomeAssistant) -> list[HiveConfigEntry]:
    return hass.config_entries.async_loaded_entries(DOMAIN)


def _with_entry(
    func: Callable[[HomeAssistant, Any, dict[str, Any], HiveConfigEntry], Awaitable[None]],
):
    """Look up msg["entry_id"] and turn ScheduleError/ValueError into websocket errors."""

    @wraps(func)
    async def wrapper(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
        entry = next((e for e in _entries(hass) if e.entry_id == msg["entry_id"]), None)
        if entry is None:
            connection.send_error(msg["id"], "not_found", "Unknown receiver")
            return
        try:
            await func(hass, connection, msg, entry)
        except (ScheduleError, ValueError) as err:
            connection.send_error(msg["id"], "invalid", str(err))

    return wrapper


def _status(hass: HomeAssistant) -> dict[str, Any]:
    out = {}
    for entry in _entries(hass):
        data = entry.runtime_data
        out[entry.entry_id] = {
            channel: {
                "status": data.transport.status(channel),
                "boost_minutes": data.boost_defaults(channel).minutes,
                "boost_temperature": data.boost_defaults(channel).temperature,
                "frost_temperature": data.boost_defaults(channel).frost,
                **({"preheat": data.preheat.as_dict(), "demand": data.demand.as_dict()} if channel == CHANNEL_HEAT else {}),
                "holiday": data.holiday.as_dict(channel),
            }
            for channel in data.transport.channels
        }
    return out


@websocket_api.websocket_command({vol.Required("type"): "hive_local/devices"})
@callback
def ws_devices(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
    connection.send_result(
        msg["id"],
        {
            "devices": [
                {
                    "entry_id": e.entry_id,
                    "name": e.title,
                    "model": e.data.get(CONF_Z2M_MODEL),
                    "transport": e.data.get(CONF_TRANSPORT, TRANSPORT_Z2M),
                    "channels": list(e.runtime_data.transport.channels),
                }
                for e in _entries(hass)
            ],
            "limits": {
                "max_transitions": MAX_TRANSITIONS,
                "heat_min": HEAT_MIN,
                "heat_max": HEAT_MAX,
                "boost_min_temp": BOOST_MIN_TEMP,
                "boost_max_minutes": BOOST_MAX_MINUTES,
                "water_on": WATER_ON,
                "water_off": WATER_OFF,
            },
        },
    )


@websocket_api.websocket_command({vol.Required("type"): "hive_local/subscribe"})
@callback
def ws_subscribe(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
    @callback
    def _send() -> None:
        connection.send_message(
            websocket_api.event_message(msg["id"], {"status": _status(hass)})
        )

    connection.subscriptions[msg["id"]] = async_dispatcher_connect(hass, SIGNAL_STATUS, _send)
    connection.send_result(msg["id"])
    _send()


@websocket_api.websocket_command({vol.Required("type"): "hive_local/get"} | ENTRY | CHANNEL)
@websocket_api.async_response
@_with_entry
async def ws_get(hass: HomeAssistant, connection, msg: dict[str, Any], entry: HiveConfigEntry) -> None:
    with _reading(hass, ("receiver", entry.entry_id, msg["channel"])):
        schedule, complete = await entry.runtime_data.transport.async_read(msg["channel"])
    # Hot water days written before 0.11.2 (22 / 1, not Hive's 99 / 0): the panel offers to save them again.
    schedule, rewrite = split_rewrite(schedule)
    entry.runtime_data.preheat.schedule_seen(msg["channel"], schedule)
    _library(hass).seen(schedule_library.receiver_key(entry.entry_id, msg["channel"]), schedule, schedule_library.READ)
    connection.send_result(msg["id"], {"schedule": schedule, "complete": complete, "rewrite": rewrite})


@websocket_api.websocket_command(
    {vol.Required("type"): "hive_local/set", vol.Required("schedule"): dict} | ENTRY | CHANNEL
)
@websocket_api.async_response
@_with_entry
async def ws_set(hass: HomeAssistant, connection, msg: dict[str, Any], entry: HiveConfigEntry) -> None:
    if _being_read(hass, ("receiver", entry.entry_id, msg["channel"])):
        connection.send_error(msg["id"], "busy", STILL_READING)
        return
    clean = validate(
        msg["schedule"],
        max_transitions=MAX_TRANSITIONS,
        min_setpoint=HEAT_MIN,
        max_setpoint=HEAT_MAX,
    )
    commands = await entry.runtime_data.transport.async_write(msg["channel"], clean)
    entry.runtime_data.preheat.schedule_seen(msg["channel"], clean)
    _library(hass).seen(schedule_library.receiver_key(entry.entry_id, msg["channel"]), clean, schedule_library.WRITE)
    connection.send_result(msg["id"], {"commands": commands, "schedule": clean})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "hive_local/mode",
        vol.Required("mode"): vol.In([MODE_SCHEDULE, MODE_MANUAL, MODE_OFF]),
        vol.Optional("setpoint"): vol.All(vol.Coerce(float), vol.Range(BOOST_MIN_TEMP, HEAT_MAX)),
    }
    | ENTRY
    | CHANNEL
)
@websocket_api.async_response
@_with_entry
async def ws_mode(hass: HomeAssistant, connection, msg: dict[str, Any], entry: HiveConfigEntry) -> None:
    await entry.runtime_data.async_set_mode(msg["channel"], msg["mode"], msg.get("setpoint"))
    connection.send_result(msg["id"], {"ok": True})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "hive_local/boost",
        vol.Optional("minutes"): vol.All(vol.Coerce(int), vol.Range(1, BOOST_MAX_MINUTES)),
        vol.Optional("temperature"): vol.All(vol.Coerce(float), vol.Range(BOOST_MIN_TEMP, HEAT_MAX)),
    }
    | ENTRY
    | CHANNEL
)
@websocket_api.async_response
@_with_entry
async def ws_boost(hass: HomeAssistant, connection, msg: dict[str, Any], entry: HiveConfigEntry) -> None:
    await entry.runtime_data.async_boost(msg["channel"], msg.get("minutes"), msg.get("temperature"))
    connection.send_result(msg["id"], {"ok": True})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "hive_local/target",
        vol.Required("temperature"): vol.All(vol.Coerce(float), vol.Range(BOOST_MIN_TEMP, HEAT_MAX)),
    }
    | ENTRY
    | CHANNEL
)
@websocket_api.async_response
@_with_entry
async def ws_target(hass: HomeAssistant, connection, msg: dict[str, Any], entry: HiveConfigEntry) -> None:
    await entry.runtime_data.async_set_target(msg["channel"], msg["temperature"])
    connection.send_result(msg["id"], {"ok": True})


@websocket_api.websocket_command({vol.Required("type"): "hive_local/cancel_boost"} | ENTRY | CHANNEL)
@websocket_api.async_response
@_with_entry
async def ws_cancel_boost(hass: HomeAssistant, connection, msg: dict[str, Any], entry: HiveConfigEntry) -> None:
    await entry.runtime_data.async_cancel_boost(msg["channel"])
    connection.send_result(msg["id"], {"ok": True})


@websocket_api.websocket_command({vol.Required("type"): "hive_local/back_to_schedule"} | ENTRY | CHANNEL)
@websocket_api.async_response
@_with_entry
async def ws_back_to_schedule(hass: HomeAssistant, connection, msg: dict[str, Any], entry: HiveConfigEntry) -> None:
    await entry.runtime_data.async_back_to_schedule(msg["channel"])
    connection.send_result(msg["id"], {"ok": True})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "hive_local/preheat",
        vol.Optional("enabled"): bool,
        vol.Optional("max_lead"): vol.All(vol.Coerce(int), vol.Range(PREHEAT_MAX_LEAD_MIN, PREHEAT_MAX_LEAD_MAX)),
    }
    | ENTRY
    | CHANNEL  # the panel sends a channel with every command; pre-heat is heating only
)
@websocket_api.async_response
@_with_entry
async def ws_preheat(hass: HomeAssistant, connection, msg: dict[str, Any], entry: HiveConfigEntry) -> None:
    """Change pre-heat settings through its switch and number, so they're restored after a restart."""
    if msg["channel"] != CHANNEL_HEAT or not entry.runtime_data.preheat.available:
        raise ScheduleError("This receiver has no heating")
    registry = er.async_get(hass)
    if "enabled" in msg:
        entity_id = registry.async_get_entity_id("switch", DOMAIN, f"{entry.entry_id}_{CHANNEL_HEAT}_preheat")
        if entity_id is None:
            raise ScheduleError("The pre-heat switch is missing")
        await hass.services.async_call(
            "switch", "turn_on" if msg["enabled"] else "turn_off", {"entity_id": entity_id}, blocking=True
        )
    if "max_lead" in msg:
        entity_id = registry.async_get_entity_id("number", DOMAIN, f"{entry.entry_id}_{CHANNEL_HEAT}_preheat_max_lead")
        if entity_id is None:
            raise ScheduleError("The pre-heat limit is missing")
        await hass.services.async_call(
            "number", "set_value", {"entity_id": entity_id, "value": msg["max_lead"]}, blocking=True
        )
    connection.send_result(msg["id"], entry.runtime_data.preheat.as_dict())


DEMAND_SWITCHES = {
    "enabled": "room_demand",
    "outside_schedule": "room_demand_outside_schedule",
    "from_manual": "room_demand_from_manual",
}


@websocket_api.websocket_command(
    {
        vol.Required("type"): "hive_local/demand",
        vol.Optional("enabled"): bool,
        vol.Optional("outside_schedule"): bool,
        vol.Optional("from_manual"): bool,
    }
    | ENTRY
    | CHANNEL
)
@websocket_api.async_response
@_with_entry
async def ws_demand(hass: HomeAssistant, connection, msg: dict[str, Any], entry: HiveConfigEntry) -> None:
    """Rooms call for heat: change its switches, so the settings are restored after a restart."""
    if msg["channel"] != CHANNEL_HEAT or not entry.runtime_data.demand.available:
        raise ScheduleError("This receiver has no heating")
    registry = er.async_get(hass)
    for field, key in DEMAND_SWITCHES.items():
        if field not in msg:
            continue
        entity_id = registry.async_get_entity_id("switch", DOMAIN, f"{entry.entry_id}_{CHANNEL_HEAT}_{key}")
        if entity_id is None:
            raise ScheduleError("The rooms' switch is missing")
        await hass.services.async_call(
            "switch", "turn_on" if msg[field] else "turn_off", {"entity_id": entity_id}, blocking=True
        )
    connection.send_result(msg["id"], entry.runtime_data.demand.as_dict())


# The Settings tab's boost and frost fields -> our number entities (so they're restored).
DEFAULTS = {
    "boost_minutes": "boost_minutes",
    "boost_temperature": "boost_temperature",
    "frost_temperature": "frost_temperature",
}


@websocket_api.websocket_command(
    {
        vol.Required("type"): "hive_local/defaults",
        vol.Optional("boost_minutes"): vol.All(vol.Coerce(int), vol.Range(1, BOOST_MAX_MINUTES)),
        vol.Optional("boost_temperature"): vol.All(vol.Coerce(float), vol.Range(BOOST_MIN_TEMP, HEAT_MAX)),
        vol.Optional("frost_temperature"): vol.All(vol.Coerce(float), vol.Range(FROST_MIN, FROST_MAX)),
    }
    | ENTRY
    | CHANNEL
)
@websocket_api.async_response
@_with_entry
async def ws_defaults(hass: HomeAssistant, connection, msg: dict[str, Any], entry: HiveConfigEntry) -> None:
    """Change a channel's boost defaults or frost protection through its number entities."""
    registry = er.async_get(hass)
    for field, key in DEFAULTS.items():
        if field not in msg:
            continue
        entity_id = registry.async_get_entity_id("number", DOMAIN, f"{entry.entry_id}_{msg['channel']}_{key}")
        if entity_id is None:
            raise ScheduleError("That setting isn't available on this channel")
        await hass.services.async_call("number", "set_value", {"entity_id": entity_id, "value": msg[field]}, blocking=True)
    d = entry.runtime_data.boost_defaults(msg["channel"])
    connection.send_result(msg["id"], {"boost_minutes": d.minutes, "boost_temperature": d.temperature, "frost_temperature": d.frost})


@websocket_api.websocket_command({vol.Required("type"): "hive_local/settings"})
@websocket_api.async_response
async def ws_settings(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
    connection.send_result(msg["id"], await hass.data[DATA_SETTINGS].async_as_dict())


@websocket_api.websocket_command({vol.Required("type"): "hive_local/tidy"})
@callback
def ws_tidy(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
    """The ZHA / Z2M entities Hive Local's replace, and whether they're tidied away."""
    connection.send_result(msg["id"], hass.data[DATA_TIDY].status())


@websocket_api.websocket_command({vol.Required("type"): "hive_local/tidy/apply"})
@websocket_api.async_response
async def ws_tidy_apply(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
    connection.send_result(msg["id"], await hass.data[DATA_TIDY].async_apply())


@websocket_api.websocket_command({vol.Required("type"): "hive_local/tidy/undo"})
@websocket_api.async_response
async def ws_tidy_undo(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
    connection.send_result(msg["id"], await hass.data[DATA_TIDY].async_undo())


@websocket_api.websocket_command(
    {
        vol.Required("type"): "hive_local/settings/set",
        vol.Optional("outdoor_entity"): vol.Any(str, None),
        vol.Optional("boiler_kw"): vol.Any(vol.Coerce(float), None),
        vol.Optional("price_source"): vol.Any(str, None),
        vol.Optional("fixed_price"): vol.Any(vol.Coerce(float), None),
        vol.Optional("gas_meter"): vol.Any(str, None),
        vol.Optional("onboarded"): bool,
    }
)
@websocket_api.async_response
async def ws_settings_set(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
    settings: HouseSettings = hass.data[DATA_SETTINGS]
    try:
        if "onboarded" in msg:
            await settings.async_set_onboarded(msg["onboarded"])
        if "outdoor_entity" in msg:
            await settings.async_set_outdoor(msg["outdoor_entity"])
        if "gas_meter" in msg:
            await settings.async_set_gas_meter(msg["gas_meter"])
        if "boiler_kw" in msg:
            await settings.async_set_boiler_kw(msg["boiler_kw"])
        if "price_source" in msg or "fixed_price" in msg:
            await settings.async_set_price(msg.get("price_source", settings.price_source), msg.get("fixed_price"))
    except SettingsError as err:
        connection.send_error(msg["id"], "invalid", str(err))
        return
    connection.send_result(msg["id"], await settings.async_as_dict())


def _holiday_entries(hass: HomeAssistant, msg: dict[str, Any]) -> list[HiveConfigEntry]:
    entries = _entries(hass)
    if entry_id := msg.get("entry_id"):
        entries = [e for e in entries if e.entry_id == entry_id]
    if not entries:
        raise ScheduleError("Unknown receiver")
    return entries


@websocket_api.websocket_command(
    {
        vol.Required("type"): "hive_local/holiday/set",
        vol.Optional("until"): vol.Any(str, None),  # none: until you're back (the Away toggle)
        vol.Optional("temperature"): vol.All(vol.Coerce(float), vol.Range(BOOST_MIN_TEMP, HEAT_MAX)),
        vol.Optional("entry_id"): str,
        vol.Optional("channel"): str,  # ignored: a holiday covers the whole receiver
    }
)
@websocket_api.async_response
async def ws_holiday_set(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
    until = None
    if msg.get("until"):
        until = dt_util.parse_datetime(msg["until"])
        if until is None:
            connection.send_error(msg["id"], "invalid", "Not a date and time")
            return
        if until.tzinfo is None:
            until = until.replace(tzinfo=dt_util.get_default_time_zone())
    try:
        for entry in _holiday_entries(hass, msg):
            await entry.runtime_data.async_set_holiday(until, msg.get("temperature"))
    except ScheduleError as err:
        connection.send_error(msg["id"], "invalid", str(err))
        return
    connection.send_result(msg["id"], {"ok": True})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "hive_local/holiday/cancel",
        vol.Optional("entry_id"): str,
        vol.Optional("channel"): str,
    }
)
@websocket_api.async_response
async def ws_holiday_cancel(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
    try:
        for entry in _holiday_entries(hass, msg):
            await entry.runtime_data.holiday.async_cancel()
    except ScheduleError as err:
        connection.send_error(msg["id"], "invalid", str(err))
        return
    connection.send_result(msg["id"], {"ok": True})


ROOM = {vol.Required("room_id"): str}


def _rooms_handler(func: Callable[[HomeAssistant, Any, dict[str, Any], RoomManager], Awaitable[None]]):
    """Find the house-wide RoomManager; RoomError (a ValueError) -> "invalid"."""

    @wraps(func)
    async def wrapper(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
        try:
            await func(hass, connection, msg, hass.data[DATA_ROOMS])
        except ValueError as err:
            connection.send_error(msg["id"], "invalid", str(err))

    return wrapper


@websocket_api.websocket_command({vol.Required("type"): "hive_local/rooms/subscribe"})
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
@websocket_api.async_response
@_rooms_handler
async def ws_rooms_candidates(hass, connection, msg: dict[str, Any], rooms: RoomManager) -> None:
    connection.send_result(msg["id"], rooms.candidates())


@websocket_api.websocket_command({vol.Required("type"): "hive_local/rooms/suggest"})
@websocket_api.async_response
@_rooms_handler
async def ws_rooms_suggest(hass, connection, msg: dict[str, Any], rooms: RoomManager) -> None:
    connection.send_result(msg["id"], {"rooms": rooms.suggestions(), "receivers": rooms.receivers()})


@websocket_api.websocket_command({vol.Required("type"): "hive_local/rooms/identify", vol.Required("entity_id"): str})
@websocket_api.async_response
@_rooms_handler
async def ws_rooms_identify(hass, connection, msg: dict[str, Any], rooms: RoomManager) -> None:
    await rooms.async_identify(msg["entity_id"])
    connection.send_result(msg["id"], {"ok": True})


@websocket_api.websocket_command({vol.Required("type"): "hive_local/rooms/valves"})
@websocket_api.async_response
@_rooms_handler
async def ws_rooms_valves(hass, connection, msg: dict[str, Any], rooms: RoomManager) -> None:
    connection.send_result(msg["id"], {"valves": rooms.valves()})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "hive_local/rooms/save",
        vol.Optional("room_id"): str,
        vol.Required("name"): str,
        vol.Required("valves"): [str],
        vol.Optional("sensor"): vol.Any(str, None),
        vol.Optional("receiver"): vol.Any(str, None),
        vol.Optional("sensor_on_valves"): bool,
        vol.Optional("windows"): [str],
        vol.Optional("window_detection"): bool,
    }
)
@websocket_api.async_response
@_rooms_handler
async def ws_rooms_save(hass, connection, msg: dict[str, Any], rooms: RoomManager) -> None:
    room = await rooms.async_save_room(
        {k: msg.get(k) for k in ("name", "valves", "sensor", "receiver", "sensor_on_valves", "windows", "window_detection")},
        msg.get("room_id"),
    )
    connection.send_result(msg["id"], {"room": room})


@websocket_api.websocket_command({vol.Required("type"): "hive_local/rooms/delete"} | ROOM)
@websocket_api.async_response
@_rooms_handler
async def ws_rooms_delete(hass, connection, msg: dict[str, Any], rooms: RoomManager) -> None:
    await hass.data[DATA_ROOM_BOOSTS].async_cancel(msg["room_id"], "room deleted")
    hass.data[DATA_ROOM_PREHEAT].room_deleted(msg["room_id"])
    await rooms.async_delete_room(msg["room_id"])
    _library(hass).forget(schedule_library.room_key(msg["room_id"]))
    connection.send_result(msg["id"], {"ok": True})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "hive_local/rooms/set_target",
        vol.Required("temperature"): vol.All(vol.Coerce(float), vol.Range(4, 35)),
    }
    | ROOM
)
@websocket_api.async_response
@_rooms_handler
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
@websocket_api.async_response
@_rooms_handler
async def ws_rooms_mode(hass, connection, msg: dict[str, Any], rooms: RoomManager) -> None:
    """Schedule (the valves follow their own schedule), manual (they hold the target) or off (5 °C)."""
    if msg["mode"] == "schedule" and _being_read(hass, ("room", msg["room_id"])):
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
@websocket_api.async_response
@_rooms_handler
async def ws_rooms_boost(hass, connection, msg: dict[str, Any], rooms: RoomManager) -> None:
    failed = await hass.data[DATA_ROOM_BOOSTS].async_boost(msg["room_id"], msg["minutes"], msg["temperature"])
    connection.send_result(msg["id"], {"failed": failed})


@websocket_api.websocket_command({vol.Required("type"): "hive_local/rooms/cancel_boost"} | ROOM)
@websocket_api.async_response
@_rooms_handler
async def ws_rooms_cancel_boost(hass, connection, msg: dict[str, Any], rooms: RoomManager) -> None:
    await hass.data[DATA_ROOM_BOOSTS].async_cancel(msg["room_id"])
    connection.send_result(msg["id"], {"ok": True})


@websocket_api.websocket_command({vol.Required("type"): "hive_local/rooms/back_to_schedule"} | ROOM)
@websocket_api.async_response
@_rooms_handler
async def ws_rooms_back_to_schedule(hass, connection, msg: dict[str, Any], rooms: RoomManager) -> None:
    """A room boost ends, then the valves follow their own schedule (Manual / Off / Away)."""
    if _being_read(hass, ("room", msg["room_id"])):
        connection.send_error(msg["id"], "busy", STILL_READING)
        return
    rooms._room(msg["room_id"])  # noqa: SLF001 - unknown room -> "invalid"
    await hass.data[DATA_ROOM_BOOSTS].async_cancel(msg["room_id"])
    failed = await rooms.async_set_mode(msg["room_id"], "schedule")
    connection.send_result(msg["id"], {"failed": failed})


@websocket_api.websocket_command({vol.Required("type"): "hive_local/rooms/schedule/get"} | ROOM)
@websocket_api.async_response
@_rooms_handler
async def ws_rooms_schedule_get(hass, connection, msg: dict[str, Any], rooms: RoomManager) -> None:
    with _reading(hass, ("room", msg["room_id"])):
        result = await valve_schedule.async_read_room(hass, rooms, msg["room_id"])
    key = schedule_library.room_key(msg["room_id"])
    # Only when no valve can be read (every one a Sonoff TRVZB that Zigbee2MQTT has no copy of):
    # a valve that answered, or failed to, isn't shown an old week. The panel says so likewise.
    pushed = bool(result["valves"]) and all(v.get("pushed_only") for v in result["valves"])
    if not result["schedule"] and pushed and (versions := _library(hass).get(key)["versions"]):
        # Nothing read (a Sonoff TRVZB can't be asked, #62): the last schedule Hive Local sent.
        result |= {"schedule": versions[0]["schedule"], "complete": versions[0]["complete"]}
    else:
        _library(hass).seen(key, result["schedule"], schedule_library.READ)
    hass.data[DATA_ROOM_PREHEAT].schedule_seen(msg["room_id"], result["schedule"])
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command(
    {vol.Required("type"): "hive_local/rooms/schedule/set", vol.Required("schedule"): dict} | ROOM
)
@websocket_api.async_response
@_rooms_handler
async def ws_rooms_schedule_set(hass, connection, msg: dict[str, Any], rooms: RoomManager) -> None:
    if _being_read(hass, ("room", msg["room_id"])):
        connection.send_error(msg["id"], "busy", STILL_READING)
        return
    result = await valve_schedule.async_write_room(hass, rooms, msg["room_id"], msg["schedule"])
    hass.data[DATA_ROOM_PREHEAT].schedule_seen(msg["room_id"], result["schedule"])
    # Only the days at least one valve took.
    if len(result["failed"]) < len(result["valves"]):
        _library(hass).seen(schedule_library.room_key(msg["room_id"]), result["schedule"], schedule_library.WRITE)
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
@websocket_api.async_response
@_rooms_handler
async def ws_rooms_preheat(hass, connection, msg: dict[str, Any], rooms: RoomManager) -> None:
    """Pre-heat a room (opt-in): its settings, or stop the one running now (skipping that change)."""
    preheat: RoomPreheat = hass.data[DATA_ROOM_PREHEAT]
    if msg.get("stop"):
        await preheat.async_stop(msg["room_id"])
    if "enabled" in msg or "max_lead" in msg:
        await preheat.async_set(msg["room_id"], enabled=msg.get("enabled"), max_lead=msg.get("max_lead"))
    connection.send_result(msg["id"], preheat.as_dict(msg["room_id"]))


def _library(hass: HomeAssistant) -> ScheduleLibrary:
    return hass.data[DATA_SCHEDULE_LIBRARY]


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
        elif any(e.entry_id == msg.get("entry_id") for e in _entries(hass)):
            key = schedule_library.receiver_key(msg["entry_id"], msg["channel"])
        else:
            connection.send_error(msg["id"], "not_found", "Unknown receiver")
            return
        try:
            func(hass, connection, msg, _library(hass), key)
        except (ScheduleError, ValueError) as err:
            connection.send_error(msg["id"], "invalid", str(err))

    return wrapper


@websocket_api.websocket_command({vol.Required("type"): "hive_local/schedules"} | WHICH)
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
@websocket_api.async_response
@_library_handler
def ws_schedules_profile_delete(hass, connection, msg: dict[str, Any], library: ScheduleLibrary, key: str) -> None:
    library.delete_profile(key, msg["name"])
    connection.send_result(msg["id"], library.get(key))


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
@websocket_api.async_response
@_with_entry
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
    connection.send_result(msg["id"], await _async_stats(hass, entity_id, CHANNEL_HEAT, msg["days"], msg["offset"], cost=False))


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
