"""Home Assistant user permissions (#130), end to end: HA core + mocked MQTT (a Z2M OTR1) and a
Hive valve from "another integration" in a room.

Three users: an admin, a normal user (HA's `system-users` group) and a read-only user
(`system-read-only`). Every `hive_local/*` command has a sample message below, so a new command
fails `test_every_command_is_classified` until it's given an access level and a sample.
"""

from __future__ import annotations

import json
from datetime import timedelta
from typing import Any
from unittest.mock import AsyncMock, patch

import pytest
from homeassistant.auth.const import GROUP_ID_READ_ONLY, GROUP_ID_USER
from homeassistant.auth.permissions import PolicyPermissions
from homeassistant.components.websocket_api import DOMAIN as WEBSOCKET_DOMAIN
from homeassistant.core import Context, ServiceCall
from homeassistant.helpers import device_registry as dr, entity_registry as er, intent
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import (
    CLIENT_ID,
    MockConfigEntry,
    MockUser,
    async_fire_mqtt_message,
    async_fire_time_changed,
)

from custom_components.hive_local.websocket.access import ADMIN, CONTROL, KINDS, READ, access_of

TOPIC = "zigbee2mqtt/Receiver"
DAY = [{"time": "06:30", "setpoint": 20.0}, {"time": "22:30", "setpoint": 1.0}]
WEEK = {d: DAY for d in ("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday")}
VALVE = "climate.bedroom_valve"
SCHEDULE = {"system_mode": "heat", "temperature_setpoint_hold": False, "temperature_setpoint_hold_duration": 0,
            "occupied_heating_setpoint": 16, "local_temperature": 17, "running_state": "idle"}

# One message per command ({entry} and {room} are filled in). Reads first.
READS: dict[str, dict[str, Any]] = {
    "hive_local/devices": {},
    "hive_local/subscribe": {},
    "hive_local/get": {"entry_id": "{entry}", "channel": "heat"},
    "hive_local/stats": {"entry_id": "{entry}", "channel": "heat"},
    "hive_local/settings": {},
    "hive_local/tidy": {},
    "hive_local/rooms/subscribe": {},
    "hive_local/rooms/candidates": {},
    "hive_local/rooms/valves": {},
    "hive_local/rooms/suggest": {},
    "hive_local/rooms/stats": {"room_id": "{room}"},
    "hive_local/rooms/schedule/get": {"room_id": "{room}"},
    "hive_local/schedules": {"entry_id": "{entry}", "channel": "heat"},
}
# Changing a receiver, room or valve: needs control of its entities.
CONTROLS: dict[str, dict[str, Any]] = {
    "hive_local/mode": {"entry_id": "{entry}", "channel": "heat", "mode": "manual", "setpoint": 21},
    "hive_local/boost": {"entry_id": "{entry}", "channel": "heat", "minutes": 30, "temperature": 22},
    "hive_local/target": {"entry_id": "{entry}", "channel": "heat", "temperature": 21},
    "hive_local/cancel_boost": {"entry_id": "{entry}", "channel": "heat"},
    "hive_local/back_to_schedule": {"entry_id": "{entry}", "channel": "heat"},
    "hive_local/set": {"entry_id": "{entry}", "channel": "heat", "schedule": {"monday": DAY}},
    "hive_local/defaults": {"entry_id": "{entry}", "channel": "heat", "boost_minutes": 45},
    "hive_local/preheat": {"entry_id": "{entry}", "channel": "heat", "max_lead": 90},
    "hive_local/demand": {"entry_id": "{entry}", "channel": "heat", "enabled": True},
    "hive_local/holiday/set": {},
    "hive_local/holiday/cancel": {},
    "hive_local/rooms/identify": {"entity_id": VALVE},
    "hive_local/rooms/set_target": {"room_id": "{room}", "temperature": 21},
    "hive_local/rooms/mode": {"room_id": "{room}", "mode": "off"},
    "hive_local/rooms/boost": {"room_id": "{room}", "minutes": 30, "temperature": 22},
    "hive_local/rooms/cancel_boost": {"room_id": "{room}"},
    "hive_local/rooms/back_to_schedule": {"room_id": "{room}"},
    "hive_local/rooms/preheat": {"room_id": "{room}", "max_lead": 90},
    "hive_local/rooms/schedule/set": {"room_id": "{room}", "schedule": {"monday": DAY}},
}
# Hive Local's own configuration: admins only.
ADMINS: dict[str, dict[str, Any]] = {
    "hive_local/settings/set": {"boiler_kw": 24},
    "hive_local/tidy/apply": {},
    "hive_local/tidy/undo": {},
    "hive_local/rooms/save": {"room_id": "{room}", "name": "Study", "valves": [VALVE]},  # a rename
    "hive_local/rooms/delete": {"room_id": "{room}"},
    "hive_local/schedules/profile/save": {"entry_id": "{entry}", "channel": "heat", "name": "Winter", "schedule": WEEK},
    "hive_local/schedules/profile/delete": {"entry_id": "{entry}", "channel": "heat", "name": "Winter"},
}


@pytest.fixture(autouse=True)
async def let_mqtt_settle(hass):
    """Let MQTT's housekeeping run once at the end, so it stops (as in test_z2m_e2e)."""
    yield
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=2))
    await hass.async_block_till_done()


def message(kind: str, sample: dict[str, Any], entry_id: str, room_id: str) -> dict[str, Any]:
    fill = {"{entry}": entry_id, "{room}": room_id}
    return {"type": kind, **{k: fill.get(v, v) if isinstance(v, str) else v for k, v in sample.items()}}


async def token(hass, group_id: str, name: str) -> tuple[MockUser, str]:
    user = MockUser(name=name, groups=[await hass.auth.async_get_group(group_id)]).add_to_hass(hass)
    refresh = await hass.auth.async_create_refresh_token(user, CLIENT_ID)
    return user, hass.auth.async_create_access_token(refresh)


class Client:
    def __init__(self, ws) -> None:
        self.ws, self.id = ws, 0

    async def send(self, msg: dict[str, Any]) -> dict[str, Any]:
        self.id += 1
        await self.ws.send_json({"id": self.id, **msg})
        while True:  # skip subscription events
            reply = await self.ws.receive_json()
            if reply["id"] == self.id and reply["type"] == "result":
                return reply


async def setup(hass, hass_ws_client):
    await hass.config.async_set_time_zone("UTC")
    entry = MockConfigEntry(domain="hive_local", title="Receiver", data={
        "transport": "z2m", "device": "Receiver", "base_topic": "zigbee2mqtt", "model": "slr1", "z2m_model": "OTR1"})
    entry.add_to_hass(hass)
    other = MockConfigEntry(domain="zigbee_a", title="ZHA")
    other.add_to_hass(hass)
    device = dr.async_get(hass).async_get_or_create(
        config_entry_id=other.entry_id, identifiers={("zigbee_a", "bedroom")}, manufacturer="Danfoss", model="TRV001")
    registry = er.async_get(hass)
    registry.async_get_or_create("climate", "zigbee_a", "bedroom-climate", device_id=device.id,
                                 suggested_object_id="bedroom_valve", config_entry=other)
    registry.async_get_or_create("button", "zigbee_a", "bedroom-identify", device_id=device.id,
                                 suggested_object_id="bedroom_valve_identify", original_device_class="identify",
                                 config_entry=other)
    hass.states.async_set(VALVE, "heat", {"friendly_name": "Bedroom valve", "current_temperature": 18,
                                          "temperature": 18, "hvac_action": "idle"})
    calls: list[ServiceCall] = []

    async def record(call: ServiceCall) -> None:
        calls.append(call)

    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    hass.services.async_register("climate", "set_temperature", record)
    hass.services.async_register("climate", "set_hvac_mode", record)
    hass.services.async_register("button", "press", record)
    room = await hass.data["hive_local_rooms"].async_save_room({"name": "Bedroom", "valves": [VALVE]})
    entry.runtime_data.transport.async_read = AsyncMock(return_value=(WEEK, True))
    async_fire_mqtt_message(hass, TOPIC, json.dumps(SCHEDULE))
    await hass.async_block_till_done()
    return entry, room, calls


async def test_every_command_is_classified(hass, mqtt_mock, hass_ws_client) -> None:
    """Every registered command says who may use it (READ / CONTROL / ADMIN) and has a sample
    here, so test_three_users tries it as each user."""
    await setup(hass, hass_ws_client)
    handlers = {k: v[0] for k, v in hass.data[WEBSOCKET_DOMAIN].items() if k.startswith("hive_local/")}
    assert [k for k, h in handlers.items() if access_of(h) not in KINDS] == []
    assert {k for k, h in handlers.items() if access_of(h) == READ} == set(READS)
    assert {k for k, h in handlers.items() if access_of(h) == CONTROL} == set(CONTROLS)
    assert {k for k, h in handlers.items() if access_of(h) == ADMIN} == set(ADMINS)


@pytest.mark.freeze_time("2026-11-30 10:00:00")
async def test_three_users(hass, mqtt_mock, hass_ws_client, hass_access_token) -> None:
    entry, room, calls = await setup(hass, hass_ws_client)

    boost_minutes = er.async_get(hass).async_get_entity_id("number", "hive_local", f"{entry.entry_id}_heat_boost_minutes")
    def msg(kind: str, samples: dict[str, dict[str, Any]]) -> dict[str, Any]:
        return message(kind, samples[kind], entry.entry_id, room["id"])

    read_week = AsyncMock(return_value={"schedule": WEEK, "complete": True, "differs": [], "valves": [], "limits": {}})
    with (
        patch("custom_components.hive_local.websocket.rooms.valve_schedule.async_read_room", read_week),
        patch("custom_components.hive_local.transports.z2m.asyncio.sleep"),  # between a schedule's days
    ):
        # --- read-only: every read works; every write is refused, and nothing is sent --------
        read_only_user, read_only = await token(hass, GROUP_ID_READ_ONLY, "Tablet")
        client = Client(await hass_ws_client(hass, read_only))
        for kind in READS:
            reply = await client.send(msg(kind, READS))
            assert reply["success"] or reply["error"]["code"] != "unauthorized", (kind, reply)
        devices = await client.send({"type": "hive_local/devices"})
        assert devices["result"]["access"] == {"admin": False, "control": False}

        mqtt_mock.async_publish.reset_mock()
        rooms_before = [dict(r) for r in hass.data["hive_local_rooms"].rooms]
        for kind in {**CONTROLS, **ADMINS}:
            reply = await client.send(msg(kind, {**CONTROLS, **ADMINS}))
            assert not reply["success"] and reply["error"]["code"] == "unauthorized", (kind, reply)
        await hass.async_block_till_done()
        assert mqtt_mock.async_publish.call_count == 0
        assert calls == []
        assert [dict(r) for r in hass.data["hive_local_rooms"].rooms] == rooms_before
        assert hass.states.get(boost_minutes).state != "45"
        assert entry.runtime_data.holiday.away == {}

        # Hive Local's actions and voice intents are refused too: they'd change the heating just the same.
        for service, data in (("boost_heating", {"minutes": 30}), ("cancel_boost_heating", {}), ("set_away", {}), ("cancel_away", {})):
            reply = await client.send({"type": "call_service", "domain": "hive_local", "service": service, "service_data": data})
            # Core's call_service reports our Unauthorized as a home_assistant_error.
            assert not reply["success"] and reply["error"]["message"] == "Unauthorized", (service, reply)
        for intent_type in ("HiveLocalBoost", "HiveLocalCancelBoost", "HiveLocalSchedule"):
            with pytest.raises(intent.IntentHandleError):
                await intent.async_handle(hass, "test", intent_type, {}, context=Context(user_id=read_only_user.id))
        await hass.async_block_till_done()
        assert mqtt_mock.async_publish.call_count == 0

        # --- a normal user: controls work (as them), configuration doesn't ------------------
        user, normal = await token(hass, GROUP_ID_USER, "Family")
        client = Client(await hass_ws_client(hass, normal))
        devices = await client.send({"type": "hive_local/devices"})
        assert devices["result"]["access"] == {"admin": False, "control": True}
        for kind in ("hive_local/mode", "hive_local/boost", "hive_local/cancel_boost", "hive_local/back_to_schedule",
                     "hive_local/set", "hive_local/defaults", "hive_local/preheat", "hive_local/demand",
                     "hive_local/rooms/identify", "hive_local/rooms/set_target", "hive_local/rooms/boost",
                     "hive_local/rooms/cancel_boost", "hive_local/rooms/preheat", "hive_local/rooms/mode"):
            reply = await client.send(msg(kind, CONTROLS))
            assert reply["success"], (kind, reply)
        await hass.async_block_till_done()
        assert mqtt_mock.async_publish.call_count > 0
        # The services called on their behalf carry their context (core HA checks it; the logbook names them).
        assert calls and all(c.context.user_id == user.id for c in calls), [(c.service, c.context.user_id) for c in calls]
        assert hass.states.get(boost_minutes).state == "45"
        reply = await client.send({"type": "call_service", "domain": "hive_local", "service": "cancel_boost_heating", "service_data": {}})
        assert reply["success"], reply
        await intent.async_handle(hass, "test", "HiveLocalSchedule", {}, context=Context(user_id=user.id))

        mqtt_mock.async_publish.reset_mock()
        for kind in ADMINS:
            reply = await client.send(msg(kind, ADMINS))
            assert not reply["success"] and reply["error"]["code"] == "unauthorized", (kind, reply)
        assert mqtt_mock.async_publish.call_count == 0
        assert [r["name"] for r in hass.data["hive_local_rooms"].rooms] == ["Bedroom"]

        # A user who may see but not control the valve can't change the room (nor the house's away).
        limited = MockUser(name="Guest", groups=[await hass.auth.async_get_group(GROUP_ID_USER)]).add_to_hass(hass)
        limited.__dict__["permissions"] = PolicyPermissions(  # User.permissions is a cached property
            {"entities": {"all": {"read": True, "control": True}, "entity_ids": {VALVE: {"read": True, "control": False}}}},
            limited.perm_lookup,
        )
        refresh = await hass.auth.async_create_refresh_token(limited, CLIENT_ID)
        client = Client(await hass_ws_client(hass, hass.auth.async_create_access_token(refresh)))
        reply = await client.send(msg("hive_local/rooms/set_target", CONTROLS))
        assert reply["error"]["code"] == "unauthorized"
        reply = await client.send(msg("hive_local/mode", CONTROLS))  # the receiver is fine
        assert reply["success"], reply

        # --- an admin: everything, configuration included -----------------------------------
        client = Client(await hass_ws_client(hass, hass_access_token))
        devices = await client.send({"type": "hive_local/devices"})
        assert devices["result"]["access"] == {"admin": True, "control": True}
        for kind in ADMINS:
            if kind == "hive_local/rooms/delete":
                continue
            reply = await client.send(msg(kind, ADMINS))
            assert reply["success"], (kind, reply)
        assert hass.data["hive_local_settings"].boiler_kw == 24
        reply = await client.send(msg("hive_local/holiday/set", CONTROLS))
        assert reply["success"], reply
        reply = await client.send(msg("hive_local/holiday/cancel", CONTROLS))
        assert reply["success"], reply
        assert [r["name"] for r in hass.data["hive_local_rooms"].rooms] == ["Study"]
        reply = await client.send(msg("hive_local/rooms/delete", ADMINS))
        assert reply["success"], reply
        assert hass.data["hive_local_rooms"].rooms == []

