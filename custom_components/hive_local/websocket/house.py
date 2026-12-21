"""House-wide settings, tidying duplicate entities, and holidays."""

from __future__ import annotations

from typing import Any

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.util import dt as dt_util

from ..const import BOOST_MIN_TEMP, HEAT_MAX
from ..data import HiveConfigEntry
from ..schedules.schedule import ScheduleError
from ..settings import DATA_SETTINGS, HouseSettings, SettingsError
from ..tidy import DATA_TIDY
from .access import ADMIN, CONTROL, READ, access, receivers
from .common import loaded_entries


@websocket_api.websocket_command({vol.Required("type"): "hive_local/settings"})
@access(READ)
@websocket_api.async_response
async def ws_settings(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
    connection.send_result(msg["id"], await hass.data[DATA_SETTINGS].async_as_dict())


@websocket_api.websocket_command({vol.Required("type"): "hive_local/tidy"})
@access(READ)
@callback
def ws_tidy(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
    """The ZHA / Z2M entities Hive Local's replace, and whether they're tidied away."""
    connection.send_result(msg["id"], hass.data[DATA_TIDY].status())


@websocket_api.websocket_command({vol.Required("type"): "hive_local/tidy/apply"})
@access(ADMIN)
@websocket_api.async_response
async def ws_tidy_apply(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
    connection.send_result(msg["id"], await hass.data[DATA_TIDY].async_apply())


@websocket_api.websocket_command({vol.Required("type"): "hive_local/tidy/undo"})
@access(ADMIN)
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
@access(ADMIN)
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
    entries = loaded_entries(hass)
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
@access(CONTROL, receivers)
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
@access(CONTROL, receivers)
@websocket_api.async_response
async def ws_holiday_cancel(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
    try:
        for entry in _holiday_entries(hass, msg):
            await entry.runtime_data.holiday.async_cancel()
    except ScheduleError as err:
        connection.send_error(msg["id"], "invalid", str(err))
        return
    connection.send_result(msg["id"], {"ok": True})
