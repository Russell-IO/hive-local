"""Pre-heating a room, end to end: HA core + mocked MQTT (a Z2M OTR1) and a Hive valve from
"another integration". On its valves' schedule, the room's valves go to the coming
temperature early and the boiler is asked for heat (with "Rooms call for heat" off); turning
a valve, stopping it or leaving the schedule ends it.
"""
import json
from datetime import datetime, timedelta

import pytest
from homeassistant.core import ServiceCall
from homeassistant.helpers import device_registry as dr, entity_registry as er
from pytest_homeassistant_custom_component.common import (
    MockConfigEntry,
    async_fire_mqtt_message,
    async_fire_time_changed,
)

TOPIC = "zigbee2mqtt/Receiver"
HEAT_DAY = [{"time": "06:30", "setpoint": 20.0}, {"time": "22:30", "setpoint": 1.0}]
HEAT_WEEK = {d: HEAT_DAY for d in ("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday")}
# The room's schedule on its valves: 20° from 06:30, an old 5° "off" (frost protection) from 22:00.
ROOM_DAY = [{"time": "06:30", "setpoint": 20.0}, {"time": "22:00", "setpoint": 5.0}]
ROOM_WEEK = {d: ROOM_DAY for d in HEAT_WEEK}
SCHEDULE = {"system_mode": "heat", "temperature_setpoint_hold": False, "temperature_setpoint_hold_duration": 0,
            "occupied_heating_setpoint": 1, "local_temperature": 15, "running_state": "idle"}
VALVE = "climate.bedroom_valve"
T0 = datetime(2026, 11, 30, 4, 0, 0)  # a Monday, 2½ h before the room's 06:30 rise


def sets(mqtt_mock):
    return [json.loads(c.args[1]) for c in mqtt_mock.async_publish.call_args_list if c.args[0] == f"{TOPIC}/set"]


async def report(hass, state):
    async_fire_mqtt_message(hass, TOPIC, json.dumps(state))
    await hass.async_block_till_done()


async def tick(hass, freezer, when):
    freezer.move_to(when)
    async_fire_time_changed(hass, when)
    await hass.async_block_till_done()


def set_valve(hass, target, current=16.0):
    hass.states.async_set(VALVE, "heat", {"friendly_name": "Bedroom valve", "current_temperature": current,
                                          "temperature": target, "hvac_action": "idle"})


async def setup(hass, freezer):
    await hass.config.async_set_time_zone("UTC")
    freezer.move_to(T0)
    entry = MockConfigEntry(domain="hive_local", title="Receiver", data={
        "transport": "z2m", "device": "Receiver", "base_topic": "zigbee2mqtt", "model": "slr1", "z2m_model": "OTR1"})
    entry.add_to_hass(hass)
    other = MockConfigEntry(domain="zigbee_a", title="ZHA")
    other.add_to_hass(hass)
    device = dr.async_get(hass).async_get_or_create(
        config_entry_id=other.entry_id, identifiers={("zigbee_a", "bedroom")}, manufacturer="Danfoss", model="TRV001")
    er.async_get(hass).async_get_or_create("climate", "zigbee_a", "bedroom-climate", device_id=device.id,
                                           suggested_object_id="bedroom_valve", config_entry=other)
    set_valve(hass, 12.0)  # on the schedule's frost protection overnight
    calls: list[ServiceCall] = []

    async def set_temperature(call: ServiceCall) -> None:
        calls.append(call)
        state = hass.states.get(call.data["entity_id"])
        hass.states.async_set(state.entity_id, state.state, {**state.attributes, "temperature": call.data["temperature"]})

    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    hass.services.async_register("climate", "set_temperature", set_temperature)
    rooms = hass.data["hive_local_rooms"]
    room = await rooms.async_save_room({"name": "Bedroom", "valves": [VALVE]})
    room["mode"] = "schedule"  # on its valves' schedule (switching the fake valve's mode isn't the point here)
    entry.runtime_data.preheat.schedule_seen("heat", HEAT_WEEK)
    preheat = hass.data["hive_local_room_preheat"]
    preheat.schedule_seen(room["id"], ROOM_WEEK)
    # Learned: this room warms 2° an hour (learning itself is tested in test_preheat.py).
    from custom_components.hive_local.heating.preheat import Rate

    st = preheat._room_state(room["id"])
    st.rate, st.rate_known = Rate(2.0, 3), True
    await report(hass, SCHEDULE)
    return entry, room, calls, preheat


def room_status(hass):
    return hass.data["hive_local_rooms"].status()["rooms"][0]


@pytest.mark.freeze_time("2026-11-30 04:00:00")
async def test_room_preheat_warms_the_room_early_and_fires_the_boiler(hass, mqtt_mock, freezer, hass_ws_client):
    entry, room, calls, preheat = await setup(hass, freezer)
    demand = entry.runtime_data.demand
    assert hass.states.get("switch.receiver_rooms_call_for_heat").state == "off"

    client = await hass_ws_client(hass)
    await client.send_json({"id": 1, "type": "hive_local/rooms/preheat", "room_id": room["id"], "enabled": True})
    msg = await client.receive_json()
    assert msg["success"], msg
    await client.close()
    # 4° to go at 2° an hour is 2 h 10 min: capped at the 2 h limit, so it starts at 04:30.
    await tick(hass, freezer, T0 + timedelta(minutes=1))
    info = room_status(hass)["preheat"]
    assert info["enabled"] and info["schedule_known"] and info["active_for"] is None
    assert info["next"] is None  # 06:30 is still further off than the 2 h limit
    await tick(hass, freezer, T0 + timedelta(minutes=29, seconds=50))
    assert room_status(hass)["preheat"]["next"] is None and calls == []

    # From 04:30 (the next minute's check): the valve goes to 20° and the boiler is asked for heat,
    # though the heating's schedule is off.
    await tick(hass, freezer, T0 + timedelta(minutes=31))
    assert [c.data["temperature"] for c in calls] == [20.0]
    info = room_status(hass)["preheat"]
    assert info["active_for"] == "06:30" and info["setpoint"] == 20.0
    assert info["next"] == {"at": "06:30", "setpoint": 20.0, "start": "04:30", "skipped": False}
    assert hass.states.get("climate.bedroom").attributes["preheat"] == "06:30"
    boost = sets(mqtt_mock)[-1]
    assert boost["system_mode"] == "emergency_heating" and boost["occupied_heating_setpoint"] >= 20
    await report(hass, {**SCHEDULE, "system_mode": "emergency_heating", "temperature_setpoint_hold": True,
                        "temperature_setpoint_hold_duration": boost["temperature_setpoint_hold_duration"],
                        "occupied_heating_setpoint": boost["occupied_heating_setpoint"], "running_state": "heat"})
    await tick(hass, freezer, T0 + timedelta(minutes=32))
    assert demand.is_active and demand.rooms_heating() == ["Bedroom"]

    # Someone turns the valve down: the pre-heat ends at once (not at the next minute's check)
    # and that change is left alone.
    set_valve(hass, 17.0)
    await hass.async_block_till_done()
    info = room_status(hass)["preheat"]
    assert info["active_for"] is None and info["next"]["skipped"]
    assert len(calls) == 1  # we didn't put it back
    # Nothing calls for heat now ("Rooms call for heat" is off): the boiler's boost is cancelled.
    assert sets(mqtt_mock)[-1] == {"system_mode": "heat", "temperature_setpoint_hold": False}
    await tick(hass, freezer, T0 + timedelta(minutes=40))
    assert len(calls) == 1  # nor start again


@pytest.mark.freeze_time("2026-11-30 04:00:00")
async def test_room_preheat_stop_and_leaving_the_schedule_put_the_valves_back(hass, mqtt_mock, freezer):
    entry, room, calls, preheat = await setup(hass, freezer)
    await preheat.async_set(room["id"], enabled=True)
    await tick(hass, freezer, T0 + timedelta(minutes=31))
    assert calls[-1].data["temperature"] == 20.0

    # Stop: the valve goes back to what the schedule holds now (the old 5° off is frost protection, 12°).
    await preheat.async_stop(room["id"])
    await hass.async_block_till_done()
    info = preheat.as_dict(room["id"])
    assert info["active_for"] is None and info["next"]["skipped"]
    assert calls[-1].data["temperature"] == 12.0

    # Turned off and on again: it starts again; Manual mid-way puts the valve back first.
    await preheat.async_set(room["id"], enabled=False)
    await preheat.async_set(room["id"], enabled=True)
    await tick(hass, freezer, T0 + timedelta(minutes=33))
    assert calls[-1].data["temperature"] == 20.0
    await hass.data["hive_local_rooms"].async_set_mode(room["id"], "manual")
    await hass.async_block_till_done()
    assert calls[-1].data["temperature"] == 12.0
    assert room_status(hass)["preheat"]["active_for"] is None


@pytest.mark.freeze_time("2026-11-30 04:00:00")
async def test_room_preheat_hands_over_to_the_schedule(hass, mqtt_mock, freezer):
    entry, room, calls, preheat = await setup(hass, freezer)
    await preheat.async_set(room["id"], enabled=True)
    await tick(hass, freezer, T0 + timedelta(minutes=31))
    assert len(calls) == 1
    # 06:30: the valves' own schedule takes over at the same 20°; nothing is sent.
    await tick(hass, freezer, T0 + timedelta(hours=2, minutes=30, seconds=5))
    assert room_status(hass)["preheat"]["active_for"] is None
    assert len(calls) == 1
    # A room boost mid pre-heat (another morning) takes over and puts the schedule's temperature back after.
    preheat.schedule_seen(room["id"], {"tuesday": ROOM_DAY})
    await tick(hass, freezer, T0 + timedelta(days=1, minutes=31))
    assert calls[-1].data["temperature"] == 20.0
    boosts = hass.data["hive_local_room_boosts"]
    await boosts.async_boost(room["id"], 15, 22)
    await hass.async_block_till_done()
    assert room_status(hass)["preheat"]["active_for"] is None
    await boosts.async_cancel(room["id"])
    assert calls[-1].data["temperature"] == 12.0
