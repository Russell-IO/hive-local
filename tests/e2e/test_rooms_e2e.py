"""Rooms end to end: Hive radiator valves that belong to other integrations.

The valves are a ZHA one (model TRV001, made by "Danfoss") and a Z2M one (UK7004240),
each with a battery sensor, plus a non-Hive valve that must never be offered. Rooms only
use their Home Assistant entities, so the valves are registry entries and states, and
`climate.set_temperature` / `button.press` are mocked services.
"""

from __future__ import annotations

import json
from datetime import timedelta
from unittest.mock import patch

import pytest
from homeassistant.core import HomeAssistant, ServiceCall
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import area_registry as ar, device_registry as dr, entity_registry as er
from homeassistant.setup import async_setup_component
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
        {"name": "Bedroom", "valves": [bedroom_valve], "sensors": [BEDROOM_SENSOR]},
        {"name": "Lounge", "valves": [LOUNGE_ZHA, LOUNGE_Z2M], "sensors": []},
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
    assert stored[0]["sensors"] == [BEDROOM_SENSOR] and "sensor" not in stored[0]

    # More than one sensor (#23): the room temperature is the average of those reporting.
    hass.states.async_set("sensor.bookshelf", "17.3", {"device_class": "temperature", "friendly_name": "Bookshelf",
                                                       "unit_of_measurement": "°C"})
    msg = await ws(12, type="hive_local/rooms/save", room_id=room["id"], name="Lounge",
                   valves=[LOUNGE_ZHA, LOUNGE_Z2M], sensors=[BEDROOM_SENSOR, "sensor.bookshelf"])
    assert msg["success"], msg

    def lounge() -> dict:
        return hass.data["hive_local_rooms"].status()["rooms"][0]

    assert (lounge()["current_temperature"], lounge()["temperature_source"]) == (16.9, "sensor")
    assert lounge()["sensor_states"] == [
        {"entity_id": BEDROOM_SENSOR, "name": "Bedroom temperature", "temperature": 16.4},
        {"entity_id": "sensor.bookshelf", "name": "Bookshelf", "temperature": 17.3},
    ]
    # One offline or reporting nonsense is left out; with none reporting, the valves' readings.
    hass.states.async_set("sensor.bookshelf", "unavailable", {"friendly_name": "Bookshelf"})
    assert lounge()["current_temperature"] == 16.4 and lounge()["sensor_states"][1]["temperature"] is None
    hass.states.async_set(BEDROOM_SENSOR, "-80", {"device_class": "temperature", "friendly_name": "Bedroom temperature"})
    assert (lounge()["current_temperature"], lounge()["temperature_source"]) == (19.0, "valves")
    # A sensor that's offline for now (no device class meanwhile) doesn't stop a save.
    msg = await ws(13, type="hive_local/rooms/save", room_id=room["id"], name="Lounge",
                   valves=[LOUNGE_ZHA, LOUNGE_Z2M], sensors=[BEDROOM_SENSOR, "sensor.bookshelf"])
    assert msg["success"], msg


async def test_single_sensor_rooms_moved_over(hass: HomeAssistant, hass_storage) -> None:
    """Rooms saved before #23 have one `sensor`; they're given `sensors` when loaded."""
    MockConfigEntry(domain="hive_local", title="Receiver", data={
        "transport": "z2m", "device": "Receiver", "base_topic": "zigbee2mqtt", "model": "slr1", "z2m_model": "OTR1",
    }).add_to_hass(hass)
    hass_storage["hive_local.rooms"] = {"version": 1, "key": "hive_local.rooms", "data": {"rooms": [
        {"id": "a", "name": "Study", "valves": [], "sensor": "sensor.study"},
        {"id": "b", "name": "Hall", "valves": [], "sensor": None},
    ]}}
    assert await async_setup_component(hass, "hive_local", {})
    await hass.async_block_till_done()
    rooms = hass.data["hive_local_rooms"].rooms
    assert [(r["sensors"], "sensor" in r) for r in rooms] == [(["sensor.study"], False), ([], False)]
    stored = hass_storage["hive_local.rooms"]["data"]["rooms"]
    assert [r["sensors"] for r in stored] == [["sensor.study"], []]


async def test_sonoff_trvzb_in_a_room(hass: HomeAssistant, hass_ws_client, caplog) -> None:
    """#62: a Sonoff TRVZB on Zigbee2MQTT goes in a room, takes the room's target and has the
    room's schedule pushed to it (its room sensor: test_room_sensor_on_trvzb)."""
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
    # The same valve on ZHA: offered too (its schedule goes through ZCL, test_valve_schedule_e2e).
    zha_trvzb = add_valve(hass, zha, "trv_zha", model="TRVZB", manufacturer="SONOFF", area_id=None,
                          current=18, target=21, battery=90, identifiers={("zha", "0c:ef:f6:ff:fe:65:43:21")})
    hive = add_valve(hass, zha, "hall_valve", model="TRV001", manufacturer="Danfoss", area_id=None,
                     current=19, target=20, battery=80)
    # A TRVZB from some other integration: not offered (its schedule can't reach it).
    add_valve(hass, zha, "trv_elsewhere", model="TRVZB", manufacturer="SONOFF", area_id=None,
              current=18, target=21, battery=90)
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
    set_modes = async_mock_service(hass, "climate", "set_hvac_mode")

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
    assert set(valves) == {trvzb, zha_trvzb, hive}
    assert valves[trvzb]["kind"] == "sonoff_trvzb" and valves[trvzb]["capabilities"] == ["room_sensor", "schedule"]
    assert valves[hive]["capabilities"] == ["clock", "room_sensor", "schedule"]
    assert valves[zha_trvzb]["kind"] == "sonoff_trvzb" and valves[zha_trvzb]["capabilities"] == ["schedule"]  # no room sensor on ZHA yet

    msg = await ws(30, type="hive_local/rooms/save", name="Room A", valves=[trvzb], sensor=sensor)
    assert msg["success"], msg
    room_id = msg["result"]["room"]["id"]
    await hass.async_block_till_done(wait_background_tasks=True)
    rooms = hass.data["hive_local_rooms"]
    # A new room on Manual puts it on heat (it may have been on its own auto).
    assert [dict(c.data) for c in set_modes] == [{"entity_id": trvzb, "hvac_mode": "heat"}]
    # One valve can't follow two rooms' modes and schedules: a TRVZB is in one room only.
    msg = await ws(31, type="hive_local/rooms/save", name="Room B", valves=[trvzb])
    assert not msg["success"] and "Room A" in msg["error"]["message"]
    assert [r["name"] for r in rooms.rooms] == ["Room A"]
    status = rooms.status()["rooms"][0]
    assert status["capabilities"] == ["room_sensor", "schedule"] and status["has_schedule"] is False
    assert status["heating"] is True and status["valve_states"][0]["kind"] == "sonoff_trvzb"
    # Without its remote temperature entities (see test_room_sensor_on_trvzb), nothing to push into.
    assert set_values == [] and status["external_sensor"] == "unsupported"

    msg = await ws(40, type="hive_local/rooms/set_target", room_id=room_id, temperature=22)
    assert msg["success"] and msg["result"]["failed"] == []
    # A TRVZB has its own off / auto (its own schedule) / heat: the room's target puts it on heat.
    assert [dict(c.data) for c in set_temperatures] == [{"entity_id": trvzb, "temperature": 22, "hvac_mode": "heat"}]
    msg = await ws(41, type="hive_local/rooms/boost", room_id=room_id, minutes=30, temperature=23)
    assert msg["success"], msg
    assert dict(set_temperatures[-1].data) == {"entity_id": trvzb, "temperature": 23, "hvac_mode": "heat"}
    msg = await ws(42, type="hive_local/rooms/cancel_boost", room_id=room_id)
    assert msg["success"], msg

    # Its schedule is pushed, never read: Zigbee2MQTT's weekly_schedule_<day>, starting at midnight.
    published = []

    async def publish(hass, topic, payload, *args, **kwargs):
        published.append((topic, json.loads(payload)))

    with (
        patch("custom_components.hive_local.valves.valve_schedule._async_z2m_topic", return_value="zigbee2mqtt/Sonoff valve"),
        patch("custom_components.hive_local.valves.valve_schedule.mqtt.async_publish", publish),
        patch("custom_components.hive_local.valves.valve_schedule.asyncio.sleep"),
    ):
        msg = await ws(48, type="hive_local/rooms/schedule/get", room_id=room_id)
        assert msg["success"], msg
        assert msg["result"]["schedule"] == {} and msg["result"]["valves"][0]["pushed_only"] is True
        # Its day starts with a change at midnight, so the editor allows one fewer.
        assert msg["result"]["limits"]["max_transitions"] == 5
        # What Zigbee2MQTT keeps of its schedule (the valve's text entities) is what a read shows.
        text = entities.async_get_or_create(
            "text", "zigbee_b", "0x0ceff6fffe123456_weekly_schedule_friday_zigbee2mqtt",
            # Renamed in HA: found by its unique id.
            device_id=entities.async_get(trvzb).device_id, suggested_object_id="friday_heating",
            config_entry=z2m).entity_id
        hass.states.async_set(text, "00:00/16 07:00/19 10:00/16 10:00/16 17:00/19 23:00/16")
        msg = await ws(49, type="hive_local/rooms/schedule/get", room_id=room_id)
        assert msg["result"]["valves"][0]["pushed_only"] is False
        # Its midnight 16° is what Hive Local adds with no Thursday known (the day's own last): left out.
        assert msg["result"]["schedule"]["friday"][0] == {"time": "07:00", "setpoint": 19.0}
        hass.states.async_remove(text)
        msg = await ws(51, type="hive_local/rooms/schedule/set", room_id=room_id,
                       schedule={"sunday": [{"time": "07:00", "setpoint": 21}, {"time": "22:00", "setpoint": 14}]})
        assert msg["success"], msg
        msg = await ws(52, type="hive_local/rooms/schedule/set", room_id=room_id,
                       schedule={"monday": [{"time": "06:30", "setpoint": 20.5}, {"time": "22:00", "setpoint": 12}]})
        assert msg["success"], msg
        # Monday carries on overnight from Sunday's 14°, from the schedule written before.
        assert published == [
            ("zigbee2mqtt/Sonoff valve/set", {"weekly_schedule_sunday": "00:00/14 07:00/21 22:00/14"}),
            ("zigbee2mqtt/Sonoff valve/set", {"weekly_schedule_monday": "00:00/14 06:30/20.5 22:00/12"}),
        ]
        # Without Zigbee2MQTT's copy, a read shows what was last read or sent (Friday was read above).
        msg = await ws(53, type="hive_local/rooms/schedule/get", room_id=room_id)
        assert set(msg["result"]["schedule"]) == {"friday", "sunday", "monday"}

    # The room's Schedule puts it on its own auto; a target then leaves it there; Manual is heat.
    msg = await ws(60, type="hive_local/rooms/mode", room_id=room_id, mode="schedule")
    assert msg["success"] and msg["result"]["failed"] == []
    assert dict(set_modes[-1].data) == {"entity_id": trvzb, "hvac_mode": "auto"}
    msg = await ws(61, type="hive_local/rooms/set_target", room_id=room_id, temperature=19)
    assert dict(set_temperatures[-1].data) == {"entity_id": trvzb, "temperature": 19}

    # Another TRVZB joining the room while it's on Schedule is sent the room's week and put on auto.
    trvzb2 = add_valve(hass, z2m, "sonoff_valve_2", model="Zigbee thermostatic radiator valve", model_id="TRVZB",
                       manufacturer="SONOFF", area_id=None, current=18, target=21, battery=90,
                       identifiers={("mqtt", "zigbee2mqtt_0x0ceff6fffe654321")})
    published.clear()
    with (
        patch("custom_components.hive_local.valves.valve_schedule._async_z2m_topic", return_value="zigbee2mqtt/Sonoff valve 2"),
        patch("custom_components.hive_local.valves.valve_schedule.mqtt.async_publish", publish),
        patch("custom_components.hive_local.valves.valve_schedule.asyncio.sleep"),
    ):
        msg = await ws(63, type="hive_local/rooms/save", room_id=room_id, name="Room A", valves=[trvzb, trvzb2])
        assert msg["success"], msg
        # Its day can't hold 6 changes plus midnight: refused before anything is sent.
        msg = await ws(64, type="hive_local/rooms/schedule/set", room_id=room_id,
                       schedule={"tuesday": [{"time": f"0{h}:00", "setpoint": 20} for h in range(1, 7)]})
        assert not msg["success"]
    assert {(t, next(iter(p))) for t, p in published} == {
        ("zigbee2mqtt/Sonoff valve 2/set", f"weekly_schedule_{day}") for day in ("monday", "friday", "sunday")}
    assert dict(set_modes[-1].data) == {"entity_id": trvzb2, "hvac_mode": "auto"}

    msg = await ws(65, type="hive_local/rooms/mode", room_id=room_id, mode="manual")
    assert msg["success"]
    assert {(c.data["entity_id"], c.data["hvac_mode"]) for c in set_modes[-2:]} == {(trvzb, "heat"), (trvzb2, "heat")}

    # A room whose schedule has a day a TRVZB can't take (6 changes, then its midnight one) is
    # refused another TRVZB, rather than leave it without the room's schedule.
    hass.data["hive_local_schedule_library"].seen(
        f"room/{room_id}", {"thursday": [{"time": f"{h:02d}:00", "setpoint": 20.0} for h in range(6, 12)]}, "write")
    trvzb3 = add_valve(hass, z2m, "sonoff_valve_3", model="Zigbee thermostatic radiator valve", model_id="TRVZB",
                       manufacturer="SONOFF", area_id=None, current=18, target=21, battery=90,
                       identifiers={("mqtt", "zigbee2mqtt_0x0ceff6fffe999999")})
    msg = await ws(66, type="hive_local/rooms/save", room_id=room_id, name="Room A", valves=[trvzb, trvzb2, trvzb3])
    assert not msg["success"] and "6 changes" in msg["error"]["message"] and "Thursday" in msg["error"]["message"]
    assert trvzb3 not in rooms._room(room_id)["valves"]
    # One that can't be reached to send it is left out too, so saving again tries again.
    hass.data["hive_local_schedule_library"].seen(
        f"room/{room_id}", {"thursday": [{"time": "06:00", "setpoint": 20.0}]}, "write")
    with patch("custom_components.hive_local.valves.valve_schedule._async_z2m_topic", side_effect=HomeAssistantError("not in Zigbee2MQTT")):
        msg = await ws(67, type="hive_local/rooms/save", room_id=room_id, name="Room A", valves=[trvzb, trvzb2, trvzb3])
    assert not msg["success"] and "not in Zigbee2MQTT" in msg["error"]["message"]
    assert rooms._room(room_id)["valves"] == [trvzb, trvzb2]
    # Replacing the room's valves with it: they're kept, not lost with it.
    with patch("custom_components.hive_local.valves.valve_schedule._async_z2m_topic", side_effect=HomeAssistantError("not in Zigbee2MQTT")):
        msg = await ws(68, type="hive_local/rooms/save", room_id=room_id, name="Room A", valves=[trvzb3])
    assert not msg["success"] and rooms._room(room_id)["valves"] == [trvzb, trvzb2]
    # Joining the room on Manual, it's put on heat (it may have been on its own auto).
    with (
        patch("custom_components.hive_local.valves.valve_schedule._async_z2m_topic", return_value="zigbee2mqtt/Sonoff valve 3"),
        patch("custom_components.hive_local.valves.valve_schedule.mqtt.async_publish", publish),
        patch("custom_components.hive_local.valves.valve_schedule.asyncio.sleep"),
    ):
        msg = await ws(69, type="hive_local/rooms/save", room_id=room_id, name="Room A", valves=[trvzb, trvzb2, trvzb3])
    assert msg["success"], msg
    assert dict(set_modes[-1].data) == {"entity_id": trvzb3, "hvac_mode": "heat"}

    # Joining a room that's Off (or Away), it holds frost protection, and its own target comes
    # back when the room is turned on.
    msg = await ws(70, type="hive_local/rooms/mode", room_id=room_id, mode="off")
    assert msg["success"], msg
    trvzb4 = add_valve(hass, z2m, "sonoff_valve_4", model="Zigbee thermostatic radiator valve", model_id="TRVZB",
                       manufacturer="SONOFF", area_id=None, current=18, target=22, battery=90,
                       identifiers={("mqtt", "zigbee2mqtt_0x0ceff6fffe444444")})
    with (
        patch("custom_components.hive_local.valves.valve_schedule._async_z2m_topic", return_value="zigbee2mqtt/Sonoff valve 4"),
        patch("custom_components.hive_local.valves.valve_schedule.mqtt.async_publish", publish),
        patch("custom_components.hive_local.valves.valve_schedule.asyncio.sleep"),
    ):
        msg = await ws(71, type="hive_local/rooms/save", room_id=room_id, name="Room A", valves=[*rooms._room(room_id)["valves"], trvzb4])
    assert msg["success"], msg
    assert dict(set_temperatures[-1].data) == {"entity_id": trvzb4, "temperature": 12.0, "hvac_mode": "heat"}
    assert rooms._room(room_id)["off_targets"][trvzb4] == 22
    msg = await ws(72, type="hive_local/rooms/mode", room_id=room_id, mode="manual")
    assert msg["success"], msg
    assert {"entity_id": trvzb4, "temperature": 22, "hvac_mode": "heat"} in [dict(c.data) for c in set_temperatures[-4:]]
    msg = await ws(73, type="hive_local/rooms/save", room_id=room_id, name="Room A", valves=[trvzb, trvzb2, trvzb3])
    assert msg["success"], msg

    # With a Hive valve as well, the Hive valve still gets the room sensor; the TRVZB doesn't.
    msg = await ws(80, type="hive_local/rooms/save", room_id=room_id, name="Room A", valves=[trvzb, hive], sensor=sensor)
    assert msg["success"], msg
    await hass.async_block_till_done(wait_background_tasks=True)
    assert rooms.status()["rooms"][0]["capabilities"] == ["room_sensor", "schedule"]
    assert [c.data["entity_id"] for c in set_values] == [hive_number]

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

    # A Hive-only room whose read failed isn't shown an old schedule as if it had been read.
    hall = await rooms.async_save_room({"name": "Hall", "valves": [hive]})
    hass.data["hive_local_schedule_library"].seen(f"room/{hall['id']}", {"monday": [{"time": "07:00", "setpoint": 20.0}]}, "write")
    msg = await ws(95, type="hive_local/rooms/schedule/get", room_id=hall["id"])
    assert msg["success"] and msg["result"]["schedule"] == {}

    assert not [r for r in caplog.records if r.name.startswith("custom_components.hive_local") and r.levelname in ("WARNING", "ERROR")]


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


def _trvzb(hass: HomeAssistant, z2m, name: str, ieee: str) -> tuple[str, str, str]:
    """A Sonoff TRVZB on Zigbee2MQTT with its remote temperature number and sensor select,
    as Zigbee2MQTT 2.14 registers them (#133). Returns (climate, number, select)."""
    valve = add_valve(hass, z2m, name, model="Zigbee thermostatic radiator valve", model_id="TRVZB",
                      manufacturer="SONOFF", area_id=None, current=22.3, target=21, battery=90,
                      identifiers={("mqtt", f"zigbee2mqtt_{ieee}")})
    entities = er.async_get(hass)
    device_id = entities.async_get(valve).device_id
    number = entities.async_get_or_create(
        "number", "zigbee_b", f"{ieee}_external_temperature_input_zigbee2mqtt", device_id=device_id,
        suggested_object_id=f"{name}_external_temperature", config_entry=z2m).entity_id
    hass.states.async_set(number, "0.0", {"min": 0, "max": 99.9, "step": 0.1, "unit_of_measurement": "°C"})
    select = entities.async_get_or_create(
        "select", "zigbee_b", f"{ieee}_temperature_sensor_select_zigbee2mqtt", device_id=device_id,
        suggested_object_id=f"{name}_temperature_sensor", config_entry=z2m).entity_id
    hass.states.async_set(select, "local_temperature",
                          {"options": ["local_temperature", "remote_temperature", "remote_source_offline"]})
    return valve, number, select


async def test_room_sensor_on_trvzb(hass: HomeAssistant, hass_storage, freezer) -> None:
    """#133: a Sonoff TRVZB gets the room sensor's reading in its external_temperature_input and
    is switched to it (temperature_sensor_select remote_temperature), and back to its own sensor
    (local_temperature) whenever the room stops pushing it."""
    receiver = MockConfigEntry(domain="hive_local", title="Receiver", data={
        "transport": "z2m", "device": "Receiver", "base_topic": "zigbee2mqtt", "model": "slr1", "z2m_model": "OTR1"})
    receiver.add_to_hass(hass)
    zha = MockConfigEntry(domain="zigbee_a", title="ZHA")
    zha.add_to_hass(hass)
    z2m = MockConfigEntry(domain="zigbee_b", title="Zigbee2MQTT")
    z2m.add_to_hass(hass)
    office, office_number, office_select = _trvzb(hass, z2m, "office_valve", "0x0ceff6fffe000001")
    study, study_number, study_select = _trvzb(hass, z2m, "study_valve", "0x0ceff6fffe000002")
    hive = add_valve(hass, zha, "office_hive_valve", model="TRV001", manufacturer="Danfoss", area_id=None,
                     current=21, target=20, battery=80)
    entities = er.async_get(hass)
    # The Hive valve beside it still gets the reading its own way (ZHA's °C number, -80 to let go).
    hive_number = entities.async_get_or_create(
        "number", "zigbee_a", "00:15:bc:00:1a:01:02:09-1-external_measured_room_sensor",
        device_id=entities.async_get(hive).device_id, translation_key="external_temperature_sensor",
        suggested_object_id="office_hive_valve_external_temperature_sensor", config_entry=zha).entity_id
    hass.states.async_set(hive_number, "-80.0", {"min": -80, "max": 35, "step": 0.01, "unit_of_measurement": "°C"})
    sensor = entities.async_get_or_create(
        "sensor", "zigbee_a", "office-temp", suggested_object_id="office_temperature", config_entry=zha).entity_id
    hass.states.async_set(sensor, "19.93", {"device_class": "temperature", "unit_of_measurement": "°C"})
    hass_storage["hive_local.rooms"] = {"version": 1, "key": "hive_local.rooms", "data": {"rooms": [
        {"id": "office", "name": "Office", "valves": [office, hive], "sensor": sensor, "receiver": receiver.entry_id},
        {"id": "study", "name": "Study", "valves": [study], "sensor": sensor, "receiver": receiver.entry_id}]}}

    calls: list[tuple[str, object]] = []

    async def set_value(call: ServiceCall) -> None:
        calls.append((call.data["entity_id"], call.data["value"]))
        hass.states.async_set(call.data["entity_id"], str(call.data["value"]), hass.states.get(call.data["entity_id"]).attributes)

    failing: list[bool] = []
    ignored: set[str] = set()  # the call goes through, the valve doesn't take it

    async def select_option(call: ServiceCall) -> None:
        if failing and failing.pop():
            raise HomeAssistantError("no reply from the valve")
        calls.append((call.data["entity_id"], call.data["option"]))
        if call.data["entity_id"] in ignored:
            return
        hass.states.async_set(call.data["entity_id"], call.data["option"], hass.states.get(call.data["entity_id"]).attributes)

    hass.services.async_register("number", "set_value", set_value)
    hass.services.async_register("select", "select_option", select_option)
    for service in ("set_temperature", "set_hvac_mode"):
        async_mock_service(hass, "climate", service)
    assert await async_setup_component(hass, "hive_local", {})
    await hass.async_block_till_done(wait_background_tasks=True)
    rooms = hass.data["hive_local_rooms"]

    def status(room_id: str, valve: str) -> str:
        room = next(r for r in rooms.status()["rooms"] if r["id"] == room_id)
        return next(v for v in room["valve_states"] if v["entity_id"] == valve)["external_sensor"]

    # The reading first, rounded and in °C, then the valve is switched to it.
    assert calls.index((office_number, 19.9)) < calls.index((office_select, "remote_temperature"))
    assert sorted(calls) == sorted([(office_number, 19.9), (office_select, "remote_temperature"),
                                    (study_number, 19.9), (study_select, "remote_temperature"), (hive_number, 19.9)])
    assert status("office", office) == "using" and status("office", hive) == "using"
    assert next(r for r in rooms.status()["rooms"] if r["id"] == "office")["external_sensor"] == "using"
    # The TRVZB can use the room sensor now, so a room of them can too (#133).
    assert "room_sensor" in next(r for r in rooms.status()["rooms"] if r["id"] == "study")["capabilities"]

    # Someone puts it back on its own sensor: switched back, but not more often than every
    # 5 min (a valve that never takes it isn't written to every minute); the value isn't
    # re-sent before its time.
    calls.clear()
    hass.states.async_set(office_select, "local_temperature", hass.states.get(office_select).attributes)
    await _minutes(hass, freezer, 4)
    assert calls == []
    await _minutes(hass, freezer, 1)
    assert calls == [(office_select, "remote_temperature")]

    # A change after 5 min is sent; then a refresh every 25 min.
    calls.clear()
    hass.states.async_set(sensor, "20.4", {"device_class": "temperature", "unit_of_measurement": "°C"})
    await _minutes(hass, freezer, 4)
    assert sorted(calls) == sorted([(office_number, 20.4), (study_number, 20.4)])  # the Hive valve: 25 min (unknown mode)
    calls.clear()
    await _minutes(hass, freezer, 25)
    assert sorted(calls) == sorted([(office_number, 20.4), (study_number, 20.4), (hive_number, 20.4)])

    # It says the remote sensor's offline: a problem the room shows; at the next check it's
    # given the reading again at once (not at the next refresh) and switched back.
    calls.clear()
    hass.states.async_set(office_select, "remote_source_offline", hass.states.get(office_select).attributes)
    assert status("office", office) == "offline"
    assert next(r for r in rooms.status()["rooms"] if r["id"] == "office")["external_sensor"] == "offline"
    await _minutes(hass, freezer, 1)
    assert calls == [(office_number, 20.4), (office_select, "remote_temperature")] and status("office", office) == "using"
    # Offline again straight after: given the reading again only once 5 min have passed.
    calls.clear()
    hass.states.async_set(office_select, "remote_source_offline", hass.states.get(office_select).attributes)
    await _minutes(hass, freezer, 4)
    assert (office_number, 20.4) not in calls
    await _minutes(hass, freezer, 1)
    assert calls == [(office_number, 20.4), (office_select, "remote_temperature")]

    # Zigbee2MQTT hasn't read the select yet (unknown): sent, but not "using" until it reads
    # remote, and switched to it.
    calls.clear()
    hass.states.async_set(office_select, "unknown", hass.states.get(office_select).attributes)
    assert status("office", office) == "waiting"
    await _minutes(hass, freezer, 5)
    assert calls == [(office_select, "remote_temperature")]

    # Its number goes unavailable while the room stops pushing: still back to its own sensor.
    calls.clear()
    hass.states.async_set(study_number, "unavailable")

    # The sensor goes: back to its own sensor (no -80 written), once.
    hass.states.async_set(sensor, "unavailable")
    await hass.async_block_till_done(wait_background_tasks=True)
    assert sorted(calls) == sorted([(office_select, "local_temperature"), (study_select, "local_temperature"),
                                    (hive_number, -80.0)])
    assert status("office", hive) == "waiting" and status("office", office) == "waiting"
    await _minutes(hass, freezer, 30)
    assert len(calls) == 3
    hass.states.async_set(study_number, "20.4", hass.states.get(study_number).attributes)

    # Back, then the room's toggle off: its own sensor again.
    calls.clear()
    hass.states.async_set(sensor, "19.0", {"device_class": "temperature", "unit_of_measurement": "°C"})
    await hass.async_block_till_done(wait_background_tasks=True)
    assert (office_select, "remote_temperature") in calls and (office_number, 19.0) in calls
    assert (hive_number, 19.0) in calls
    calls.clear()
    failing.append(True)  # the first try doesn't reach it: tried again after 5 min (not every minute)
    await rooms.async_save_room({"name": "Office", "valves": [office, hive], "sensor": sensor,
                                 "sensor_on_valves": False}, "office")
    await hass.async_block_till_done(wait_background_tasks=True)
    assert calls == [(hive_number, -80.0)] and hass.states.get(office_select).state == "remote_temperature"
    await _minutes(hass, freezer, 4)
    assert calls == [(hive_number, -80.0)]
    await _minutes(hass, freezer, 1)
    assert calls == [(hive_number, -80.0), (office_select, "local_temperature")]
    assert status("office", office) == "off"

    # On again, then the TRVZB taken out of the room: its own sensor again.
    await rooms.async_save_room({"name": "Office", "valves": [office, hive], "sensor": sensor,
                                 "sensor_on_valves": True}, "office")
    await hass.async_block_till_done(wait_background_tasks=True)
    assert hass.states.get(office_select).state == "remote_temperature"
    calls.clear()
    await rooms.async_save_room({"name": "Office", "valves": [hive], "sensor": sensor}, "office")
    await hass.async_block_till_done(wait_background_tasks=True)
    assert calls == [(office_select, "local_temperature")]

    # The room deleted: its TRVZB back on its own sensor. The call goes through but the valve
    # doesn't take it (its select still reads remote): asked again after 5 min, until it does.
    calls.clear()
    ignored.add(study_select)
    await rooms.async_delete_room("study")
    await hass.async_block_till_done(wait_background_tasks=True)
    assert calls == [(study_select, "local_temperature")]
    await _minutes(hass, freezer, 4)
    assert calls == [(study_select, "local_temperature")]
    ignored.clear()
    await _minutes(hass, freezer, 1)
    assert calls == [(study_select, "local_temperature")] * 2 and hass.states.get(study_select).state == "local_temperature"
    await _minutes(hass, freezer, 10)
    assert len(calls) == 2  # it took it: done

    # A TRVZB whose number is removed from HA while it uses the room sensor: still let go.
    await rooms.async_save_room({"name": "Office", "valves": [office, hive], "sensor": sensor}, "office")
    await hass.async_block_till_done(wait_background_tasks=True)
    assert hass.states.get(office_select).state == "remote_temperature"
    calls.clear()
    er.async_get(hass).async_remove(office_number)
    await _minutes(hass, freezer, 1)
    assert calls == [(office_select, "local_temperature")]
