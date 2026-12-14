"""Open windows in rooms (#9), end to end: HA core + mocked MQTT (a Z2M OTR1) and a Hive valve
from "another integration". A window sensor turns the room down to frost protection and back;
a valve's own detection is left to the valve but stops the room calling for heat; a sharp
drop turns the room down for a while.
"""
import json
from datetime import datetime, timedelta
from unittest.mock import AsyncMock

import pytest
from homeassistant.core import ServiceCall
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from pytest_homeassistant_custom_component.common import (
    MockConfigEntry,
    async_fire_mqtt_message,
    async_fire_time_changed,
)

TOPIC = "zigbee2mqtt/Receiver"
DAY = [{"time": "06:30", "setpoint": 20.0}, {"time": "22:30", "setpoint": 1.0}]
WEEK = {d: DAY for d in ("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday")}
SCHEDULE = {"system_mode": "heat", "temperature_setpoint_hold": False, "temperature_setpoint_hold_duration": 0,
            "occupied_heating_setpoint": 20, "local_temperature": 17, "running_state": "idle"}
VALVE = "climate.bedroom_valve"
WINDOW = "binary_sensor.bedroom_window"
DETECTION = "sensor.bedroom_valve_open_window_detection"
FROST = 12.0


def sets(mqtt_mock):
    return [json.loads(c.args[1]) for c in mqtt_mock.async_publish.call_args_list if c.args[0] == f"{TOPIC}/set"]


async def tick(hass, freezer, when):
    freezer.move_to(when)
    async_fire_time_changed(hass, when)
    await hass.async_block_till_done(wait_background_tasks=True)


def valve(hass, current, target):
    hass.states.async_set(VALVE, "heat", {"friendly_name": "Bedroom valve", "current_temperature": current,
                                          "temperature": target, "hvac_action": "idle"})


def target(hass):
    return hass.states.get(VALVE).attributes["temperature"]


async def setup(hass, freezer, t0, *, detection=None):
    await hass.config.async_set_time_zone("UTC")
    freezer.move_to(t0)
    entry = MockConfigEntry(domain="hive_local", title="Receiver", data={
        "transport": "z2m", "device": "Receiver", "base_topic": "zigbee2mqtt", "model": "slr1", "z2m_model": "OTR1"})
    entry.add_to_hass(hass)
    zha = MockConfigEntry(domain="zigbee_a", title="ZHA")
    zha.add_to_hass(hass)
    device = dr.async_get(hass).async_get_or_create(
        config_entry_id=zha.entry_id, identifiers={("zigbee_a", "bedroom")}, manufacturer="Danfoss", model="TRV001")
    registry = er.async_get(hass)
    registry.async_get_or_create("climate", "zigbee_a", "bedroom-climate", device_id=device.id,
                                 suggested_object_id="bedroom_valve", config_entry=zha)
    if detection is not None:
        # ZHA's DanfossOpenWindowDetection sensor on the valve's device.
        registry.async_get_or_create("sensor", "zigbee_a", "00:11-1-513-open_window_detection", device_id=device.id,
                                     suggested_object_id="bedroom_valve_open_window_detection", config_entry=zha,
                                     translation_key="open_window_detected")
        hass.states.async_set(DETECTION, detection)
    valve(hass, 19.0, 21.0)
    hass.states.async_set(WINDOW, "off", {"device_class": "window", "friendly_name": "Bedroom window"})
    calls: list[ServiceCall] = []

    async def set_temperature(call: ServiceCall) -> None:
        calls.append(call)
        state = hass.states.get(call.data["entity_id"])
        hass.states.async_set(state.entity_id, state.state, {**state.attributes, "temperature": call.data["temperature"]})

    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    hass.services.async_register("climate", "set_temperature", set_temperature)
    entry.runtime_data.preheat.schedule_seen("heat", WEEK)
    entry.runtime_data.transport.async_read = AsyncMock(return_value=(WEEK, True))
    async_fire_mqtt_message(hass, TOPIC, json.dumps(SCHEDULE))
    await hass.async_block_till_done()
    return entry, calls


def room_status(hass):
    return hass.data["hive_local_rooms"].status()["rooms"][0]


@pytest.mark.freeze_time("2026-11-30 10:00:00")
async def test_window_sensor_turns_the_room_down_and_back(hass, mqtt_mock, freezer, hass_ws_client):
    t0 = datetime(2026, 11, 30, 10, 0, 0)
    entry, calls = await setup(hass, freezer, t0)
    rooms = hass.data["hive_local_rooms"]

    client = await hass_ws_client(hass)
    await client.send_json({"id": 1, "type": "hive_local/rooms/candidates"})
    msg = await client.receive_json()
    assert [w["entity_id"] for w in msg["result"]["windows"]] == [WINDOW]
    assert {k: msg["result"]["windows"][0][k] for k in ("device_class", "state")} == {"device_class": "window", "state": "off"}
    await client.send_json({"id": 2, "type": "hive_local/rooms/save", "name": "Bedroom", "valves": [VALVE],
                            "windows": [WINDOW]})
    msg = await client.receive_json()
    assert msg["success"], msg
    room = msg["result"]["room"]
    assert room["windows"] == [WINDOW] and room["window_detection"] is True
    assert room_status(hass)["window_method"] == "sensors" and room_status(hass)["window"] is None

    # Opened: nothing for the first minute (just airing it), then frost protection.
    hass.states.async_set(WINDOW, "on", {"device_class": "window", "friendly_name": "Bedroom window"})
    await hass.async_block_till_done(wait_background_tasks=True)
    await tick(hass, freezer, t0 + timedelta(seconds=30))
    assert target(hass) == 21.0
    await tick(hass, freezer, t0 + timedelta(seconds=90))
    assert target(hass) == FROST
    status = room_status(hass)
    assert status["window"]["source"] == "sensor" and status["window"]["sensors"] == ["Bedroom window"]
    assert status["window_target"] == 21.0
    assert hass.states.get("climate.bedroom").attributes["window_open"] == "sensor"
    assert hass.states.get("climate.bedroom").attributes["temperature"] == 21.0

    # A new target while it's open is what it goes back to; the valve stays down.
    await client.send_json({"id": 3, "type": "hive_local/rooms/set_target", "room_id": room["id"], "temperature": 22})
    assert (await client.receive_json())["success"]
    assert target(hass) == FROST and room_status(hass)["window_target"] == 22.0

    # Something turns the valve up meanwhile (its schedule, someone at it): kept, and turned down again.
    valve(hass, 18.0, 19.0)
    await tick(hass, freezer, t0 + timedelta(minutes=3))
    assert target(hass) == FROST and room_status(hass)["window_target"] == 19.0

    # Closed: back to its target at once.
    hass.states.async_set(WINDOW, "off", {"device_class": "window", "friendly_name": "Bedroom window"})
    await hass.async_block_till_done(wait_background_tasks=True)
    assert target(hass) == 19.0 and room_status(hass)["window"] is None

    # Off while it's open keeps the real target for when it's turned on again.
    hass.states.async_set(WINDOW, "on", {"device_class": "window", "friendly_name": "Bedroom window"})
    await tick(hass, freezer, t0 + timedelta(minutes=5))
    await tick(hass, freezer, t0 + timedelta(minutes=6, seconds=30))
    assert target(hass) == FROST
    await rooms.async_set_mode(room["id"], "off")
    assert room_status(hass)["window"] is None and rooms._room(room["id"])["off_targets"] == {VALVE: 19.0}
    hass.states.async_set(WINDOW, "off", {"device_class": "window", "friendly_name": "Bedroom window"})
    await hass.async_block_till_done(wait_background_tasks=True)
    await rooms.async_set_mode(room["id"], "manual")
    assert target(hass) == 19.0
    await client.close()


@pytest.mark.freeze_time("2026-11-30 10:00:00")
async def test_the_valves_own_detection_stops_the_room_calling_for_heat(hass, mqtt_mock, freezer):
    t0 = datetime(2026, 11, 30, 10, 0, 0)
    entry, calls = await setup(hass, freezer, t0, detection="Open")
    rooms = hass.data["hive_local_rooms"]
    room = await rooms.async_save_room({"name": "Bedroom", "valves": [VALVE]})
    demand = entry.runtime_data.demand
    await demand.async_set_enabled(True)
    await tick(hass, freezer, t0 + timedelta(minutes=1))

    # The valve closed itself: we say so, leave its target alone, and don't fire the boiler.
    status = room_status(hass)
    assert status["window_method"] == "valves"
    assert status["window"]["source"] == "valve" and status["window"]["valves"] == ["Bedroom valve"]
    assert target(hass) == 21.0 and calls == []
    assert sets(mqtt_mock) == [] and not demand.calling

    # Closed again: the room (19° against 21°) calls for heat.
    hass.states.async_set(DETECTION, "Closed")
    await tick(hass, freezer, t0 + timedelta(minutes=2))
    assert room_status(hass)["window"] is None
    assert [n.room for n in demand.calling] == ["Bedroom"]
    assert sets(mqtt_mock) and sets(mqtt_mock)[-1]["system_mode"] == "emergency_heating"
    assert room["id"]


@pytest.mark.freeze_time("2026-11-30 10:00:00")
async def test_a_sharp_drop_turns_the_room_down_for_a_while(hass, mqtt_mock, freezer):
    t0 = datetime(2026, 11, 30, 10, 0, 0)
    entry, calls = await setup(hass, freezer, t0)
    rooms = hass.data["hive_local_rooms"]
    room = await rooms.async_save_room({"name": "Bedroom", "valves": [VALVE]})
    assert room_status(hass)["window_method"] == "drop"
    await tick(hass, freezer, t0 + timedelta(seconds=30))

    # 1.5° down in two minutes: turned down for 30 minutes.
    valve(hass, 17.5, 21.0)
    await tick(hass, freezer, t0 + timedelta(minutes=2))
    assert target(hass) == FROST
    window = room_status(hass)["window"]
    assert window["source"] == "drop" and window["until"]

    # Still cold: held. Time's up: back to 21°.
    await tick(hass, freezer, t0 + timedelta(minutes=20))
    assert target(hass) == FROST
    await tick(hass, freezer, t0 + timedelta(minutes=33))
    assert target(hass) == 21.0 and room_status(hass)["window"] is None

    # With the toggle off, a drop does nothing.
    await rooms.async_save_room({"name": "Bedroom", "valves": [VALVE], "window_detection": False}, room["id"])
    valve(hass, 19.5, 21.0)
    await tick(hass, freezer, t0 + timedelta(minutes=34))
    valve(hass, 17.5, 21.0)
    await tick(hass, freezer, t0 + timedelta(minutes=35))
    assert target(hass) == 21.0 and room_status(hass)["window_method"] == "off"
