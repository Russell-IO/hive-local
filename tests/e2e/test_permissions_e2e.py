"""User permissions (#130): a read-only user (HA's `system-read-only` group) can see Hive Local
but not change anything through it, while normal users and admins keep everything.

Every `hive_local/*` websocket command is listed here with a message it accepts, and the read
ones are named here independently of the code, so a command added later, or one moved between
read and write, fails this test until it's looked at.
"""

from __future__ import annotations

import asyncio
import json
import re
from datetime import timedelta
from pathlib import Path
from unittest.mock import AsyncMock

import pytest
from homeassistant.components import conversation
from homeassistant.const import EVENT_CALL_SERVICE
from homeassistant.core import Context, HomeAssistant
from homeassistant.exceptions import Unauthorized
from homeassistant.helpers import area_registry as ar, device_registry as dr, entity_registry as er, intent, llm
from homeassistant.setup import async_setup_component
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import (
    CLIENT_ID,
    MockConfigEntry,
    async_capture_events,
    async_fire_mqtt_message,
    async_fire_time_changed,
)
from test_rooms_e2e import add_valve

from custom_components.hive_local import llm as hive_llm

TOPIC = "zigbee2mqtt/Receiver"
SCHEDULE = {"system_mode": "heat", "temperature_setpoint_hold": False, "temperature_setpoint_hold_duration": 0,
            "occupied_heating_setpoint": 19, "local_temperature": 18.5, "running_state": "idle"}
DAY = [{"time": "07:00", "setpoint": 21.0}, {"time": "22:00", "setpoint": 1.0}]
WEEK = {d: DAY for d in ("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday")}
VALVE_DAY = [{"time": "07:00", "setpoint": 21.0}, {"time": "22:00", "setpoint": 12.0}]

# Commands that only return state. Written out here, not taken from the code, so a command
# wrongly made a read there fails below.
READS = {
    "hive_local/devices", "hive_local/subscribe", "hive_local/stats", "hive_local/settings", "hive_local/tidy",
    "hive_local/schedules", "hive_local/rooms/subscribe", "hive_local/rooms/candidates", "hive_local/rooms/valves",
    "hive_local/rooms/suggest", "hive_local/rooms/stats",
}
SUBSCRIPTIONS = {"hive_local/subscribe", "hive_local/rooms/subscribe"}


def messages(entry_id: str, room_id: str, valve: str) -> dict[str, dict]:
    """Every command with a message it accepts, in an order where each has what it needs
    (the ones that undo or remove things last)."""
    heat = {"entry_id": entry_id, "channel": "heat"}
    room = {"room_id": room_id}
    return {
        "hive_local/devices": {},
        "hive_local/subscribe": {},
        "hive_local/stats": {**heat, "days": 1},
        "hive_local/settings": {},
        "hive_local/tidy": {},
        "hive_local/schedules": heat,
        "hive_local/rooms/subscribe": {},
        "hive_local/rooms/candidates": {},
        "hive_local/rooms/valves": {},
        "hive_local/rooms/suggest": {},
        "hive_local/rooms/stats": {**room, "days": 1},
        "hive_local/get": heat,
        "hive_local/set": {**heat, "schedule": {"monday": DAY}},
        "hive_local/mode": {**heat, "mode": "manual", "setpoint": 20},
        "hive_local/target": {"entry_id": entry_id, "temperature": 20.5},
        "hive_local/boost": {**heat, "minutes": 30, "temperature": 21},
        "hive_local/cancel_boost": heat,
        "hive_local/back_to_schedule": heat,
        "hive_local/preheat": {"entry_id": entry_id, "enabled": True},
        "hive_local/demand": {"entry_id": entry_id, "enabled": True},
        "hive_local/defaults": {**heat, "boost_minutes": 45},
        "hive_local/settings/set": {"boiler_kw": 24},
        "hive_local/schedules/profile/save": {**heat, "name": "Winter", "schedule": WEEK},
        "hive_local/schedules/profile/delete": {**heat, "name": "Winter"},
        "hive_local/rooms/identify": {"entity_id": valve},
        "hive_local/rooms/save": {**room, "name": "Lounge", "valves": [valve]},
        "hive_local/rooms/set_target": {**room, "temperature": 20},
        "hive_local/rooms/mode": {**room, "mode": "manual"},
        "hive_local/rooms/boost": {**room, "minutes": 30, "temperature": 22},
        "hive_local/rooms/cancel_boost": room,
        "hive_local/rooms/schedule/get": room,
        "hive_local/rooms/schedule/set": {**room, "schedule": {"monday": VALVE_DAY}},
        "hive_local/rooms/back_to_schedule": room,
        "hive_local/rooms/preheat": {**room, "enabled": True},
        "hive_local/holiday/set": {"entry_id": entry_id},
        "hive_local/holiday/cancel": {"entry_id": entry_id},
        "hive_local/tidy/apply": {},
        "hive_local/tidy/undo": {},
        "hive_local/rooms/delete": room,
    }


@pytest.fixture(autouse=True)
def auto_enable_custom_integrations(recorder_mock, enable_custom_integrations):
    """The recorder first (stats read history), as in test_panel_contract_e2e."""
    yield


@pytest.fixture(autouse=True)
async def let_mqtt_settle(hass: HomeAssistant):
    yield
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=2))
    await hass.async_block_till_done()


@pytest.fixture(autouse=True)
def valves_answer(monkeypatch):
    """The room's valve schedule read and write answer at once (they're covered by
    test_valve_schedule_e2e); here only whether they're allowed to run matters."""
    from custom_components.hive_local.valves import valve_schedule  # noqa: PLC0415

    read = AsyncMock(return_value={"schedule": {"monday": VALVE_DAY}, "complete": False, "differs": [],
                                   "valves": [], "limits": {}})
    write = AsyncMock(side_effect=lambda hass, rooms, room_id, schedule: {
        "schedule": schedule, "commands": [], "valves": [{}], "failed": []})
    monkeypatch.setattr(valve_schedule, "async_read_room", read)
    monkeypatch.setattr(valve_schedule, "async_write_room", write)
    return read, write


async def setup_house(hass: HomeAssistant):
    """An OTR1 on Z2M, a Hive valve (with an Identify button) and a room. Schedule reads are
    answered at once, so a permitted read doesn't wait on the devices."""
    entry = MockConfigEntry(domain="hive_local", title="Receiver", data={
        "transport": "z2m", "device": "Receiver", "base_topic": "zigbee2mqtt", "model": "slr1", "z2m_model": "OTR1"})
    entry.add_to_hass(hass)
    zigbee = MockConfigEntry(domain="zigbee_a", title="ZHA")
    zigbee.add_to_hass(hass)
    lounge = ar.async_get(hass).async_create("Lounge")
    valve = add_valve(hass, zigbee, "lounge_valve", model="TRV001", manufacturer="Danfoss", area_id=lounge.id,
                      current=19.0, target=20, battery=80, identify=True)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    for service in ("set_temperature", "set_hvac_mode"):
        hass.services.async_register("climate", service, AsyncMock())
    hass.services.async_register("button", "press", AsyncMock())
    async_fire_mqtt_message(hass, TOPIC, json.dumps(SCHEDULE))
    await hass.async_block_till_done()
    entry.runtime_data.transport.async_read = AsyncMock(return_value=(WEEK, True))
    room = await hass.data["hive_local_rooms"].async_save_room({"name": "Lounge", "valves": [valve]})
    await hass.async_block_till_done()
    return entry, room["id"], valve


class Client:
    """A websocket client for one user, matching replies to requests by id."""

    def __init__(self, ws) -> None:
        self.ws = ws
        self.ids = iter(range(1, 10_000))

    async def call(self, command: str, args: dict) -> dict:
        msg_id = next(self.ids)
        await self.ws.send_json({"id": msg_id, "type": command, **args})
        while True:
            msg = await asyncio.wait_for(self.ws.receive_json(), 20)
            if msg["id"] == msg_id and msg["type"] == "result":
                break
        if command in SUBSCRIPTIONS and msg["success"]:
            unsub = next(self.ids)
            await self.ws.send_json({"id": unsub, "type": "unsubscribe_events", "subscription": msg_id})
            while True:
                done = await asyncio.wait_for(self.ws.receive_json(), 20)
                if done["id"] == unsub and done["type"] == "result":
                    break
        return msg


async def user_and_token(hass: HomeAssistant, group: str):
    user = await hass.auth.async_create_user(f"A {group} user", group_ids=[group])
    refresh = await hass.auth.async_create_refresh_token(user, CLIENT_ID)
    return user, hass.auth.async_create_access_token(refresh)


# The commands whose handler calls an HA service itself, and that service's domain: the call
# must carry the user, so core checks it and the logbook says who.
USER_SERVICE = {"hive_local/preheat": "switch", "hive_local/demand": "switch", "hive_local/defaults": "number",
                "hive_local/rooms/identify": "button"}


def registries(hass: HomeAssistant) -> tuple:
    """What tidy, rooms and settings could change outside MQTT and services."""
    return (
        {e.entity_id: (e.name, e.disabled_by, e.hidden_by, e.area_id, dict(e.options)) for e in er.async_get(hass).entities.values()},
        {d.id: (d.name_by_user, d.area_id, d.disabled_by) for d in dr.async_get(hass).devices},
        {e.entry_id: (dict(e.data), dict(e.options)) for e in hass.config_entries.async_entries()},
    )


def registered(hass: HomeAssistant) -> set[str]:
    commands = {c for c in hass.data["websocket_api"] if c.startswith("hive_local/")}
    assert commands  # the registry's key is right, so the comparisons below mean something
    return commands


async def test_read_only_user_sees_but_changes_nothing(hass, mqtt_mock, hass_ws_client, hass_read_only_access_token,
                                                     valves_answer):
    from custom_components.hive_local import websocket  # noqa: PLC0415 - loaded by the integration

    entry, room_id, valve = await setup_house(hass)
    table = messages(entry.entry_id, room_id, valve)
    assert set(table) == registered(hass)
    assert websocket.READS == READS
    client = Client(await hass_ws_client(hass, hass_read_only_access_token))
    services = async_capture_events(hass, EVENT_CALL_SERVICE)

    # The device schedule calls are stubbed (no MQTT): check directly that none is reached.
    device_calls = (*valves_answer, entry.runtime_data.transport.async_read)
    before = registries(hass)
    assert all(before)  # the receiver's and the valve's devices, their entities, the entries
    for command, args in table.items():
        mqtt_mock.async_publish.reset_mock()
        services.clear()
        msg = await client.call(command, args)
        await hass.async_block_till_done()
        if command in READS:
            assert msg["success"], (command, msg)
        else:
            assert not msg["success"] and msg["error"]["code"] == "unauthorized", (command, msg)
        assert mqtt_mock.async_publish.call_count == 0, (command, mqtt_mock.async_publish.call_args_list)
        assert services == [], (command, services)
        assert not any(call.await_count for call in device_calls), command

    assert registries(hass) == before  # nothing renamed, hidden, disabled or moved (e.g. by tidy)
    devices = await client.call("hive_local/devices", {})
    assert devices["result"]["read_only"] is True


@pytest.mark.parametrize("group", ["system-users", "system-admin"])
async def test_normal_users_and_admins_keep_everything(hass, mqtt_mock, hass_ws_client, group, valves_answer):
    entry, room_id, valve = await setup_house(hass)
    user, token = await user_and_token(hass, group)
    client = Client(await hass_ws_client(hass, token))
    services = async_capture_events(hass, EVENT_CALL_SERVICE)

    for command, args in messages(entry.entry_id, room_id, valve).items():
        services.clear()
        msg = await client.call(command, args)
        await hass.async_block_till_done()
        assert msg["success"], (command, msg)
        if domain := USER_SERVICE.get(command):
            assert any(e.data["domain"] == domain and e.context.user_id == user.id for e in services), (command, services)

    devices = await client.call("hive_local/devices", {})
    assert devices["result"]["read_only"] is False
    # The stubbed device schedule calls are the ones the commands reach (so the read-only test's
    # "not reached" means something).
    assert all(call.await_count for call in (*valves_answer, entry.runtime_data.transport.async_read))


ACTIONS = {
    "boost_heating": {}, "cancel_boost_heating": {}, "boost_water": {}, "cancel_boost_water": {},
    "set_holiday": {"until": (dt_util.now() + timedelta(days=3)).strftime("%Y-%m-%d %H:%M:%S")},
    "cancel_holiday": {}, "set_away": {}, "cancel_away": {},
}
WRITE_INTENTS = ["HiveLocalBoost", "HiveLocalCancelBoost", "HiveLocalSchedule"]


# What each action does on the receiver, stubbed so the test sees it was done (and the hot water
# actions run on the OTR1, which has none).
DOES = {
    "boost_heating": "async_boost", "boost_water": "async_boost",
    "cancel_boost_heating": "async_cancel_boost", "cancel_boost_water": "async_cancel_boost",
    "set_holiday": "async_set_holiday", "set_away": "async_set_holiday",
    "cancel_holiday": "holiday.async_cancel", "cancel_away": "holiday.async_cancel",
}


def stub_action(entry, action: str) -> AsyncMock:
    """Stub what `action` does on the receiver, and return the stub."""
    owner, _, name = f"runtime_data.{DOES[action]}".rpartition(".")
    target = entry
    for part in owner.split("."):
        target = getattr(target, part)
    done = AsyncMock()
    setattr(target, name, done)
    return done


@pytest.mark.parametrize("action", ACTIONS)
async def test_actions_refuse_a_read_only_user(hass, mqtt_mock, hass_read_only_user, action):
    entry, _, _ = await setup_house(hass)
    done = stub_action(entry, action)
    mqtt_mock.async_publish.reset_mock()  # the receiver refresh sent at start
    with pytest.raises(Unauthorized):
        await hass.services.async_call("hive_local", action, ACTIONS[action], blocking=True,
                                       context=Context(user_id=hass_read_only_user.id))
    await hass.async_block_till_done()
    done.assert_not_awaited()  # refused before it got there, whatever the receiver's doing now
    assert mqtt_mock.async_publish.call_count == 0


@pytest.mark.parametrize("action", ACTIONS)
@pytest.mark.parametrize("who", ["no user", "system-users", "system-admin"])
async def test_actions_run_for_automations_and_users(hass, mqtt_mock, action, who):
    entry, _, _ = await setup_house(hass)
    done = stub_action(entry, action)
    context = Context() if who == "no user" else Context(user_id=(await user_and_token(hass, who))[0].id)
    await hass.services.async_call("hive_local", action, ACTIONS[action], blocking=True, context=context)
    done.assert_awaited_once()


@pytest.mark.parametrize("intent_type", WRITE_INTENTS)
async def test_voice_refuses_a_read_only_user(hass, mqtt_mock, hass_read_only_user, intent_type):
    await setup_house(hass)
    mqtt_mock.async_publish.reset_mock()
    with pytest.raises(intent.IntentHandleError, match="permission"):
        await intent.async_handle(hass, "test", intent_type, {}, context=Context(user_id=hass_read_only_user.id))
    await hass.async_block_till_done()
    assert mqtt_mock.async_publish.call_count == 0


async def test_voice_still_answers_a_read_only_user(hass, mqtt_mock, hass_read_only_user):
    await setup_house(hass)
    response = await intent.async_handle(hass, "test", "HiveLocalBoostLeft", {},
                                         context=Context(user_id=hass_read_only_user.id))
    assert response.speech["plain"]["speech"]


async def test_assist_and_llm_tools_refuse_a_read_only_user(hass, mqtt_mock, hass_read_only_user):
    """Through what a person actually uses: HA's own agent, and the tools offered to an LLM."""
    assert await async_setup_component(hass, "homeassistant", {})
    assert await async_setup_component(hass, "conversation", {})
    await setup_house(hass)
    mqtt_mock.async_publish.reset_mock()
    read_only = Context(user_id=hass_read_only_user.id)

    result = await conversation.async_converse(hass, "Boost the heating", None, read_only, language="en")
    await hass.async_block_till_done()
    assert "permission" in result.response.speech["plain"]["speech"]

    context = llm.LLMContext(platform="test", context=read_only, language="en",
                             assistant=conversation.DOMAIN, device_id=None)
    boost = next(t for t in hive_llm.async_get_tools(hass, context, llm.LLM_API_ASSIST).tools
                 if t.name == "hive_local__HiveLocalBoost")
    with pytest.raises(intent.IntentHandleError, match="permission"):
        await boost.async_call(hass, llm.ToolInput(tool_name=boost.name, tool_args={}), context)
    await hass.async_block_till_done()
    assert mqtt_mock.async_publish.call_count == 0


def test_the_panel_tests_the_same_reads():
    """The panel smoke test's list of what a view-only panel may send is the backend's."""
    spec = (Path(__file__).resolve().parents[2] / "frontend/e2e/panel.spec.ts").read_text()
    block = spec[spec.index("const READS = [") : spec.index("];", spec.index("const READS = ["))]
    assert set(re.findall(r'"(hive_local/[a-z_/]+)"', block)) == READS
