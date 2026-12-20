"""Back to schedule, end to end: HA core + mocked MQTT (a Z2M OTR1) and Hive valves from
"another integration". `hive_local/back_to_schedule` on the receiver (Manual, Off, a boost
from Manual: one write, never back to Manual first) and `hive_local/rooms/back_to_schedule`
(a room boost ends, then the valves follow their own schedule).
"""
import json
from datetime import timedelta
from unittest.mock import AsyncMock, patch

import pytest
from pytest_homeassistant_custom_component.common import async_fire_mqtt_message, async_fire_time_changed
from test_room_climate_e2e import BED, BED2, TOPIC, setup, targets

SCHEDULE_PAYLOAD = {"system_mode": "heat", "temperature_setpoint_hold": False}
STATE = {"system_mode": "heat", "temperature_setpoint_hold": False, "temperature_setpoint_hold_duration": 0,
         "occupied_heating_setpoint": 16, "local_temperature": 17, "running_state": "idle"}
MANUAL = {**STATE, "temperature_setpoint_hold": True, "temperature_setpoint_hold_duration": 65535, "occupied_heating_setpoint": 20}
BOOST = {**STATE, "system_mode": "emergency_heating", "temperature_setpoint_hold": True,
         "temperature_setpoint_hold_duration": 30, "occupied_heating_setpoint": 22}


async def settle(hass, freezer) -> None:
    """Let the integrations' periodic timers run before the test ends."""
    freezer.tick(timedelta(minutes=1))
    async_fire_time_changed(hass)
    await hass.async_block_till_done()


def sets(mqtt_mock) -> list[dict]:
    return [json.loads(c.args[1]) for c in mqtt_mock.async_publish.call_args_list if c.args[0] == f"{TOPIC}/set"]


@pytest.mark.freeze_time("2026-11-30 10:00:00")
async def test_receiver_back_to_schedule(hass, mqtt_mock, freezer, hass_ws_client):
    entry, _calls = await setup(hass)
    client = await hass_ws_client(hass)
    msg_id = 0

    async def back(state: dict) -> list[dict]:
        nonlocal msg_id
        async_fire_mqtt_message(hass, TOPIC, json.dumps(state))
        await hass.async_block_till_done()
        mqtt_mock.async_publish.reset_mock()
        msg_id += 1
        await client.send_json({"id": msg_id, "type": "hive_local/back_to_schedule", "entry_id": entry.entry_id, "channel": "heat"})
        msg = await client.receive_json()
        assert msg["success"], msg
        return sets(mqtt_mock)

    assert await back(MANUAL) == [SCHEDULE_PAYLOAD]
    assert await back({**STATE, "system_mode": "off"}) == [SCHEDULE_PAYLOAD]
    # Already on it: nothing sent.
    assert await back(STATE) == []
    # A boost started from Manual (cancelling would go back to Manual): straight to the schedule.
    async_fire_mqtt_message(hass, TOPIC, json.dumps(MANUAL))
    await hass.async_block_till_done()
    assert await back(BOOST) == [SCHEDULE_PAYLOAD]
    await settle(hass, freezer)


@pytest.mark.freeze_time("2026-11-30 10:00:00")
async def test_room_back_to_schedule(hass, mqtt_mock, freezer, hass_ws_client):
    _entry, calls = await setup(hass)
    rooms = hass.data["hive_local_rooms"]
    room = await rooms.async_save_room({"name": "Bedroom", "valves": [BED, BED2]})
    await hass.async_block_till_done()
    client = await hass_ws_client(hass)

    # Off, then boosted to 22°.
    await rooms.async_set_mode(room["id"], "off")
    await client.send_json({"id": 1, "type": "hive_local/rooms/boost", "room_id": room["id"], "minutes": 60, "temperature": 22})
    assert (await client.receive_json())["success"]
    assert hass.data["hive_local_room_boosts"].get(room["id"]) is not None

    calls.clear()
    mode = AsyncMock(return_value={"failed": []})
    with patch("custom_components.hive_local.valves.valve_schedule.async_set_room_schedule_mode", mode):
        await client.send_json({"id": 2, "type": "hive_local/rooms/back_to_schedule", "room_id": room["id"]})
        msg = await client.receive_json()
    assert msg["success"], msg
    assert msg["result"] == {"failed": []}
    # The boost ends (frost protection back, as before it), then Off gives the valves their own targets back.
    assert hass.data["hive_local_room_boosts"].get(room["id"]) is None
    assert targets(calls) == [(BED, 12.0), (BED2, 12.0), (BED, 19.0), (BED2, 19.0)]
    # And they follow their own schedule.
    assert mode.await_args.args[2:] == (room["id"], True)
    assert rooms.status()["rooms"][0]["mode"] == "schedule"
    await hass.async_block_till_done()
    assert hass.states.get("climate.bedroom").state == "auto"

    # An unknown room.
    await client.send_json({"id": 3, "type": "hive_local/rooms/back_to_schedule", "room_id": "nope"})
    assert (await client.receive_json())["error"]["code"] == "invalid"
    await settle(hass, freezer)
