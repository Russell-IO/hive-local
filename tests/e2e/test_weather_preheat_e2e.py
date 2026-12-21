"""Weather-aware pre-heat and early stop (#121) end to end: HA core + mocked MQTT, a Z2M OTR1."""
import json
from datetime import datetime, timedelta
from unittest.mock import AsyncMock

import pytest
from pytest_homeassistant_custom_component.common import (
    MockConfigEntry,
    async_fire_mqtt_message,
    async_fire_time_changed,
)

from custom_components.hive_local.heating.preheat import Cooling, Rate
from custom_components.hive_local.settings import DATA_SETTINGS

TOPIC = "zigbee2mqtt/Receiver"
DAY = [{"time": "06:30", "setpoint": 20.0}, {"time": "09:00", "setpoint": 16.0},
       {"time": "17:00", "setpoint": 21.0}, {"time": "22:30", "setpoint": 1.0}]
DAYS = ("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday")
SCHEDULE = {"system_mode": "heat", "temperature_setpoint_hold": False, "temperature_setpoint_hold_duration": 0,
            "occupied_heating_setpoint": 1, "local_temperature": 17, "running_state": "idle"}


def sets(mqtt_mock):
    return [json.loads(c.args[1]) for c in mqtt_mock.async_publish.call_args_list if c.args[0] == f"{TOPIC}/set"]


def boosts(mqtt_mock):
    return [p for p in sets(mqtt_mock) if p.get("system_mode") == "emergency_heating"]


def overrides(mqtt_mock):
    return [p for p in sets(mqtt_mock) if set(p) == {"occupied_heating_setpoint"}]


async def setup(hass, mqtt_mock, freezer, at):
    await hass.config.async_set_time_zone("UTC")
    entry = MockConfigEntry(domain="hive_local", title="Receiver", data={
        "transport": "z2m", "device": "Receiver", "base_topic": "zigbee2mqtt", "model": "slr1", "z2m_model": "OTR1"})
    freezer.move_to(at)
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    preheat = entry.runtime_data.preheat
    preheat.schedule_seen("heat", {d: DAY for d in DAYS})
    entry.runtime_data.transport.async_read = AsyncMock(return_value=({d: DAY for d in DAYS}, True))
    hass.states.async_set("sensor.outside", "10", {"unit_of_measurement": "°C", "device_class": "temperature"})
    hass.data[DATA_SETTINGS].outdoor_entity = "sensor.outside"
    return entry, preheat


async def tick(hass, freezer, at):
    freezer.move_to(at)
    async_fire_time_changed(hass, at)
    await hass.async_block_till_done()


@pytest.mark.freeze_time("2026-11-23 04:30:00")
async def test_cold_morning_starts_earlier(hass, mqtt_mock, freezer):
    monday = datetime(2026, 11, 23, 4, 30)
    entry, preheat = await setup(hass, mqtt_mock, freezer, monday)
    async_fire_mqtt_message(hass, TOPIC, json.dumps(SCHEDULE))
    await hass.async_block_till_done()
    # 1 °C an hour at 0° outside, 2 at 10°.
    preheat.rate = Rate(1.5, 9, 0.1, 1.0, (0.0, 10.0))
    await preheat.async_set_enabled(True)
    await hass.async_block_till_done()
    # 10° outside: 17 → 20 at 2 °C/h is 100 min, and 06:30 is 120 min off: not yet.
    assert boosts(mqtt_mock) == []
    info = preheat.as_dict()
    assert info["outdoor"] == 10 and info["rate_now"] == 2.0 and info["next"]["start"] == "04:50"

    # 0° outside: 1 °C an hour needs 190 min, capped at 120: start now.
    hass.states.async_set("sensor.outside", "0", {"unit_of_measurement": "°C", "device_class": "temperature"})
    await tick(hass, freezer, monday + timedelta(minutes=1))
    b = boosts(mqtt_mock)
    assert len(b) == 1 and b[0]["occupied_heating_setpoint"] == 20.0
    switch = hass.states.get("switch.receiver_pre_heat")
    assert switch.attributes["warm_up_rate_per_outdoor_degree"] == 0.1
    assert switch.attributes["warm_up_rate_now"] == 1.0


@pytest.mark.freeze_time("2026-11-23 22:00:00")
async def test_early_stop(hass, mqtt_mock, freezer, hass_ws_client):
    monday = datetime(2026, 11, 23, 22, 0)
    entry, preheat = await setup(hass, mqtt_mock, freezer, monday)
    warm = {**SCHEDULE, "occupied_heating_setpoint": 21, "local_temperature": 21}
    async_fire_mqtt_message(hass, TOPIC, json.dumps(warm))
    await hass.async_block_till_done()
    assert hass.states.get("switch.receiver_early_stop").state == "off"
    assert float(hass.states.get("number.receiver_early_stop_at_most").state) == 30
    preheat.cooling = Cooling(1.0, None, 3)  # 0.5 °C in 30 min

    # On from the panel: 22:30 off is 30 min away, and it coasts for 30 min: turn down now.
    client = await hass_ws_client(hass)
    await client.send_json({"id": 1, "type": "hive_local/preheat", "entry_id": entry.entry_id, "channel": "heat", "early_stop": True})
    msg = await client.receive_json()
    assert msg["success"], msg
    await hass.async_block_till_done()
    assert hass.states.get("switch.receiver_early_stop").state == "on"
    assert overrides(mqtt_mock) == [{"occupied_heating_setpoint": 5.0}]
    async_fire_mqtt_message(hass, TOPIC, json.dumps({**warm, "occupied_heating_setpoint": 5}))
    await hass.async_block_till_done()
    info = preheat.as_dict()["early_stop"]
    assert info["stopping_for"] == "22:30"
    climate = next(s for s in hass.states.async_all("climate"))
    assert climate.attributes["early_stop"] is True

    # Another tick: nothing more sent. At 22:30 the schedule takes over.
    await tick(hass, freezer, monday + timedelta(minutes=10))
    assert len(overrides(mqtt_mock)) == 1
    await tick(hass, freezer, monday + timedelta(minutes=31))
    assert preheat.as_dict()["early_stop"]["stopping_for"] is None
    await client.close()


@pytest.mark.freeze_time("2026-11-23 22:00:00")
async def test_early_stop_left_alone_when_turned_or_rooms_call(hass, mqtt_mock, freezer):
    monday = datetime(2026, 11, 23, 22, 0)
    entry, preheat = await setup(hass, mqtt_mock, freezer, monday)
    warm = {**SCHEDULE, "occupied_heating_setpoint": 21, "local_temperature": 21}
    async_fire_mqtt_message(hass, TOPIC, json.dumps(warm))
    await hass.async_block_till_done()
    preheat.cooling = Cooling(1.0, None, 3)

    # Rooms calling for heat: hold off.
    preheat.rooms_calling = lambda: True
    await preheat.async_set_early_stop(True)
    await hass.async_block_till_done()
    assert overrides(mqtt_mock) == []
    preheat.rooms_calling = lambda: False

    await tick(hass, freezer, monday + timedelta(minutes=1))
    assert len(overrides(mqtt_mock)) == 1
    async_fire_mqtt_message(hass, TOPIC, json.dumps({**warm, "occupied_heating_setpoint": 5}))
    await hass.async_block_till_done()
    # Someone turns it back up after the settle window: left alone for this drop.
    await tick(hass, freezer, monday + timedelta(minutes=5))
    async_fire_mqtt_message(hass, TOPIC, json.dumps({**warm, "occupied_heating_setpoint": 21}))
    await hass.async_block_till_done()
    assert preheat.as_dict()["early_stop"]["stopping_for"] is None
    await tick(hass, freezer, monday + timedelta(minutes=6))
    assert len(overrides(mqtt_mock)) == 1
    assert preheat.as_dict()["early_stop"]["next"]["skipped"] is True

    # Turning it off mid-way puts the schedule's temperature back.
    await tick(hass, freezer, monday + timedelta(days=1))  # Tuesday 22:00
    await tick(hass, freezer, monday + timedelta(days=1, minutes=1))
    assert len(overrides(mqtt_mock)) == 2
    async_fire_mqtt_message(hass, TOPIC, json.dumps({**warm, "occupied_heating_setpoint": 5}))
    await hass.async_block_till_done()
    await preheat.async_set_early_stop(False)
    await hass.async_block_till_done()
    assert overrides(mqtt_mock)[-1] == {"occupied_heating_setpoint": 21.0}
