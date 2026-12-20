"""Download diagnostics (#12), end to end: the entry's and its devices' downloads over HA's
diagnostics API, on Z2M (mocked MQTT, an SLR2 with a room and a holiday) and on ZHA (the fake
zigpy receiver from test_zha_e2e).
"""

from __future__ import annotations

import json
from datetime import timedelta

import pytest
from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr, entity_registry as er
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import (
    MockConfigEntry,
    async_fire_mqtt_message,
    async_fire_time_changed,
)
from pytest_homeassistant_custom_component.components.diagnostics import (
    get_diagnostics_for_config_entry,
    get_diagnostics_for_device,
)
from test_zha_e2e import IEEE, _setup as zha_setup, receiver  # noqa: F401 (fixture)

TOPIC = "zigbee2mqtt/Receiver"
DUAL = {
    "system_mode_heat": "heat", "temperature_setpoint_hold_heat": False, "temperature_setpoint_hold_duration_heat": 0,
    "occupied_heating_setpoint_heat": 20, "local_temperature_heat": 19.5, "running_state_heat": "idle",
    "system_mode_water": "off", "temperature_setpoint_hold_water": False, "temperature_setpoint_hold_duration_water": 0,
    "occupied_heating_setpoint_water": 22, "local_temperature_water": 21, "running_state_water": "idle",
}
VALVE = "climate.bedroom_valve"


@pytest.fixture(autouse=True)
async def let_mqtt_settle(hass: HomeAssistant):
    yield
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=2))
    await hass.async_block_till_done()


@pytest.mark.freeze_time("2026-11-30 10:00:00")
async def test_z2m_entry_and_room_device(hass: HomeAssistant, mqtt_mock, hass_client) -> None:
    entry = MockConfigEntry(domain="hive_local", title="Receiver", unique_id=TOPIC, data={
        "transport": "z2m", "device": "Receiver", "base_topic": "zigbee2mqtt", "model": "slr2", "z2m_model": "SLR2c"})
    entry.add_to_hass(hass)
    other = MockConfigEntry(domain="zigbee_a", title="Valves")
    other.add_to_hass(hass)
    valve_device = dr.async_get(hass).async_get_or_create(
        config_entry_id=other.entry_id, identifiers={("zigbee_a", "bed")}, manufacturer="Danfoss", model="TRV001")
    er.async_get(hass).async_get_or_create("climate", "zigbee_a", "bed", device_id=valve_device.id,
                                           suggested_object_id="bedroom_valve", config_entry=other)
    hass.states.async_set(VALVE, "heat", {"current_temperature": 18.0, "temperature": 19.0, "hvac_action": "idle"})
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    async_fire_mqtt_message(hass, TOPIC, json.dumps(DUAL))
    await hass.async_block_till_done()
    room = await hass.data["hive_local_rooms"].async_save_room({"name": "Bedroom", "valves": [VALVE]})
    await entry.runtime_data.async_set_holiday(None)
    await hass.async_block_till_done()

    diag = await get_diagnostics_for_config_entry(hass, hass_client, entry)

    # The entry, with the transport and model, and the device id redacted where there is one.
    assert diag["entry"]["data"] == {"transport": "z2m", "device": "Receiver", "base_topic": "zigbee2mqtt",
                                     "model": "slr2", "z2m_model": "SLR2c"}
    assert diag["integration_version"]
    t = diag["transport"]
    assert t["type"] == "Z2MTransport" and t["multi_endpoint"] is True
    assert t["channels"] == ["heat", "water"]
    assert t["status"]["heat"]["current_temperature"] == 19.5
    assert t["last_seen"] is not None
    # The holiday's boost went out, so the last state message is still the one above.
    assert t["last_state_message"]["system_mode_water"] == "off"
    assert set(t) >= {"boost_deadlines", "resume", "last_read", "started"}
    assert diag["holiday"]["heat"]["until"] is None and diag["holiday"]["heat"]["restore_mode"] == "schedule"
    assert set(diag["boost_defaults"]) >= {"heat"}
    assert diag["preheat"] is not None and diag["demand"] is not None
    assert diag["health"]["issues"] == []
    assert [r["name"] for r in diag["rooms"]] == ["Bedroom"]
    assert diag["house_settings"]["onboarded"] is False and diag["house_settings"]["output_kw"] is None
    assert diag["tidy"] == {}
    ids = {e["entity_id"] for e in diag["entities"]}
    assert {"climate.receiver_heating", "water_heater.receiver_hot_water", "climate.bedroom"} <= ids
    # Nothing in the download carries the receiver's unique id (its topic is in the entry's data,
    # which is what a bug report needs).
    assert "unique_id" not in json.dumps(diag["entry"])

    # The room's own device: the same, plus the device and its room.
    devices, entities = dr.async_get(hass), er.async_get(hass)
    room_device = devices.async_get(entities.async_get("climate.bedroom").device_id)
    diag = await get_diagnostics_for_device(hass, hass_client, entry, room_device)
    assert diag["device"]["name"] == "Bedroom" and diag["device"]["model"] == "Room"
    assert diag["room"]["id"] == room["id"] and diag["room"]["valves"] == [VALVE]
    assert diag["room_entities"] == ["climate.bedroom"]
    assert diag["transport"]["type"] == "Z2MTransport"

    # The receiver's device: no room.
    receiver_device = devices.async_get(entities.async_get("climate.receiver_heating").device_id)
    diag = await get_diagnostics_for_device(hass, hass_client, entry, receiver_device)
    assert "room" not in diag and diag["device"]["name"] == "Receiver"

    await entry.runtime_data.holiday.async_cancel()
    assert await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()


async def test_zha(hass: HomeAssistant, receiver, hass_client) -> None:  # noqa: F811
    entry = await zha_setup(hass)
    diag = await get_diagnostics_for_config_entry(hass, hass_client, entry)

    assert diag["entry"]["data"]["device_id"] == "**REDACTED**"
    t = diag["transport"]
    assert t["type"] == "ZHATransport"
    assert t["thermostat_endpoints"] == {"heat": 5}
    assert t["endpoints"]["5"]["in_clusters"] == ["0x0201"]
    assert t["attributes"]["heat"]["system_mode"] is not None
    assert t["attributes"]["heat"]["occupied_heating_setpoint"] == 2000
    assert set(t["versions"]) >= {"zigpy"}
    assert str(IEEE) not in json.dumps(diag)

    assert await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()
