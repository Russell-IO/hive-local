"""LLM tools (#16): offer our Assist intents to an LLM conversation agent.

Only with the Assist API, and only while one of our entities is exposed to that assistant.
"""

from __future__ import annotations

from homeassistant.components.homeassistant import async_should_expose
from homeassistant.components.llm import LLMTools
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import entity_registry as er, intent
from homeassistant.helpers.llm import LLM_API_ASSIST, IntentTool, LLMContext, Tool

from .const import DOMAIN
from .voice.intents import HANDLERS

TITLES = {
    "HiveLocalBoost": "Boost heating or hot water",
    "HiveLocalCancelBoost": "Stop a boost",
    "HiveLocalSchedule": "Back to the schedule",
    "HiveLocalBoostLeft": "Time left on a boost",
}


@callback
def async_get_tools(hass: HomeAssistant, llm_context: LLMContext, api_id: str) -> LLMTools | None:
    if api_id != LLM_API_ASSIST or not llm_context.assistant:
        return None
    if not any(
        entry.platform == DOMAIN and async_should_expose(hass, llm_context.assistant, entry.entity_id)
        for entry in er.async_get(hass).entities.values()
    ):
        return None
    ours = {handler.intent_type for handler in HANDLERS}
    tools: list[Tool] = [
        IntentTool(
            f"{DOMAIN}__{handler.intent_type}",
            handler,
            title=TITLES.get(handler.intent_type),
            integration=DOMAIN,
        )
        for handler in intent.async_get(hass)
        if handler.intent_type in ours
    ]
    return LLMTools(tools=tools) if tools else None
