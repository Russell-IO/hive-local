"""Schedule versions and profiles (#7): every read and write is kept, profiles are saved by name."""

from __future__ import annotations

import asyncio
from datetime import timedelta
from unittest.mock import AsyncMock, patch

import pytest
from homeassistant.core import HomeAssistant
from homeassistant.setup import async_setup_component
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import MockConfigEntry, async_fire_time_changed

DAYS = ("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday")
DAY = [{"time": "06:30", "setpoint": 20.0}, {"time": "22:00", "setpoint": 1.0}]
WARM = [{"time": "06:30", "setpoint": 21.0}, {"time": "22:00", "setpoint": 1.0}]
WEEK = {d: DAY for d in DAYS}


@pytest.fixture(autouse=True)
async def let_mqtt_settle(hass: HomeAssistant):
    # Store's delayed save runs on the real clock: save straight away.
    with patch("custom_components.hive_local.schedules.schedule_library_store.SAVE_DELAY", 0):
        yield
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=2))
    await hass.async_block_till_done()


async def _flush(hass: HomeAssistant) -> None:
    for _ in range(3):
        await asyncio.sleep(0)
        await hass.async_block_till_done()


async def _ws(client, **msg):
    _ws.n = getattr(_ws, "n", 0) + 1
    await client.send_json({"id": _ws.n, **msg})
    reply = await client.receive_json()
    assert reply["id"] == _ws.n
    return reply


async def test_receiver_versions_and_profiles(hass: HomeAssistant, mqtt_mock, hass_ws_client, hass_storage) -> None:
    entry = MockConfigEntry(domain="hive_local", title="Receiver", unique_id="zigbee2mqtt/Receiver", data={
        "transport": "z2m", "device": "Receiver", "base_topic": "zigbee2mqtt", "model": "slr1", "z2m_model": "SLR1c"})
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    transport = entry.runtime_data.transport
    client = await hass_ws_client(hass)
    which = {"entry_id": entry.entry_id, "channel": "heat"}

    r = await _ws(client, type="hive_local/schedules", **which)
    assert r["result"]["versions"] == [] and r["result"]["profiles"] == []
    [preset] = r["result"]["presets"]
    assert preset["name"] == "Recommended"
    assert preset["schedule"]["monday"][1] == {"time": "06:30", "setpoint": 20.0}

    with (
        patch.object(transport, "async_read", AsyncMock(return_value=(WEEK, True))),
        patch.object(transport, "async_write", AsyncMock(return_value=1)),
    ):
        assert (await _ws(client, type="hive_local/get", **which))["success"]
        assert (await _ws(client, type="hive_local/get", **which))["success"]  # the same again: no new version
        assert (await _ws(client, type="hive_local/set", schedule={"monday": WARM}, **which))["success"]

    versions = (await _ws(client, type="hive_local/schedules", **which))["result"]["versions"]
    assert [v["source"] for v in versions] == ["write", "read"]
    assert versions[0]["schedule"] == {**WEEK, "monday": WARM}  # the whole week, not just Monday
    assert versions[1]["schedule"] == WEEK
    # Hot water's are kept apart.
    water = await _ws(client, type="hive_local/schedules", entry_id=entry.entry_id, channel="water")
    assert water["result"]["versions"] == []
    assert {t["setpoint"] for t in water["result"]["presets"][0]["schedule"]["monday"]} == {22.0, 1.0}

    # Profiles: saved, replaced by name, deleted.
    r = await _ws(client, type="hive_local/schedules/profile/save", name="Winter", schedule=WEEK, **which)
    assert r["success"] and r["result"]["replaced"] is False
    r = await _ws(client, type="hive_local/schedules/profile/save", name="winter", schedule={"monday": WARM}, **which)
    assert r["result"]["replaced"] is True
    assert [(p["name"], p["schedule"]) for p in r["result"]["profiles"]] == [("winter", {"monday": WARM})]
    r = await _ws(client, type="hive_local/schedules/profile/save", name=" ", schedule=WEEK, **which)
    assert not r["success"] and r["error"]["code"] == "invalid"
    r = await _ws(client, type="hive_local/schedules/profile/save", name="Bad", schedule={"monday": [{"time": "25:00", "setpoint": 20}]}, **which)
    assert not r["success"] and r["error"]["code"] == "invalid"
    r = await _ws(client, type="hive_local/schedules/profile/delete", name="WINTER", **which)
    assert r["result"]["profiles"] == []
    # A profile called Recommended is the user's own; deleting it leaves the preset.
    await _ws(client, type="hive_local/schedules/profile/save", name="Recommended", schedule=WEEK, **which)
    r = await _ws(client, type="hive_local/schedules/profile/delete", name="Recommended", **which)
    assert r["result"]["profiles"] == [] and r["result"]["presets"][0]["name"] == "Recommended"
    r = await _ws(client, type="hive_local/schedules", entry_id="nope")
    assert r["error"]["code"] == "not_found"

    # Kept in .storage.
    await _flush(hass)
    stored = hass_storage["hive_local.schedules"]["data"]["schedules"]
    assert len(stored[f"receiver/{entry.entry_id}/heat"]["versions"]) == 2

    # Removing the receiver forgets them.
    assert await hass.config_entries.async_remove(entry.entry_id)
    await _flush(hass)
    assert hass_storage["hive_local.schedules"]["data"]["schedules"] == {}


async def test_room_versions(hass: HomeAssistant, hass_ws_client) -> None:
    assert await async_setup_component(hass, "hive_local", {})
    await hass.async_block_till_done()
    hass.data["hive_local_rooms"].rooms.append({"id": "lounge", "name": "Lounge", "valves": [], "sensor": None})
    client = await hass_ws_client(hass)

    async def read(hass, rooms, room_id):
        return {"schedule": WEEK, "complete": True, "differs": [], "valves": [], "limits": {}}

    async def write(hass, rooms, room_id, schedule):
        return {"schedule": schedule, "commands": 2, "valves": [{"error": None}], "failed": []}

    with (
        patch("custom_components.hive_local.valves.valve_schedule.async_read_room", read),
        patch("custom_components.hive_local.valves.valve_schedule.async_write_room", write),
    ):
        assert (await _ws(client, type="hive_local/rooms/schedule/get", room_id="lounge"))["success"]
        assert (await _ws(client, type="hive_local/rooms/schedule/set", room_id="lounge", schedule={"friday": WARM}))["success"]

    r = await _ws(client, type="hive_local/schedules", room_id="lounge")
    assert [v["schedule"]["friday"] for v in r["result"]["versions"]] == [WARM, DAY]
    assert r["result"]["presets"][0]["schedule"]["monday"][1] == {"time": "06:30", "setpoint": 19.0}
    assert (await _ws(client, type="hive_local/schedules", room_id="attic"))["error"]["code"] == "not_found"

    # Deleting the room forgets them.
    assert (await _ws(client, type="hive_local/rooms/delete", room_id="lounge"))["success"]
    assert "room/lounge" not in hass.data["hive_local_schedule_library"]._data
