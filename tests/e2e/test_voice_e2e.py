"""Voice (#16) end to end: HA's own conversation agent, mocked MQTT, a Z2M SLR2.

What's said goes through `conversation.async_converse`, so this covers the sentence
triggers, the intents and what gets sent to the receiver.
"""
import json
from datetime import timedelta

import pytest
from homeassistant.components import conversation
from homeassistant.core import Context
from homeassistant.helpers import intent, llm
from homeassistant.setup import async_setup_component
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import (
    MockConfigEntry,
    async_fire_mqtt_message,
    async_fire_time_changed,
)

from custom_components.hive_local import llm as hive_llm

TOPIC = "zigbee2mqtt/Receiver"
SCHEDULE = {
    "system_mode_heat": "heat", "temperature_setpoint_hold_heat": False, "temperature_setpoint_hold_duration_heat": 0,
    "occupied_heating_setpoint_heat": 20, "local_temperature_heat": 19, "running_state_heat": "idle",
    "system_mode_water": "heat", "temperature_setpoint_hold_water": False, "temperature_setpoint_hold_duration_water": 0,
    "occupied_heating_setpoint_water": 22, "local_temperature_water": 21, "running_state_water": "idle",
}


@pytest.fixture(autouse=True)
async def let_mqtt_settle(hass):
    """Let MQTT's once-a-second housekeeping run at the end, as in test_z2m_e2e."""
    yield
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=2))
    await hass.async_block_till_done()


def heat_boost(minutes, temp):
    return {"system_mode_heat": "emergency_heating", "temperature_setpoint_hold_duration_heat": minutes,
            "temperature_setpoint_hold_heat": True, "occupied_heating_setpoint_heat": temp}


def sets(mqtt_mock):
    return [json.loads(c.args[1]) for c in mqtt_mock.async_publish.call_args_list if c.args[0] == f"{TOPIC}/set"]


async def report(hass, state):
    async_fire_mqtt_message(hass, TOPIC, json.dumps(state))
    await hass.async_block_till_done()


async def say(hass, text):
    result = await conversation.async_converse(hass, text, None, Context(), language="en")
    await hass.async_block_till_done()
    return result.response.speech["plain"]["speech"]


async def test_voice(hass, mqtt_mock):
    assert await async_setup_component(hass, "homeassistant", {})
    assert await async_setup_component(hass, "conversation", {})
    entry = MockConfigEntry(domain="hive_local", title="Receiver", data={
        "transport": "z2m", "device": "Receiver", "base_topic": "zigbee2mqtt", "model": "slr2", "z2m_model": "SLR2c"})
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    await report(hass, SCHEDULE)
    defaults = entry.runtime_data.boost_defaults("heat")

    assert await say(hass, "how long is left on the boost?") == "Nothing's boosting."

    # Boost with the defaults, then with a length and a temperature.
    mqtt_mock.async_publish.reset_mock()
    reply = await say(hass, "Boost the heating")
    assert sets(mqtt_mock)[-1] == heat_boost(defaults.minutes, defaults.temperature)
    assert reply.startswith("Boosting the heating to ")
    mqtt_mock.async_publish.reset_mock()
    reply = await say(hass, "boost the heating to twenty two degrees for an hour and a half")
    assert reply == "Boosting the heating to 22 degrees for an hour and a half."
    assert sets(mqtt_mock)[-1] == heat_boost(90, 22.0)
    await report(hass, {**SCHEDULE, **heat_boost(42, 22)})

    mqtt_mock.async_publish.reset_mock()
    assert await say(hass, "boost the hot water for 30 minutes") == "Boosting the hot water for 30 minutes."
    water = sets(mqtt_mock)[-1]
    assert water["system_mode_water"] == "emergency_heating" and water["temperature_setpoint_hold_duration_water"] == 30
    await report(hass, {**SCHEDULE, **heat_boost(42, 22), "system_mode_water": "emergency_heating",
                        "temperature_setpoint_hold_water": True, "temperature_setpoint_hold_duration_water": 30})

    assert await say(hass, "how long is left on the boost") == (
        "The heating boost has 42 minutes left and the hot water boost has 30 minutes left."
    )
    assert await say(hass, "how long is left on the heating boost") == "The heating boost has 42 minutes left."

    # Cancel the hot water's: back to its schedule.
    mqtt_mock.async_publish.reset_mock()
    assert await say(hass, "cancel the hot water boost") == "Stopped the hot water boost."
    assert sets(mqtt_mock)[-1] == {"system_mode_water": "heat", "temperature_setpoint_hold_water": False}
    await report(hass, {**SCHEDULE, **heat_boost(41, 22)})
    assert await say(hass, "is the hot water on boost") == "The hot water isn't boosting."

    # Back on the schedule ends the heating boost.
    mqtt_mock.async_publish.reset_mock()
    assert await say(hass, "put the heating back on schedule") == "The heating is back on the schedule."
    assert sets(mqtt_mock)[-1] == {"system_mode_heat": "heat", "temperature_setpoint_hold_heat": False}
    await report(hass, SCHEDULE)
    assert await say(hass, "put the heating back on its schedule") == "The heating is already on the schedule."

    # From off and manual: both channels back on.
    await report(hass, {**SCHEDULE, "system_mode_heat": "heat", "temperature_setpoint_hold_heat": True,
                        "system_mode_water": "off"})
    mqtt_mock.async_publish.reset_mock()
    assert await say(hass, "put everything back on the schedule") == (
        "The heating and the hot water are back on the schedule."
    )
    assert {"system_mode_heat": "heat", "temperature_setpoint_hold_heat": False} in sets(mqtt_mock)
    assert {"system_mode_water": "heat", "temperature_setpoint_hold_water": False} in sets(mqtt_mock)
    await report(hass, SCHEDULE)

    # What we don't follow is said back, and nothing is sent.
    mqtt_mock.async_publish.reset_mock()
    assert await say(hass, "boost the heating for a while") == "Sorry, I didn't follow “while”"
    assert await say(hass, "boost the heating for 8 hours") == "A boost can last up to 6 hours"
    assert await say(hass, "boost the hot water to 60 degrees") == "The hot water boost has no temperature"
    assert sets(mqtt_mock) == []
    assert await hass.config_entries.async_unload(entry.entry_id)


async def test_intents_and_llm_tools(hass, mqtt_mock):
    """The intents work without the sentences (custom sentences, other agents), and an LLM
    agent gets them as tools while our entities are exposed."""
    assert await async_setup_component(hass, "homeassistant", {})
    entry = MockConfigEntry(domain="hive_local", title="Receiver", data={
        "transport": "z2m", "device": "Receiver", "base_topic": "zigbee2mqtt", "model": "slr1", "z2m_model": "SLR1c"})
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    await report(hass, {"system_mode": "heat", "temperature_setpoint_hold": False, "occupied_heating_setpoint": 20,
                        "local_temperature": 19, "running_state": "idle"})

    mqtt_mock.async_publish.reset_mock()
    response = await intent.async_handle(hass, "test", "HiveLocalBoost",
                                         {"channel": {"value": "heat"}, "minutes": {"value": "45"}, "temperature": {"value": 23}})
    assert response.speech["plain"]["speech"] == "Boosting the heating to 23 degrees for 45 minutes."
    assert sets(mqtt_mock)[-1] == {"system_mode": "emergency_heating", "temperature_setpoint_hold_duration": 45,
                                   "temperature_setpoint_hold": True, "occupied_heating_setpoint": 23.0}
    with pytest.raises(intent.IntentHandleError, match="no hot water"):
        await intent.async_handle(hass, "test", "HiveLocalBoost", {"channel": {"value": "water"}})

    context = llm.LLMContext(platform="test", context=Context(), language="en",
                             assistant=conversation.DOMAIN, device_id=None)
    tools = hive_llm.async_get_tools(hass, context, llm.LLM_API_ASSIST)
    assert tools is not None
    assert sorted(t.name for t in tools.tools) == [
        "hive_local__HiveLocalBoost", "hive_local__HiveLocalBoostLeft",
        "hive_local__HiveLocalCancelBoost", "hive_local__HiveLocalSchedule",
    ]
    assert hive_llm.async_get_tools(hass, context, "other_api") is None
    assert await hass.config_entries.async_unload(entry.entry_id)
