"""The panel's contract with the backend: the shape of every websocket reply the screenshot
harness fakes, recorded from the real integration.

This runs Home Assistant with Hive Local (a Z2M SLR2, rooms of Hive valves, an outdoor sensor,
a gas price, the recorder) in a few states, calls each command the harness (docs/screenshots/
harness/harness.js) answers, and boils the replies down to their shape: keys, which of them are
always there, and the type of each value. It fails if that isn't what's in
docs/screenshots/harness/contract.json, so a change to what the backend sends shows up in the PR;
`UPDATE_CONTRACT=1 pytest tests/e2e/test_panel_contract_e2e.py` rewrites it. The panel smoke test
(frontend/e2e/panel.spec.ts) then checks every reply the harness gives against it, so the fake
can't drift from the real thing.
"""

from __future__ import annotations

import asyncio
import json
import os
from datetime import timedelta
from pathlib import Path
from typing import Any

import pytest
from homeassistant.core import HomeAssistant, ServiceCall
from homeassistant.helpers import area_registry as ar, device_registry as dr, entity_registry as er
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import (
    MockConfigEntry,
    async_fire_mqtt_message,
    async_fire_time_changed,
)
from pytest_homeassistant_custom_component.components.recorder.common import async_wait_recording_done
from test_rooms_e2e import add_valve

CONTRACT = Path(__file__).resolve().parents[2] / "docs/screenshots/harness/contract.json"
TOPIC = "zigbee2mqtt/Receiver"
DAYS = ("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday")
DUAL = {
    "system_mode_heat": "heat", "temperature_setpoint_hold_heat": False, "temperature_setpoint_hold_duration_heat": 0,
    "occupied_heating_setpoint_heat": 20.5, "local_temperature_heat": 19.6, "running_state_heat": "heat",
    "system_mode_water": "emergency_heating", "temperature_setpoint_hold_water": True,
    "temperature_setpoint_hold_duration_water": 42, "occupied_heating_setpoint_water": 22,
    "local_temperature_water": 21, "running_state_water": "heat",
}
HEAT_DAY = [{"time": 390, "heating_setpoint": 20.5}, {"time": 510, "heating_setpoint": 16},
            {"time": 1020, "heating_setpoint": 21}, {"time": 1350, "heating_setpoint": 1},
            {"time": 1350, "heating_setpoint": 1}, {"time": 1350, "heating_setpoint": 1}]
VALVE_IEEE = {"climate.lounge_bay": "0x00158d00000000b1", "climate.lounge_door": "0x00158d00000000d2"}
BRIDGE = [{"friendly_name": "Coordinator", "ieee_address": "0x00124b0000000000"},
          {"friendly_name": "Lounge bay", "ieee_address": VALVE_IEEE["climate.lounge_bay"]},
          {"friendly_name": "Lounge door", "ieee_address": VALVE_IEEE["climate.lounge_door"]}]
VALVE_STATE = {f"schedule_{day}": "06:30/20.5 08:30/16 17:00/21 22:30/12" for day in DAYS} | {
    "schedule_saturday": "07:30/21 23:00/12", "programming_operation_mode": "schedule", "local_temperature": 19.5}
WATER_DAY =[{"time": 360, "heating_setpoint": 99}, {"time": 480, "heating_setpoint": 0}] + \
    [{"time": 480, "heating_setpoint": 0}] * 4


# --- shapes -----------------------------------------------------------------------------------

def _type(value: Any) -> str:
    if value is None:
        return "null"
    if isinstance(value, bool):
        return "boolean"
    if isinstance(value, (int, float)):
        return "number"
    if isinstance(value, str):
        return "string"
    if isinstance(value, list):
        return "array"
    return "object"


def merge(shape: dict | None, value: Any) -> dict:
    """Add one observed value to a shape: {type: [...], keys?, required?, items?}."""
    shape = shape or {"type": []}
    kind = _type(value)
    if kind not in shape["type"]:
        shape["type"] = sorted([*shape["type"], kind])
    if kind == "object":
        keys = shape.setdefault("keys", {})
        seen = set(value)
        # Required: present in every object seen so far.
        shape["required"] = sorted(seen if "required" not in shape else set(shape["required"]) & seen)
        for k, v in value.items():
            keys[k] = merge(keys.get(k), v)
        shape["keys"] = dict(sorted(keys.items()))
    elif kind == "array":
        for item in value:
            shape["items"] = merge(shape.get("items"), item)
    return shape


def rename_keys(value: Any, names: dict[str, str]) -> Any:
    """Stable names for keys that are ids (the entry id in the status), as the harness uses."""
    if isinstance(value, dict):
        return {names.get(k, k): rename_keys(v, names) for k, v in value.items()}
    if isinstance(value, list):
        return [rename_keys(v, names) for v in value]
    return value


# --- the house --------------------------------------------------------------------------------

@pytest.fixture(autouse=True)
def auto_enable_custom_integrations(recorder_mock, enable_custom_integrations):
    """conftest's, but after the recorder: it has to start before hass (stats read history)."""
    yield


@pytest.fixture(autouse=True)
async def let_mqtt_settle(hass: HomeAssistant):
    yield
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=2))
    await hass.async_block_till_done()


def gets(mqtt_mock) -> list[dict]:
    return [json.loads(c.args[1]) for c in mqtt_mock.async_publish.call_args_list if c.args[0] == f"{TOPIC}/get"]


async def test_panel_contract(recorder_mock, hass: HomeAssistant, mqtt_mock, hass_ws_client) -> None:
    await hass.config.async_set_time_zone("Europe/London")
    entry = MockConfigEntry(domain="hive_local", title="Hive Receiver", unique_id=TOPIC, data={
        "transport": "z2m", "device": "Receiver", "base_topic": "zigbee2mqtt", "model": "slr2", "z2m_model": "SLR2b"})
    entry.add_to_hass(hass)

    # Hive valves in three areas (a stand-in for ZHA: see test_rooms_e2e), a room sensor and the weather.
    zigbee = MockConfigEntry(domain="zigbee_a", title="ZHA")
    zigbee.add_to_hass(hass)
    areas = ar.async_get(hass)
    lounge, bedroom, landing = (areas.async_create(n) for n in ("Lounge", "Bedroom", "Landing"))
    bay = add_valve(hass, zigbee, "lounge_bay", model="TRV001", manufacturer="Danfoss", area_id=lounge.id,
                    current=19.2, target=21, battery=78, action="heating", identify=True)
    door = add_valve(hass, zigbee, "lounge_door", model="TRV001", manufacturer="Danfoss", area_id=lounge.id,
                     current=20.4, target=21, battery=14, identify=True)
    bed = add_valve(hass, zigbee, "bedroom_valve", model="TRV001", manufacturer="Danfoss", area_id=bedroom.id,
                    current=17.6, target=17, battery=91)
    add_valve(hass, zigbee, "landing_valve", model="TRV001", manufacturer="Danfoss", area_id=landing.id,
              current=18.4, target=18, battery=83)
    # The Lounge's valves are on Z2M too, so the room's schedule can be read (see test_valve_schedule_e2e).
    for entity_id, ieee in VALVE_IEEE.items():
        if entity_id in (bay, door):
            devices = dr.async_get(hass)
            device = devices.async_get(er.async_get(hass).async_get(entity_id).device_id)
            devices.async_update_device(device.id, new_identifiers={*device.identifiers, ("mqtt", f"zigbee2mqtt_{ieee}")})
    hass.states.async_set("sensor.lounge_temperature", "19.8",
                          {"device_class": "temperature", "unit_of_measurement": "°C", "friendly_name": "Lounge temperature"})
    hass.states.async_set("weather.home", "cloudy", {"temperature": 6.5, "temperature_unit": "°C", "friendly_name": "Forecast Home"})

    async def set_temperature(call: ServiceCall) -> None:
        for entity_id in call.data["entity_id"] if isinstance(call.data["entity_id"], list) else [call.data["entity_id"]]:
            state = hass.states.get(entity_id)
            hass.states.async_set(entity_id, state.state, {**state.attributes, "temperature": call.data["temperature"]})

    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    hass.services.async_register("climate", "set_temperature", set_temperature)
    async_fire_mqtt_message(hass, TOPIC, json.dumps(DUAL))
    await hass.async_block_till_done()
    rooms = hass.data["hive_local_rooms"]
    lounge_room = await rooms.async_save_room({"name": "Lounge", "valves": [bay, door], "sensor": "sensor.lounge_temperature"})
    bedroom_room = await rooms.async_save_room({"name": "Bedroom", "valves": [bed]})
    await hass.async_block_till_done()

    client = await hass_ws_client(hass)
    ids = iter(range(1, 10_000))
    shapes: dict[str, dict] = {}
    names = {entry.entry_id: "<entry_id>"}  # the harness's e1, e2…

    def record(command: str, value: Any) -> None:
        shapes[command] = merge(shapes.get(command), rename_keys(value, names))

    async def receive(msg_id: int, kind: str = "result") -> dict:
        """The next message of that kind for that id, skipping others (a subscription's late events)."""
        while True:
            msg = await asyncio.wait_for(client.receive_json(), 10)
            if msg["id"] == msg_id and msg["type"] == kind:
                return msg

    async def call(command: str, **args: Any) -> Any:
        msg_id = next(ids)
        await client.send_json({"id": msg_id, "type": command, **args})
        msg = await receive(msg_id)
        assert msg["success"], (command, msg)
        record(command, msg["result"])
        return msg["result"]

    async def subscribed(command: str) -> None:
        """The first event of a subscription (what the panel renders from), then unsubscribe."""
        sub = next(ids)
        await client.send_json({"id": sub, "type": command})
        record(command, (await receive(sub, "event"))["event"])
        unsub = next(ids)
        await client.send_json({"id": unsub, "type": "unsubscribe_events", "subscription": sub})
        assert (await receive(unsub))["success"]

    async def read_schedule(channel: str, day: list[dict]) -> None:
        """hive_local/get, with the receiver answering one day at a time."""
        mqtt_mock.async_publish.reset_mock()
        msg_id = next(ids)
        await client.send_json({"id": msg_id, "type": "hive_local/get", "entry_id": entry.entry_id, "channel": channel})
        for _ in range(5000):  # yield until the request is out (the clock is frozen, so no sleeping)
            if gets(mqtt_mock):
                break
            await asyncio.sleep(0)
        for d in DAYS:
            async_fire_mqtt_message(hass, TOPIC, json.dumps({**DUAL, f"weekly_schedule_{channel}": {"days": [d], "transitions": day}}))
            await hass.async_block_till_done()
        msg = await receive(msg_id)
        assert msg["success"], msg
        record("hive_local/get", msg["result"])

    async def read_room_schedule(room_id: str) -> None:
        """rooms/schedule/get, answering for the Lounge's Z2M valves (mocked MQTT only reaches current subscribers)."""
        msg_id = next(ids)
        await client.send_json({"id": msg_id, "type": "hive_local/rooms/schedule/get", "room_id": room_id})
        reply = asyncio.ensure_future(receive(msg_id))
        for _ in range(3000):
            if reply.done():
                break
            async_fire_mqtt_message(hass, "zigbee2mqtt/bridge/devices", json.dumps(BRIDGE), retain=True)
            for valve in BRIDGE[1:]:
                topic = f"zigbee2mqtt/{valve['friendly_name']}"
                if any(c.args[0] == f"{topic}/get" for c in mqtt_mock.async_publish.call_args_list):
                    async_fire_mqtt_message(hass, topic, json.dumps(VALVE_STATE))
            await asyncio.sleep(0.01)
        msg = await reply
        assert msg["success"], msg
        assert msg["result"]["complete"], msg["result"]
        record("hive_local/rooms/schedule/get", msg["result"])

    async def states() -> None:
        await subscribed("hive_local/subscribe")
        await subscribed("hive_local/rooms/subscribe")

    # The house as set up: heating on its schedule, hot water boosted, two rooms.
    await call("hive_local/settings/set", outdoor_entity="weather.home", price_source="fixed", fixed_price=0.0634, boiler_kw=24)
    await call("hive_local/settings")
    await call("hive_local/devices")
    await states()
    await read_schedule("heat", HEAT_DAY)
    await read_schedule("water", WATER_DAY)
    for channel in ("heat", "water"):
        await call("hive_local/schedules", entry_id=entry.entry_id, channel=channel)
    await call("hive_local/schedules/profile/save", entry_id=entry.entry_id, channel="heat", name="Winter",
               schedule={d: [{"time": "07:00", "setpoint": 21}, {"time": "22:00", "setpoint": 1}] for d in DAYS})
    await call("hive_local/schedules", entry_id=entry.entry_id, channel="heat")
    await call("hive_local/rooms/candidates")
    await call("hive_local/rooms/valves")
    await call("hive_local/rooms/suggest")
    await call("hive_local/tidy")
    # Stats read the recorder: wait until it has written the states so far, or a run can find
    # no data at all for the days (null minutes and outside temperatures, a flaky contract).
    await async_wait_recording_done(hass)
    for channel in ("heat", "water"):
        for days in (1, 7):
            await call("hive_local/stats", entry_id=entry.entry_id, channel=channel, days=days)
    await call("hive_local/rooms/stats", room_id=lounge_room["id"], days=7)
    # Room insights (#122), once learned (learning is tested in test_room_insights_e2e.py):
    # short of its target or not, compared with another room.
    from custom_components.hive_local.rooms.insights import Short
    from custom_components.hive_local.rooms.insights_controller import DATA_ROOM_INSIGHTS

    insights = hass.data[DATA_ROOM_INSIGHTS]
    learned = {"cooling": 1.1, "cooling_k": None, "cooldowns": 5, "warming": 0.9, "warmups": 4}
    insights.learned_at = dt_util.utcnow()
    for short in (Short(19.0, 1.4, 3, 3), None):
        insights.found = {lounge_room["id"]: {**learned, "short": short}, "other": {**learned, "short": None, "cooling": 0.5, "warming": 1.6}}
        await call("hive_local/rooms/stats", room_id=lounge_room["id"], days=7)
    await read_room_schedule(lounge_room["id"])

    # Pre-heat and rooms calling for heat switched on.
    await call("hive_local/preheat", entry_id=entry.entry_id, enabled=True)
    await call("hive_local/demand", entry_id=entry.entry_id, enabled=True)
    await states()

    # A room boost, and a room on Off.
    await call("hive_local/rooms/boost", room_id=lounge_room["id"], minutes=60, temperature=22)
    await call("hive_local/rooms/mode", room_id=bedroom_room["id"], mode="off")
    await hass.async_block_till_done()
    await states()
    await call("hive_local/rooms/cancel_boost", room_id=lounge_room["id"])
    await call("hive_local/rooms/mode", room_id=bedroom_room["id"], mode="manual")

    # Away, dated and until I'm back.
    await call("hive_local/holiday/set", until=(dt_util.now() + timedelta(days=4)).isoformat())
    await hass.async_block_till_done()
    await states()
    await call("hive_local/holiday/cancel")
    await call("hive_local/holiday/set")
    await hass.async_block_till_done()
    await states()
    await call("hive_local/holiday/cancel")

    # Duplicate entities tidied up.
    await call("hive_local/tidy/apply")
    await call("hive_local/tidy")

    await client.close()

    # Replies the harness doesn't fake (writes answered with a plain ok) aren't part of the contract.
    contract = {k: shapes[k] for k in sorted(shapes) if k in FAKED}
    for command, *where, key in OPTIONAL:
        shape = contract[command]
        for step in where:
            shape = shape["items"] if step == "[]" else shape["keys"][step]
        shape["required"].remove(key)
    text = json.dumps(contract, indent=1) + "\n"
    if os.environ.get("UPDATE_CONTRACT"):
        CONTRACT.write_text(text)
    assert CONTRACT.exists() and CONTRACT.read_text() == text, (
        "The backend's replies no longer match docs/screenshots/harness/contract.json. If that's intended, "
        "run `UPDATE_CONTRACT=1 pytest tests/e2e/test_panel_contract_e2e.py`, then update harness.js to match "
        "(cd frontend && npm test checks it)."
    )

    await entry.runtime_data.holiday.async_cancel()
    assert await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()


# What harness.js answers (and the panel reads), besides the subscriptions.
FAKED = {
    "hive_local/devices", "hive_local/get", "hive_local/schedules", "hive_local/settings", "hive_local/settings/set",
    "hive_local/stats", "hive_local/tidy", "hive_local/rooms/candidates", "hive_local/rooms/schedule/get",
    "hive_local/rooms/stats", "hive_local/rooms/suggest", "hive_local/rooms/valves",
    "hive_local/subscribe", "hive_local/rooms/subscribe",
}

# Keys the backend leaves out in cases this house doesn't have.
OPTIONAL = [
    # Only Z2M valves say who manages their clock; ZHA valves (the harness's) don't.
    ("hive_local/rooms/schedule/get", "valves", "[]", "clock", "managed"),
]
