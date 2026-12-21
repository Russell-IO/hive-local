"""A receiver's commands: its status, schedule, modes, boosts and per-channel settings."""

from __future__ import annotations

from typing import Any

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.dispatcher import async_dispatcher_connect

from ..const import (
    BOOST_MIN_TEMP,
    CHANNEL_HEAT,
    CONF_TRANSPORT,
    CONF_Z2M_MODEL,
    DOMAIN,
    EARLY_STOP_MAX_LEAD_MAX,
    EARLY_STOP_MAX_LEAD_MIN,
    FROST_MAX,
    FROST_MIN,
    HEAT_MAX,
    HEAT_MIN,
    MAX_TRANSITIONS,
    PREHEAT_MAX_LEAD_MAX,
    PREHEAT_MAX_LEAD_MIN,
    SIGNAL_STATUS,
    TRANSPORT_Z2M,
    WATER_OFF,
    WATER_ON,
)
from ..data import HiveConfigEntry
from ..protocol.z2m import BOOST_MAX_MINUTES, MODE_MANUAL, MODE_OFF, MODE_SCHEDULE
from ..schedules import schedule_library
from ..schedules.schedule import ScheduleError, split_rewrite, validate
from .access import CONTROL, READ, access, as_dict, receiver_channel, receiver_settings
from .common import CHANNEL, ENTRY, STILL_READING, get_library, is_being_read, loaded_entries, mark_reading, with_entry

# The pre-heat settings' switches and numbers (hive_local/preheat goes through them).
PREHEAT_ENTITIES = receiver_settings(
    ("switch", "preheat"), ("number", "preheat_max_lead"), ("switch", "early_stop"), ("number", "early_stop_max_lead")
)


def _status(hass: HomeAssistant) -> dict[str, Any]:
    out = {}
    for entry in loaded_entries(hass):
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
@access(READ)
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
                for e in loaded_entries(hass)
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
            # What this user may do (#130): the panel hides what it can't.
            "access": as_dict(hass, connection.user),
        },
    )


@websocket_api.websocket_command({vol.Required("type"): "hive_local/subscribe"})
@access(READ)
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
@access(READ)
@websocket_api.async_response
@with_entry
async def ws_get(hass: HomeAssistant, connection, msg: dict[str, Any], entry: HiveConfigEntry) -> None:
    with mark_reading(hass, ("receiver", entry.entry_id, msg["channel"])):
        schedule, complete = await entry.runtime_data.transport.async_read(msg["channel"])
    # Hot water days written before 0.11.2 (22 / 1, not Hive's 99 / 0): the panel offers to save them again.
    schedule, rewrite = split_rewrite(schedule)
    entry.runtime_data.preheat.schedule_seen(msg["channel"], schedule)
    get_library(hass).seen(schedule_library.receiver_key(entry.entry_id, msg["channel"]), schedule, schedule_library.READ)
    connection.send_result(msg["id"], {"schedule": schedule, "complete": complete, "rewrite": rewrite})


@websocket_api.websocket_command(
    {vol.Required("type"): "hive_local/set", vol.Required("schedule"): dict} | ENTRY | CHANNEL
)
@access(CONTROL, receiver_channel)
@websocket_api.async_response
@with_entry
async def ws_set(hass: HomeAssistant, connection, msg: dict[str, Any], entry: HiveConfigEntry) -> None:
    if is_being_read(hass, ("receiver", entry.entry_id, msg["channel"])):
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
    get_library(hass).seen(schedule_library.receiver_key(entry.entry_id, msg["channel"]), clean, schedule_library.WRITE)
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
@access(CONTROL, receiver_channel)
@websocket_api.async_response
@with_entry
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
@access(CONTROL, receiver_channel)
@websocket_api.async_response
@with_entry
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
@access(CONTROL, receiver_channel)
@websocket_api.async_response
@with_entry
async def ws_target(hass: HomeAssistant, connection, msg: dict[str, Any], entry: HiveConfigEntry) -> None:
    await entry.runtime_data.async_set_target(msg["channel"], msg["temperature"])
    connection.send_result(msg["id"], {"ok": True})


@websocket_api.websocket_command({vol.Required("type"): "hive_local/cancel_boost"} | ENTRY | CHANNEL)
@access(CONTROL, receiver_channel)
@websocket_api.async_response
@with_entry
async def ws_cancel_boost(hass: HomeAssistant, connection, msg: dict[str, Any], entry: HiveConfigEntry) -> None:
    await entry.runtime_data.async_cancel_boost(msg["channel"])
    connection.send_result(msg["id"], {"ok": True})


@websocket_api.websocket_command({vol.Required("type"): "hive_local/back_to_schedule"} | ENTRY | CHANNEL)
@access(CONTROL, receiver_channel)
@websocket_api.async_response
@with_entry
async def ws_back_to_schedule(hass: HomeAssistant, connection, msg: dict[str, Any], entry: HiveConfigEntry) -> None:
    await entry.runtime_data.async_back_to_schedule(msg["channel"])
    connection.send_result(msg["id"], {"ok": True})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "hive_local/preheat",
        vol.Optional("enabled"): bool,
        vol.Optional("max_lead"): vol.All(vol.Coerce(int), vol.Range(PREHEAT_MAX_LEAD_MIN, PREHEAT_MAX_LEAD_MAX)),
        vol.Optional("early_stop"): bool,
        vol.Optional("early_stop_max_lead"): vol.All(
            vol.Coerce(int), vol.Range(EARLY_STOP_MAX_LEAD_MIN, EARLY_STOP_MAX_LEAD_MAX)
        ),
    }
    | ENTRY
    | CHANNEL  # the panel sends a channel with every command; pre-heat is heating only
)
@access(CONTROL, PREHEAT_ENTITIES)
@websocket_api.async_response
@with_entry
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
            "switch", "turn_on" if msg["enabled"] else "turn_off", {"entity_id": entity_id}, blocking=True, context=connection.context(msg)
        )
    if "max_lead" in msg:
        entity_id = registry.async_get_entity_id("number", DOMAIN, f"{entry.entry_id}_{CHANNEL_HEAT}_preheat_max_lead")
        if entity_id is None:
            raise ScheduleError("The pre-heat limit is missing")
        await hass.services.async_call(
            "number", "set_value", {"entity_id": entity_id, "value": msg["max_lead"]}, blocking=True, context=connection.context(msg)
        )
    if "early_stop" in msg:
        entity_id = registry.async_get_entity_id("switch", DOMAIN, f"{entry.entry_id}_{CHANNEL_HEAT}_early_stop")
        if entity_id is None:
            raise ScheduleError("The early stop switch is missing")
        await hass.services.async_call(
            "switch", "turn_on" if msg["early_stop"] else "turn_off", {"entity_id": entity_id}, blocking=True, context=connection.context(msg)
        )
    if "early_stop_max_lead" in msg:
        entity_id = registry.async_get_entity_id("number", DOMAIN, f"{entry.entry_id}_{CHANNEL_HEAT}_early_stop_max_lead")
        if entity_id is None:
            raise ScheduleError("The early stop limit is missing")
        await hass.services.async_call(
            "number", "set_value", {"entity_id": entity_id, "value": msg["early_stop_max_lead"]}, blocking=True, context=connection.context(msg)
        )
    connection.send_result(msg["id"], entry.runtime_data.preheat.as_dict())


DEMAND_SWITCHES = {
    "enabled": "room_demand",
    "outside_schedule": "room_demand_outside_schedule",
    "from_manual": "room_demand_from_manual",
}
DEMAND_ENTITIES = receiver_settings(*(("switch", key) for key in DEMAND_SWITCHES.values()))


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
@access(CONTROL, DEMAND_ENTITIES)
@websocket_api.async_response
@with_entry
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
            "switch", "turn_on" if msg[field] else "turn_off", {"entity_id": entity_id}, blocking=True, context=connection.context(msg)
        )
    connection.send_result(msg["id"], entry.runtime_data.demand.as_dict())


# The Settings tab's boost and frost fields -> our number entities (so they're restored).
DEFAULTS = {
    "boost_minutes": "boost_minutes",
    "boost_temperature": "boost_temperature",
    "frost_temperature": "frost_temperature",
}
DEFAULTS_ENTITIES = receiver_settings(*(("number", key) for key in DEFAULTS.values()))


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
@access(CONTROL, DEFAULTS_ENTITIES)
@websocket_api.async_response
@with_entry
async def ws_defaults(hass: HomeAssistant, connection, msg: dict[str, Any], entry: HiveConfigEntry) -> None:
    """Change a channel's boost defaults or frost protection through its number entities."""
    registry = er.async_get(hass)
    for field, key in DEFAULTS.items():
        if field not in msg:
            continue
        entity_id = registry.async_get_entity_id("number", DOMAIN, f"{entry.entry_id}_{msg['channel']}_{key}")
        if entity_id is None:
            raise ScheduleError("That setting isn't available on this channel")
        await hass.services.async_call("number", "set_value", {"entity_id": entity_id, "value": msg[field]},
                                       blocking=True, context=connection.context(msg))
    d = entry.runtime_data.boost_defaults(msg["channel"])
    connection.send_result(msg["id"], {"boost_minutes": d.minutes, "boost_temperature": d.temperature, "frost_temperature": d.frost})
