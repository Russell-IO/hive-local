"""Rooms end to end: Hive radiator valves that belong to other integrations.

The valves are a ZHA one (model TRV001, made by "Danfoss") and a Z2M one (UK7004240),
each with a battery sensor, plus a non-Hive valve that must never be offered. Rooms only
use their Home Assistant entities, so the valves are registry entries and states, and
`climate.set_temperature` / `button.press` are mocked services.
"""

from __future__ import annotations

from datetime import timedelta
from unittest.mock import patch

import pytest
from homeassistant.core import HomeAssistant, ServiceCall
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.setup import async_setup_component
from custom_components.hive_local import valve_schedule
from custom_components.hive_local.rooms import RoomError
from pytest_homeassistant_custom_component.common import (
    MockConfigEntry,
    async_fire_time_changed,
    async_mock_service,
)

LOUNGE_ZHA = "climate.lounge_valve"
LOUNGE_Z2M = "climate.lounge_window_valve"
OTHER = "climate.other_valve"
BEDROOM_SENSOR = "sensor.bedroom_temperature"


def add_valve(hass, entry, object_id, *, model, model_id=None, manufacturer, area_id, current, target, battery,
              action="idle", identify=False, identifiers=None):
    devices = dr.async_get(hass)
    device = devices.async_get_or_create(
        config_entry_id=entry.entry_id,
        identifiers=identifiers or {(entry.domain, object_id)},
        manufacturer=manufacturer,
        model=model,
        model_id=model_id,
        name=object_id.replace("_", " ").title(),
    )
    devices.async_update_device(device.id, area_id=area_id)
    entities = er.async_get(hass)
    climate = entities.async_get_or_create(
        "climate", entry.domain, f"{object_id}-climate", device_id=device.id, suggested_object_id=object_id,
        config_entry=entry,
    )
    hass.states.async_set(climate.entity_id, "heat", {
        "friendly_name": object_id.replace("_", " ").title(),
        "current_temperature": current, "temperature": target, "hvac_action": action,
    })
    if battery is not None:
        sensor = entities.async_get_or_create(
            "sensor", entry.domain, f"{object_id}-battery", device_id=device.id,
            suggested_object_id=f"{object_id}_battery", original_device_class="battery", config_entry=entry,
        )
        hass.states.async_set(sensor.entity_id, str(battery), {"device_class": "battery", "unit_of_measurement": "%"})
    if identify:
        entities.async_get_or_create(
            "button", entry.domain, f"{object_id}-identify", device_id=device.id,
            suggested_object_id=f"{object_id}_identify", original_device_class="identify", config_entry=entry,
        )
    return climate.entity_id


async def test_rooms(hass: HomeAssistant, hass_ws_client, hass_storage) -> None:
    receiver = MockConfigEntry(domain="hive_local", title="Receiver", data={
        "transport": "z2m", "device": "Receiver", "base_topic": "zigbee2mqtt", "model": "slr1", "z2m_model": "OTR1"})
    receiver.add_to_hass(hass)
    # A room kept per receiver by 0.3.0/0.3.1: imported once, then its store removed.
    hass_storage[f"hive_local.rooms.{receiver.entry_id}"] = {
        "version": 1, "key": f"hive_local.rooms.{receiver.entry_id}",
        "data": {"rooms": [{"id": "old123", "name": "Study", "valves": [], "sensor": None}]},
    }

    # Stand-ins for ZHA and Z2M. Not those domains: hive_local would wait for them to set
    # up (they're after_dependencies), and they can't without a radio or broker.
    zha = MockConfigEntry(domain="zigbee_a", title="ZHA")
    zha.add_to_hass(hass)
    z2m = MockConfigEntry(domain="zigbee_b", title="Zigbee2MQTT")
    z2m.add_to_hass(hass)
    lounge = ar.async_get(hass).async_create("Lounge")
    bedroom = ar.async_get(hass).async_create("Bedroom")
    assert add_valve(hass, zha, "lounge_valve", model="TRV001", manufacturer="Danfoss", area_id=lounge.id,
                     current=18.5, target=20, battery=80, identify=True) == LOUNGE_ZHA
    assert add_valve(hass, z2m, "lounge_window_valve", model="Radiator valve with thermostat",
                     model_id="UK7004240", manufacturer="Hive", area_id=lounge.id,
                     current=19.5, target=21, battery=15, action="heating") == LOUNGE_Z2M
    bedroom_valve = add_valve(hass, zha, "bedroom_valve", model="TRV003", manufacturer="Danfoss",
                              area_id=bedroom.id, current=17, target=18, battery=None)
    assert add_valve(hass, zha, "other_valve", model="eTRV0100", manufacturer="Danfoss", area_id=lounge.id,
                     current=20, target=20, battery=90) == OTHER
    sensor = er.async_get(hass).async_get_or_create(
        "sensor", "zigbee_a", "bedroom-temp", suggested_object_id="bedroom_temperature", config_entry=zha)
    er.async_get(hass).async_update_entity(sensor.entity_id, area_id=bedroom.id)
    hass.states.async_set(BEDROOM_SENSOR, "16.4", {"device_class": "temperature", "friendly_name": "Bedroom temperature"})

    assert await async_setup_component(hass, "hive_local", {})
    await hass.async_block_till_done()
    assert f"hive_local.rooms.{receiver.entry_id}" not in hass_storage
    client = await hass_ws_client(hass)

    async def ws(msg_id: int, **msg):
        await client.send_json({"id": msg_id, **msg})
        reply = await client.receive_json()
        while reply.get("type") == "event":
            reply = await client.receive_json()
        return reply

    # Only Hive valves, sorted by area; the valve's own temperature reading isn't offered.
    msg = await ws(1, type="hive_local/rooms/candidates")
    assert msg["success"], msg
    assert [v["entity_id"] for v in msg["result"]["valves"]] == [bedroom_valve, LOUNGE_ZHA, LOUNGE_Z2M]
    assert [s["entity_id"] for s in msg["result"]["sensors"]] == [BEDROOM_SENSOR]
    assert msg["result"]["receivers"] == [{"entry_id": receiver.entry_id, "name": "Receiver"}]

    # A suggestion per area with free valves (the imported Study has none).
    msg = await ws(2, type="hive_local/rooms/suggest")
    assert msg["result"]["rooms"] == [
        {"name": "Bedroom", "valves": [bedroom_valve], "sensor": BEDROOM_SENSOR},
        {"name": "Lounge", "valves": [LOUNGE_ZHA, LOUNGE_Z2M], "sensor": None},
    ]

    # Not a Hive valve: refused.
    msg = await ws(3, type="hive_local/rooms/save", name="Lounge", valves=[OTHER])
    assert not msg["success"] and msg["error"]["code"] == "invalid"

    # Live status follows the valves.
    await client.send_json({"id": 4, "type": "hive_local/rooms/subscribe"})
    assert (await client.receive_json())["success"]
    first = await client.receive_json()
    assert [r["name"] for r in first["event"]["rooms"]] == ["Study"]
    assert first["event"]["rooms"][0]["receiver"] == receiver.entry_id

    msg = await ws(5, type="hive_local/rooms/save", name="  Lounge ", valves=[LOUNGE_ZHA, LOUNGE_Z2M])
    assert msg["success"], msg
    room = msg["result"]["room"]
    assert room["name"] == "Lounge" and room["receiver"] == receiver.entry_id

    status = {r["name"]: r for r in hass.data["hive_local_rooms"].status()["rooms"]}["Lounge"]
    assert status["current_temperature"] == 19.0 and status["temperature_source"] == "valves"
    assert status["target"] is None and status["target_range"] == [20, 21]
    assert status["heating"] is True and status["heating_valves"] == [LOUNGE_Z2M]
    assert status["lowest_battery"] == 15 and status["battery_low"] is True

    # One valve stops responding: the subscription sends the change.
    hass.states.async_set(LOUNGE_Z2M, "unavailable")
    await hass.async_block_till_done()
    event = await client.receive_json()
    while not any(r["name"] == "Lounge" and r["unavailable"] for r in event["event"]["rooms"]):
        event = await client.receive_json()
    hass.states.async_set(LOUNGE_Z2M, "heat", {"current_temperature": 19.5, "temperature": 21, "hvac_action": "heating"})
    await hass.async_block_till_done()

    # Room target → every valve; one refusing is reported, not fatal.
    calls: list[ServiceCall] = []

    async def set_temperature(call: ServiceCall) -> None:
        calls.append(call)
        if call.data["entity_id"] == LOUNGE_Z2M:
            raise HomeAssistantError("asleep")

    hass.services.async_register("climate", "set_temperature", set_temperature)
    msg = await ws(6, type="hive_local/rooms/set_target", room_id=room["id"], temperature=21.5)
    assert msg["success"], msg
    assert msg["result"]["failed"] == [LOUNGE_Z2M]
    assert [(c.data["entity_id"], c.data["temperature"]) for c in calls] == [(LOUNGE_ZHA, 21.5), (LOUNGE_Z2M, 21.5)]

    # Identify: only where the valve has an Identify button.
    presses = async_mock_service(hass, "button", "press")
    msg = await ws(7, type="hive_local/rooms/identify", entity_id=LOUNGE_ZHA)
    assert msg["success"], msg
    assert [c.data["entity_id"] for c in presses] == ["button.lounge_valve_identify"]
    msg = await ws(8, type="hive_local/rooms/identify", entity_id=LOUNGE_Z2M)
    assert not msg["success"] and "Identify" in msg["error"]["message"]

    # Devices tab: every Hive valve with its room.
    msg = await ws(9, type="hive_local/rooms/valves")
    rooms_of = {v["entity_id"]: v["room"] for v in msg["result"]["valves"]}
    assert rooms_of == {bedroom_valve: None, LOUNGE_ZHA: "Lounge", LOUNGE_Z2M: "Lounge"}

    # Edit (add the sensor and a valve) and delete; both are stored.
    msg = await ws(10, type="hive_local/rooms/save", room_id=room["id"], name="Lounge",
                   valves=[LOUNGE_ZHA, LOUNGE_Z2M, bedroom_valve], sensor=BEDROOM_SENSOR)
    assert msg["success"], msg
    assert hass.data["hive_local_rooms"].status()["rooms"][1]["current_temperature"] == 16.4
    msg = await ws(11, type="hive_local/rooms/delete", room_id="old123")
    assert msg["success"]
    await hass.async_block_till_done()
    stored = hass_storage["hive_local.rooms"]["data"]["rooms"]
    assert [r["name"] for r in stored] == ["Lounge"]
    assert stored[0]["sensor"] == BEDROOM_SENSOR


async def test_sonoff_trvzb_in_a_room(hass: HomeAssistant, hass_ws_client, caplog) -> None:
    """#62: a Sonoff TRVZB on Zigbee2MQTT goes in a room and takes the room's target; the
    Hive-only parts (its own schedule, the room sensor on the valve) leave it alone."""
    receiver = MockConfigEntry(domain="hive_local", title="Receiver", data={
        "transport": "z2m", "device": "Receiver", "base_topic": "zigbee2mqtt", "model": "slr1", "z2m_model": "OTR1"})
    receiver.add_to_hass(hass)
    zha = MockConfigEntry(domain="zigbee_a", title="ZHA")
    zha.add_to_hass(hass)
    z2m = MockConfigEntry(domain="zigbee_b", title="Zigbee2MQTT")
    z2m.add_to_hass(hass)
    # As Zigbee2MQTT's discovery registers it (checked on a real one, 2026-12-18).
    trvzb = add_valve(hass, z2m, "sonoff_valve", model="Zigbee thermostatic radiator valve", model_id="TRVZB",
                      manufacturer="SONOFF", area_id=None, current=18, target=21, battery=90, action="heating",
                      identifiers={("mqtt", "zigbee2mqtt_0x0ceff6fffe123456")})
    # The same valve on ZHA: not offered (only tried on Zigbee2MQTT).
    zha_trvzb = add_valve(hass, zha, "trv_zha", model="TRVZB", manufacturer="SONOFF", area_id=None,
                          current=18, target=21, battery=90, identifiers={("zha", "0c:ef:f6:ff:fe:65:43:21")})
    hive = add_valve(hass, zha, "hall_valve", model="TRV001", manufacturer="Danfoss", area_id=None,
                     current=19, target=20, battery=80)
    entities = er.async_get(hass)
    # The Hive valve's external room sensor number (ZHA's Danfoss Ally entity, °C).
    hive_number = entities.async_get_or_create(
        "number", "zigbee_a", "00:15:bc:00:1a:01:02:04-1-external_measured_room_sensor",
        device_id=entities.async_get(hive).device_id, translation_key="external_temperature_sensor",
        suggested_object_id="hall_valve_external_temperature_sensor", config_entry=zha).entity_id
    hass.states.async_set(hive_number, "-80.0", {"min": -80, "max": 35, "step": 0.01, "unit_of_measurement": "°C"})
    sensor = entities.async_get_or_create(
        "sensor", "zigbee_a", "room-a-temp", suggested_object_id="room_a_temperature", config_entry=zha).entity_id
    hass.states.async_set(sensor, "18.2", {"device_class": "temperature", "unit_of_measurement": "°C"})
    set_values = async_mock_service(hass, "number", "set_value")
    set_temperatures = async_mock_service(hass, "climate", "set_temperature")

    assert await async_setup_component(hass, "hive_local", {})
    await hass.async_block_till_done()
    client = await hass_ws_client(hass)

    async def ws(msg_id: int, **msg):
        await client.send_json({"id": msg_id, **msg})
        reply = await client.receive_json()
        while reply.get("type") == "event":
            reply = await client.receive_json()
        return reply

    msg = await ws(1, type="hive_local/rooms/candidates")
    valves = {v["entity_id"]: v for v in msg["result"]["valves"]}
    assert set(valves) == {trvzb, hive}
    assert valves[trvzb]["kind"] == "sonoff_trvzb" and valves[trvzb]["capabilities"] == []
    assert valves[hive]["capabilities"] == ["clock", "room_sensor", "schedule"]
    msg = await ws(2, type="hive_local/rooms/save", name="Room A", valves=[zha_trvzb])
    assert not msg["success"] and msg["error"]["code"] == "invalid"

    msg = await ws(3, type="hive_local/rooms/save", name="Room A", valves=[trvzb], sensor=sensor)
    assert msg["success"], msg
    room_id = msg["result"]["room"]["id"]
    await hass.async_block_till_done(wait_background_tasks=True)
    rooms = hass.data["hive_local_rooms"]
    status = rooms.status()["rooms"][0]
    assert status["capabilities"] == [] and status["has_schedule"] is False
    assert status["heating"] is True and status["valve_states"][0]["kind"] == "sonoff_trvzb"
    # The room sensor isn't pushed into it.
    assert set_values == [] and status["external_sensor"] == "unsupported"

    msg = await ws(4, type="hive_local/rooms/set_target", room_id=room_id, temperature=22)
    assert msg["success"] and msg["result"]["failed"] == []
    # A TRVZB has its own off / auto (its own schedule) / heat: the room's target puts it on heat.
    assert [dict(c.data) for c in set_temperatures] == [{"entity_id": trvzb, "temperature": 22, "hvac_mode": "heat"}]
    msg = await ws(41, type="hive_local/rooms/boost", room_id=room_id, minutes=30, temperature=23)
    assert msg["success"], msg
    assert dict(set_temperatures[-1].data) == {"entity_id": trvzb, "temperature": 23, "hvac_mode": "heat"}
    msg = await ws(42, type="hive_local/rooms/cancel_boost", room_id=room_id)
    assert msg["success"], msg

    # No schedule kept on it: nothing to read or write, and the room can't follow one.
    msg = await ws(50, type="hive_local/rooms/schedule/get", room_id=room_id)
    assert not msg["success"] and "schedule" in msg["error"]["message"]
    msg = await ws(60, type="hive_local/rooms/schedule/set", room_id=room_id,
                   schedule={"monday": [{"time": "06:00", "setpoint": 20}]})
    assert not msg["success"] and "schedule" in msg["error"]["message"]
    msg = await ws(70, type="hive_local/rooms/mode", room_id=room_id, mode="schedule")
    assert not msg["success"] and "schedule" in msg["error"]["message"]
    assert rooms.mode(room_id) == "manual"

    # With a Hive valve as well, the room still can't do what the TRVZB can't, but the Hive
    # valve still gets the room sensor.
    msg = await ws(80, type="hive_local/rooms/save", room_id=room_id, name="Room A", valves=[trvzb, hive], sensor=sensor)
    assert msg["success"], msg
    await hass.async_block_till_done(wait_background_tasks=True)
    assert rooms.status()["rooms"][0]["capabilities"] == []
    assert [c.data["entity_id"] for c in set_values] == [hive_number]
    # The Danfoss schedule keys only ever go to the Hive valve, never the TRVZB.
    linked = []

    async def link(hass, entity_id):
        linked.append(entity_id)
        raise HomeAssistantError("not reached in this test")

    with patch("custom_components.hive_local.valve_schedule.async_link", link):
        # As room pre-heat and the room's mode reach them, past the websocket's refusal.
        await valve_schedule.async_read_room(hass, rooms, room_id)
        await valve_schedule.async_set_room_schedule_mode(hass, rooms, room_id, False)
        with pytest.raises(HomeAssistantError):
            await valve_schedule.async_write_room(hass, rooms, room_id, {"monday": [{"time": "06:00", "setpoint": 20}]})
    assert linked == [hive, hive, hive]

    # Off (frost protection) and an open-window hold put the TRVZB on heat too; the Hive valve
    # is sent the temperature alone, as before.
    set_temperatures.clear()
    msg = await ws(90, type="hive_local/rooms/mode", room_id=room_id, mode="off")
    assert msg["success"], msg
    sent = {c.data["entity_id"]: dict(c.data) for c in set_temperatures}
    assert sent[trvzb] == {"entity_id": trvzb, "temperature": 12.0, "hvac_mode": "heat"}
    assert sent[hive] == {"entity_id": hive, "temperature": 12.0}
    assert await hass.data["hive_local_windows"]._async_set_one(trvzb, 12.0)
    assert dict(set_temperatures[-1].data) == {"entity_id": trvzb, "temperature": 12.0, "hvac_mode": "heat"}

    assert not [r for r in caplog.records if r.name.startswith("custom_components.hive_local") and r.levelname in ("WARNING", "ERROR")]


async def test_sonoff_trvzb_joining_a_scheduled_room(hass: HomeAssistant, hass_ws_client) -> None:
    """#62: a room on its valves' schedule goes to Manual before a TRVZB joins (refused, and
    left on Schedule, while a valve misses it), comes back from Away on Manual, and a room
    with a TRVZB keeps its boost when asked to go back to a schedule it can't have."""
    receiver = MockConfigEntry(domain="hive_local", title="Receiver", data={
        "transport": "z2m", "device": "Receiver", "base_topic": "zigbee2mqtt", "model": "slr1", "z2m_model": "OTR1"})
    receiver.add_to_hass(hass)
    zha = MockConfigEntry(domain="zigbee_a", title="ZHA")
    zha.add_to_hass(hass)
    z2m = MockConfigEntry(domain="zigbee_b", title="Zigbee2MQTT")
    z2m.add_to_hass(hass)
    trvzb = add_valve(hass, z2m, "sonoff_valve", model="Zigbee thermostatic radiator valve", model_id="TRVZB",
                      manufacturer="SONOFF", area_id=None, current=18, target=21, battery=90,
                      identifiers={("mqtt", "zigbee2mqtt_0x0ceff6fffe123456")})
    hive = add_valve(hass, zha, "hall_valve", model="TRV001", manufacturer="Danfoss", area_id=None,
                     current=19, target=20, battery=80)
    async_mock_service(hass, "climate", "set_temperature")
    assert await async_setup_component(hass, "hive_local", {})
    await hass.async_block_till_done()
    rooms = hass.data["hive_local_rooms"]
    hall = await rooms.async_save_room({"name": "Hall", "valves": [hive]})
    hall["mode"] = "schedule"

    # The Hive valve can't be reached (no ZHA here), so it didn't leave its schedule: refused,
    # and the valves that did leave it are put back on it, as the room still says Schedule.
    switched = []

    async def schedule_mode(hass, rooms, room_id, enabled):
        switched.append(enabled)
        return {"failed": [hive] if not enabled else []}

    with (
        patch("custom_components.hive_local.valve_schedule.async_set_room_schedule_mode", schedule_mode),
        pytest.raises(RoomError, match="didn't leave"),
    ):
        await rooms.async_save_room({"name": "Hall", "valves": [hive, trvzb]}, hall["id"])
    assert switched == [False, True]
    assert rooms.mode(hall["id"]) == "schedule" and rooms._room(hall["id"])["valves"] == [hive]
    with patch("custom_components.hive_local.valve_schedule.async_set_room_schedule_mode",
               return_value={"failed": []}):
        await rooms.async_save_room({"name": "Hall", "valves": [hive, trvzb]}, hall["id"])
    assert rooms.mode(hall["id"]) == "manual" and rooms._room(hall["id"])["valves"] == [hive, trvzb]

    # A valve HA no longer knows (removed) can't leave its schedule, but it's leaving the room:
    # replacing it with a TRVZB isn't held up by it.
    spare = await rooms.async_save_room({"name": "Spare", "valves": [hive]})
    spare |= {"mode": "schedule", "valves": ["climate.removed_valve"]}
    await rooms.async_save_room({"name": "Spare", "valves": [trvzb]}, spare["id"])
    assert rooms.mode(spare["id"]) == "manual" and rooms._room(spare["id"])["valves"] == [trvzb]

    # Away from a schedule: back on Manual instead.
    study = await rooms.async_save_room({"name": "Study", "valves": [hive]})
    study |= {"mode": "off", "away_restore": "schedule"}
    await rooms.async_save_room({"name": "Study", "valves": [hive, trvzb]}, study["id"])
    assert rooms._room(study["id"])["away_restore"] == "manual"
    await rooms.async_away(receiver.entry_id, False)
    assert rooms.mode(study["id"]) == "manual"

    client = await hass_ws_client(hass)
    await client.send_json({"id": 1, "type": "hive_local/rooms/boost", "room_id": hall["id"], "minutes": 30, "temperature": 22})
    assert (await client.receive_json())["success"]
    await client.send_json({"id": 2, "type": "hive_local/rooms/back_to_schedule", "room_id": hall["id"]})
    msg = await client.receive_json()
    assert not msg["success"] and msg["error"]["code"] == "invalid"
    assert hass.data["hive_local_room_boosts"].get(hall["id"]) is not None


async def _minutes(hass: HomeAssistant, freezer, n: int) -> None:
    for _ in range(n):
        freezer.tick(timedelta(minutes=1))
        async_fire_time_changed(hass)
        await hass.async_block_till_done(wait_background_tasks=True)


@pytest.mark.freeze_time("2026-11-25 12:00:00+00:00")
async def test_room_sensor_on_valves(hass: HomeAssistant, hass_storage, freezer) -> None:
    """Issue #3: the room sensor goes into each valve's external room sensor number, at the
    rate its radiator_covered mode allows, and is cleared (-80 °C) when the sensor goes."""
    receiver = MockConfigEntry(domain="hive_local", title="Receiver", data={
        "transport": "z2m", "device": "Receiver", "base_topic": "zigbee2mqtt", "model": "slr1", "z2m_model": "OTR1"})
    receiver.add_to_hass(hass)
    zha = MockConfigEntry(domain="zigbee_a", title="ZHA")
    zha.add_to_hass(hass)
    z2m = MockConfigEntry(domain="zigbee_b", title="Zigbee2MQTT")
    z2m.add_to_hass(hass)
    entities = er.async_get(hass)
    zha_valve = add_valve(hass, zha, "lounge_valve", model="TRV001", manufacturer="Danfoss", area_id=None,
                          current=21.5, target=20, battery=80)
    z2m_valve = add_valve(hass, z2m, "lounge_window_valve", model="Radiator valve with thermostat",
                          model_id="UK7004240", manufacturer="Hive", area_id=None, current=22, target=20, battery=90)
    old_valve = add_valve(hass, zha, "lounge_old_valve", model="TRV001", manufacturer="Danfoss", area_id=None,
                          current=21, target=20, battery=70)
    zha_device = entities.async_get(zha_valve).device_id
    z2m_device = entities.async_get(z2m_valve).device_id
    # ZHA's Danfoss Ally entities (°C, -80..35), as zha 2.x names them.
    zha_number = entities.async_get_or_create(
        "number", "zigbee_a", "00:15:bc:00:1a:01:02:03-1-external_measured_room_sensor", device_id=zha_device,
        translation_key="external_temperature_sensor", suggested_object_id="lounge_valve_external_temperature_sensor",
        config_entry=zha).entity_id
    hass.states.async_set(zha_number, "-80.0", {"min": -80, "max": 35, "step": 0.01, "unit_of_measurement": "°C"})
    zha_switch = entities.async_get_or_create(
        "switch", "zigbee_a", "00:15:bc:00:1a:01:02:03-1-radiator_covered", device_id=zha_device,
        translation_key="prioritize_external_temperature_sensor",
        suggested_object_id="lounge_valve_prioritize_external_temperature_sensor", config_entry=zha).entity_id
    hass.states.async_set(zha_switch, "off")
    # Zigbee2MQTT's (raw centi-°C, -8000..3500), and no radiator_covered switch.
    z2m_number = entities.async_get_or_create(
        "number", "zigbee_b", "0x0015bc001a010203_external_measured_room_sensor_zigbee2mqtt", device_id=z2m_device,
        suggested_object_id="lounge_window_valve_external_measured_room_sensor", config_entry=z2m).entity_id
    hass.states.async_set(z2m_number, "-8000", {"min": -8000, "max": 3500, "step": 1})
    sensor = entities.async_get_or_create(
        "sensor", "zigbee_a", "lounge-temp", suggested_object_id="lounge_temperature", config_entry=zha).entity_id
    hass.states.async_set(sensor, "19.43", {"device_class": "temperature", "unit_of_measurement": "°C"})
    # A room saved before sensor_on_valves existed: on by default.
    hass_storage["hive_local.rooms"] = {"version": 1, "key": "hive_local.rooms", "data": {"rooms": [
        {"id": "lounge", "name": "Lounge", "valves": [zha_valve, z2m_valve, old_valve], "sensor": sensor,
         "receiver": receiver.entry_id}]}}

    calls: list[tuple[str, float]] = []

    async def set_value(call: ServiceCall) -> None:
        calls.append((call.data["entity_id"], call.data["value"]))
        hass.states.async_set(call.data["entity_id"], str(call.data["value"]),
                              hass.states.get(call.data["entity_id"]).attributes)

    hass.services.async_register("number", "set_value", set_value)
    assert await async_setup_component(hass, "hive_local", {})
    await hass.async_block_till_done(wait_background_tasks=True)
    rooms = hass.data["hive_local_rooms"]

    # Sent at once, rounded, in each valve's own units.
    assert sorted(calls) == [(zha_number, 19.4), (z2m_number, 1940)]
    lounge = rooms.status()["rooms"][0]
    states = {v["entity_id"]: v for v in lounge["valve_states"]}
    assert states[zha_valve]["external_sensor"] == "using" and states[zha_valve]["external_sensor_sent"] == 19.4
    assert states[z2m_valve]["external_sensor_reported"] == 19.4
    assert states[old_valve]["external_sensor"] == "unsupported"
    assert lounge["external_sensor"] == "partly" and lounge["sensor_on_valves"] is True

    # The room warms up: not before the least interval (30 min auto-offset, 25 min unknown mode).
    calls.clear()
    hass.states.async_set(sensor, "20.0", {"device_class": "temperature", "unit_of_measurement": "°C"})
    await _minutes(hass, freezer, 24)
    assert calls == []
    await _minutes(hass, freezer, 1)
    assert calls == [(z2m_number, 2000)]
    await _minutes(hass, freezer, 5)
    assert calls == [(z2m_number, 2000), (zha_number, 20.0)]

    # Room-sensor mode (radiator covered) on the ZHA valve: every 5 min when it changes.
    calls.clear()
    hass.states.async_set(zha_switch, "on")
    hass.states.async_set(sensor, "20.6", {"device_class": "temperature", "unit_of_measurement": "°C"})
    await _minutes(hass, freezer, 4)
    assert calls == []
    await _minutes(hass, freezer, 1)
    assert calls == [(zha_number, 20.6)]

    # The sensor goes: each valve is cleared once, back to its own sensor.
    calls.clear()
    hass.states.async_set(sensor, "unavailable")
    await hass.async_block_till_done(wait_background_tasks=True)
    assert sorted(calls) == [(zha_number, -80.0), (z2m_number, -8000)]
    await _minutes(hass, freezer, 40)
    assert len(calls) == 2
    assert rooms.status()["rooms"][0]["external_sensor"] == "waiting"

    # Back: sent at once. Then the room's toggle is turned off: cleared, and stored.
    calls.clear()
    hass.states.async_set(sensor, "18.0", {"device_class": "temperature", "unit_of_measurement": "°C"})
    await hass.async_block_till_done(wait_background_tasks=True)
    assert sorted(calls) == [(zha_number, 18.0), (z2m_number, 1800)]
    calls.clear()
    # (Straight to the manager: after the clock has moved 100 min a websocket client's token is stale.)
    await rooms.async_save_room({"name": "Lounge", "valves": [zha_valve, z2m_valve, old_valve], "sensor": sensor,
                                 "sensor_on_valves": False}, "lounge")
    await hass.async_block_till_done(wait_background_tasks=True)
    assert sorted(calls) == [(zha_number, -80.0), (z2m_number, -8000)]
    assert hass_storage["hive_local.rooms"]["data"]["rooms"][0]["sensor_on_valves"] is False
    assert rooms.status()["rooms"][0]["external_sensor"] == "off"
    # Saved again without the toggle (an older panel): it stays off.
    await rooms.async_save_room({"name": "Lounge", "valves": [zha_valve, z2m_valve], "sensor": sensor}, "lounge")
    assert rooms.rooms[0]["sensor_on_valves"] is False
    await _minutes(hass, freezer, 31)
    assert len(calls) == 2
