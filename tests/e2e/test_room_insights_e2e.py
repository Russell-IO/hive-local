"""Room insights (#122) end to end: HA core with a Z2M OTR1 and a Hive valve in a room. The
room's history (faked at the recorder read) is learned into cool-down and warm-up rates for the
History tab, and a room short of its target raises a Repairs issue that clears itself.
"""
from datetime import datetime, timedelta
from unittest.mock import patch

import pytest
from homeassistant.helpers import device_registry as dr, entity_registry as er, issue_registry as ir
from pytest_homeassistant_custom_component.common import MockConfigEntry, async_fire_time_changed

from custom_components.hive_local.rooms import insights_controller
from custom_components.hive_local.rooms.insights_controller import DATA_ROOM_INSIGHTS
from custom_components.hive_local.stats.stats import Sample

VALVE = "climate.bedroom_valve"
NOW = datetime(2026, 12, 3, 20, 0, 0)  # a Thursday evening
M = 60


def day(t0, reach):
    """Midnight t0: from 07:00 three hours of heating, 16° rising to `reach` (target 19), then the
    boiler off from 10:00 with the room falling 0.6° an hour for three hours."""
    out = [Sample(t0, "auto", heating=False, current=16.0, target=15.0)]
    start = t0 + 7 * 3600
    for k in range(13):
        out.append(Sample(start + k * 15 * M, "auto", heating=True, current=round(16 + (reach - 16) * k / 12, 2), target=19.0))
    off = start + 195 * M
    for k in range(13):
        out.append(Sample(off + k * 15 * M, "auto", heating=False, current=round(reach - 0.6 * k / 4, 2), target=15.0))
    return out


def history(reach_by_day):
    days = sorted(reach_by_day)
    out = []
    for d in days:
        out += day(datetime(2026, 12, d).timestamp(), reach_by_day[d])
    return out


async def setup(hass, freezer):
    await hass.config.async_set_time_zone("UTC")
    freezer.move_to(NOW)
    hass.config.components.add("recorder")
    entry = MockConfigEntry(domain="hive_local", title="Receiver", data={
        "transport": "z2m", "device": "Receiver", "base_topic": "zigbee2mqtt", "model": "slr1", "z2m_model": "OTR1"})
    entry.add_to_hass(hass)
    other = MockConfigEntry(domain="zigbee_a", title="ZHA")
    other.add_to_hass(hass)
    device = dr.async_get(hass).async_get_or_create(
        config_entry_id=other.entry_id, identifiers={("zigbee_a", "bedroom")}, manufacturer="Danfoss", model="TRV001")
    er.async_get(hass).async_get_or_create("climate", "zigbee_a", "bedroom-climate", device_id=device.id,
                                           suggested_object_id="bedroom_valve", config_entry=other)
    hass.states.async_set(VALVE, "heat", {"friendly_name": "Bedroom valve", "current_temperature": 17.6, "temperature": 19.0})
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    room = await hass.data["hive_local_rooms"].async_save_room({"name": "Bedroom", "valves": [VALVE]})
    await hass.async_block_till_done()
    return room


async def learn(hass, samples):
    async def fake(_hass, _channel, entity_id, _start, _end):
        # The boiler fired whenever the valves did (the receiver's heating entity): the same
        # history does for both.
        return samples

    with patch.object(insights_controller, "async_samples", fake):
        await hass.data[DATA_ROOM_INSIGHTS].async_learn()
    await hass.async_block_till_done()


def issues(hass):
    return [i for (domain, i) in ir.async_get(hass).issues if domain == "hive_local" and i.startswith("room_short")]


@pytest.mark.freeze_time("2026-12-03 20:00:00")
async def test_room_short_of_target_raises_and_clears(hass, mqtt_mock, freezer):
    room = await setup(hass, freezer)
    insights = hass.data[DATA_ROOM_INSIGHTS]
    assert insights.for_room(room["id"]) is None  # not learned yet

    # Short on Tuesday and today (1.4° and 1.2° below 19°), fine on Wednesday.
    await learn(hass, history({1: 17.6, 2: 19.0, 3: 17.8}))
    found = insights.for_room(room["id"])
    assert found["short"] == {"target": 19.0, "shortfall": 1.4, "days": 2, "of": 3}
    assert found["cooling"] == pytest.approx(0.6, abs=0.05)
    assert found["warming"] is not None
    assert found["cooling_compare"] is None  # only one room
    assert issues(hass) == [f"room_short_{room['id']}"]
    issue = ir.async_get(hass).async_get_issue("hive_local", f"room_short_{room['id']}")
    assert issue.translation_placeholders == {"name": "Bedroom", "target": "19", "shortfall": "1.4", "days": "2", "of": "3"}
    assert issue.severity == ir.IssueSeverity.WARNING

    # The radiator was bled: warm every day now, and the issue goes.
    await learn(hass, history({1: 19.0, 2: 19.0, 3: 19.0}))
    assert insights.for_room(room["id"])["short"] is None
    assert issues(hass) == []

    # Short again, then the room is deleted: its issue goes with it.
    await learn(hass, history({1: 17.0, 2: 17.0, 3: 17.0}))
    assert issues(hass)
    await hass.data["hive_local_rooms"].async_delete_room(room["id"])
    insights.room_deleted(room["id"])
    assert issues(hass) == []
    freezer.tick(timedelta(seconds=2))  # MQTT's housekeeping timer, so it isn't left lingering
    async_fire_time_changed(hass)
    await hass.async_block_till_done()
