"""Assist (#16): intents to boost, cancel a boost, go back to the schedule and ask what's left.

The intents work with any agent: custom sentences in any language can name them, and
`llm.py` offers them as tools to an LLM agent. For HA's own agent, the English sentences in
`voice.SENTENCES` are registered as conversation triggers once `conversation` is loaded, so
they work without copying files into `custom_sentences/`. Triggers are matched before HA's
own intents, and each one calls the intent here and says its reply.

With several receivers, a channel means that channel on every receiver ("boost the heating"
boosts each one), like the panel's "Everything back to schedule".
"""

from __future__ import annotations

import logging
from collections.abc import Callable
from typing import TYPE_CHECKING, Any

from homeassistant.const import EVENT_COMPONENT_LOADED
from homeassistant.core import Event, HomeAssistant, callback
from homeassistant.helpers import intent
from homeassistant.util import dt as dt_util

from ..const import BOOST_MIN_TEMP, CHANNEL_HEAT, CHANNEL_WATER, DOMAIN, HEAT_MAX
from ..permissions import may_control
from ..protocol.z2m import BOOST_MAX_MINUTES, MODE_BOOST, MODE_SCHEDULE
from ..schedules.schedule import ScheduleError
from . import voice as v

try:  # HA 2026.x builds intent slot schemas with probatio; earlier versions with voluptuous.
    import probatio as schema
except ImportError:  # pragma: no cover
    import voluptuous as schema  # type: ignore[no-redef]

if TYPE_CHECKING:
    from hassil.recognize import RecognizeResult
    from homeassistant.components.conversation import ConversationInput

    from ..data import HiveConfigEntry

_LOGGER = logging.getLogger(__name__)

DATA_SENTENCES = f"{DOMAIN}_sentences"
_CHANNELS = (CHANNEL_HEAT, CHANNEL_WATER)
_CHANNEL_SLOT = {schema.Optional("channel"): schema.In(list(_CHANNELS))}
_CHANNEL_HELP = 'channel is "heat" for the heating or "water" for the hot water; leave it out for both.'


class _Target:
    """One channel on one receiver, with how to name it in a reply."""

    def __init__(self, entry: HiveConfigEntry, channel: str, several: bool) -> None:
        self.entry = entry
        self.channel = channel
        self.data = entry.runtime_data
        what = v.SAY[channel]
        self.name = f"the {entry.title} {what}" if several else f"the {what}"

    @property
    def status(self) -> dict[str, Any]:
        return self.data.transport.status(self.channel) or {}

    @property
    def holiday(self) -> bool:
        """Away: left to the holiday (its boost isn't one to cancel or report)."""
        return self.channel in self.data.holiday.away

    @property
    def boosting(self) -> bool:
        return self.status.get("mode") == MODE_BOOST and not self.data.holiday.is_holding(self.channel)


def _targets(hass: HomeAssistant, channel: str | None) -> list[_Target]:
    entries: list[HiveConfigEntry] = hass.config_entries.async_loaded_entries(DOMAIN)
    if not entries:
        raise intent.IntentHandleError("Hive Local has no receivers set up")
    channels = (channel,) if channel else _CHANNELS
    found = [(e, c) for e in entries for c in channels if c in e.runtime_data.transport.channels]
    if not found:
        raise intent.IntentHandleError(f"There's no {v.SAY[channel or CHANNEL_WATER]} on your Hive receiver")
    several = len(entries) > 1
    return [_Target(e, c, several) for e, c in found]


def _value(slots: dict[str, Any], name: str) -> Any:
    return slots[name]["value"] if name in slots else None


def _speak(intent_obj: intent.Intent, text: str) -> intent.IntentResponse:
    response = intent_obj.create_response()
    response.async_set_speech(text)
    return response


async def _ensure_allowed(intent_obj: intent.Intent) -> None:
    """Refuse a user who may not change the heating (HA's read-only group, #130). Without a
    user (an automation, a script) it's allowed, as for core's own intents."""
    if (user_id := intent_obj.context.user_id) is None:
        return
    user = await intent_obj.hass.auth.async_get_user(user_id)
    if user is None or not may_control(intent_obj.hass, user):
        raise intent.IntentHandleError("You don't have permission to change the heating.")


class BoostHandler(intent.IntentHandler):
    intent_type = v.INTENT_BOOST
    description = (
        "Boosts the Hive heating (to a temperature) or hot water for a while, like the Boost "
        f"button. {_CHANNEL_HELP} minutes is 1 to {BOOST_MAX_MINUTES} and temperature "
        f"{BOOST_MIN_TEMP:g} to {HEAT_MAX:g} °C (heating only); leave them out for the defaults "
        "set in Hive Local."
    )
    slot_schema = _CHANNEL_SLOT | {
        schema.Optional("minutes"): schema.Coerce(int),
        schema.Optional("temperature"): schema.Coerce(float),
    }

    async def async_handle(self, intent_obj: intent.Intent) -> intent.IntentResponse:
        await _ensure_allowed(intent_obj)
        slots = self.async_validate_slots(intent_obj.slots)
        channel = _value(slots, "channel")
        minutes = _value(slots, "minutes")
        temperature = _value(slots, "temperature")
        if minutes is not None and not 1 <= minutes <= BOOST_MAX_MINUTES:
            raise intent.IntentHandleError(f"A boost can last up to {v.say_minutes(BOOST_MAX_MINUTES)}")
        if temperature is not None:
            if channel == CHANNEL_WATER:
                raise intent.IntentHandleError("The hot water boost has no temperature")
            if not BOOST_MIN_TEMP <= temperature <= HEAT_MAX:
                raise intent.IntentHandleError(
                    f"The heating can boost to between {BOOST_MIN_TEMP:g} and {HEAT_MAX:g} degrees"
                )
        said: list[str] = []
        for target in _targets(intent_obj.hass, channel):
            defaults = target.data.boost_defaults(target.channel)
            mins = minutes if minutes is not None else defaults.minutes
            temp = (temperature if temperature is not None else defaults.temperature) if target.channel == CHANNEL_HEAT else None
            try:
                await target.data.async_boost(target.channel, mins, temp)
            except ScheduleError as err:
                raise intent.IntentHandleError(str(err)) from err
            to = f" to {v.say_temperature(temp)}" if temp is not None else ""
            said.append(f"{target.name}{to} for {v.say_minutes(mins)}")
        return _speak(intent_obj, f"Boosting {v.join(said)}.")


class CancelBoostHandler(intent.IntentHandler):
    intent_type = v.INTENT_CANCEL_BOOST
    description = (
        "Stops a Hive heating or hot water boost, going back to what it was doing before "
        f"(also stops pre-heating and rooms calling for heat). {_CHANNEL_HELP}"
    )
    slot_schema = _CHANNEL_SLOT

    async def async_handle(self, intent_obj: intent.Intent) -> intent.IntentResponse:
        await _ensure_allowed(intent_obj)
        slots = self.async_validate_slots(intent_obj.slots)
        channel = _value(slots, "channel")
        boosting = [t for t in _targets(intent_obj.hass, channel) if t.boosting]
        if not boosting:
            return _speak(intent_obj, f"{v.capitalise(_targets(intent_obj.hass, channel)[0].name)} isn't boosting." if channel else "Nothing's boosting.")
        for target in boosting:
            try:
                await target.data.async_cancel_boost(target.channel)
            except ScheduleError as err:
                raise intent.IntentHandleError(str(err)) from err
        boosts = "boosts" if len(boosting) > 1 else "boost"
        return _speak(intent_obj, f"Stopped {v.join([t.name for t in boosting])} {boosts}.")


class ScheduleHandler(intent.IntentHandler):
    intent_type = v.INTENT_SCHEDULE
    description = (
        "Puts the Hive heating or hot water back on its schedule, ending a boost or a manual "
        f"hold or turning it back on from off. Leaves an away holiday alone. {_CHANNEL_HELP}"
    )
    slot_schema = _CHANNEL_SLOT

    async def async_handle(self, intent_obj: intent.Intent) -> intent.IntentResponse:
        await _ensure_allowed(intent_obj)
        slots = self.async_validate_slots(intent_obj.slots)
        channel = _value(slots, "channel")
        changed: list[str] = []
        away: list[str] = []
        for target in _targets(intent_obj.hass, channel):
            mode = target.status.get("mode")
            if target.holiday:
                away.append(target.name)
                continue
            # Rooms calling for heat is the schedule topped up, as in the panel.
            if mode in (None, MODE_SCHEDULE) or (target.channel == CHANNEL_HEAT and target.data.demand.is_active and not target.data.demand.on_manual):
                continue
            try:
                if mode == MODE_BOOST:
                    resume = target.data.transport.resume_mode(target.channel)
                    await target.data.async_cancel_boost(target.channel)
                    if resume != MODE_SCHEDULE:
                        await target.data.async_set_mode(target.channel, MODE_SCHEDULE)
                else:
                    await target.data.async_set_mode(target.channel, MODE_SCHEDULE)
            except ScheduleError as err:
                raise intent.IntentHandleError(str(err)) from err
            changed.append(target.name)
        if changed:
            text = f"{v.capitalise(v.join(changed))} {'is' if len(changed) == 1 else 'are'} back on the schedule."
        elif not away:
            text = "Already on the schedule." if channel is None else f"{v.capitalise(_targets(intent_obj.hass, channel)[0].name)} is already on the schedule."
        else:
            text = ""
        if away:
            text += f" {v.capitalise(v.join(away))} {'is' if len(away) == 1 else 'are'} away: end that in Hive Local."
        return _speak(intent_obj, text.strip())


class BoostLeftHandler(intent.IntentHandler):
    intent_type = v.INTENT_BOOST_LEFT
    description = f"Says how long is left on a Hive heating or hot water boost. {_CHANNEL_HELP}"
    slot_schema = _CHANNEL_SLOT

    async def async_handle(self, intent_obj: intent.Intent) -> intent.IntentResponse:
        slots = self.async_validate_slots(intent_obj.slots)
        channel = _value(slots, "channel")
        targets = _targets(intent_obj.hass, channel)
        said: list[str] = []
        for target in targets:
            if not target.boosting:
                continue
            data = target.data
            if target.channel == CHANNEL_HEAT and data.preheat.is_active and data.preheat.active_for:
                at = dt_util.as_local(data.preheat.active_for).strftime("%H:%M")
                said.append(f"{target.name} is pre-heating for {at}")
            elif target.channel == CHANNEL_HEAT and data.demand.is_active and (rooms := data.demand.as_dict().get("rooms")):
                said.append(f"{target.name} is on for {v.join(list(rooms))}")
            elif isinstance(left := target.status.get("boost_remaining"), (int, float)) and left > 0:
                said.append(f"{target.name} boost has {v.say_minutes(left)} left")
            else:
                said.append(f"{target.name} is boosting")
        if not said:
            return _speak(intent_obj, f"{v.capitalise(targets[0].name)} isn't boosting." if channel else "Nothing's boosting.")
        return _speak(intent_obj, f"{v.capitalise(v.join(said))}.")


HANDLERS: tuple[type[intent.IntentHandler], ...] = (
    BoostHandler,
    CancelBoostHandler,
    ScheduleHandler,
    BoostLeftHandler,
)


@callback
def async_register(hass: HomeAssistant) -> None:
    """Register the intents, and the English sentences once `conversation` is loaded."""
    for handler in HANDLERS:
        intent.async_register(hass, handler())
    if not (hass.config.language or "en").lower().startswith("en"):
        return  # the sentences are English; other languages can name the intents in custom sentences
    if "conversation" in hass.config.components:
        _async_register_sentences(hass)
        return

    @callback
    def _loaded(event: Event) -> None:
        if event.data.get("component") == "conversation":
            _async_register_sentences(hass)

    hass.bus.async_listen(EVENT_COMPONENT_LOADED, _loaded)


@callback
def _async_register_sentences(hass: HomeAssistant) -> None:
    if hass.data.get(DATA_SENTENCES):
        return
    try:
        from homeassistant.components.conversation.agent_manager import (  # noqa: PLC0415
            get_agent_manager,
        )

        manager = get_agent_manager(hass)
        unsubs = [
            manager.register_trigger(sentences, _trigger(hass, intent_type, channel))
            for (intent_type, channel), sentences in v.SENTENCES.items()
        ]
    except (ImportError, AttributeError, TypeError) as err:
        # Not a public API: if it changes, the intents still work through custom sentences.
        _LOGGER.warning("Couldn't add Hive Local's voice commands to Assist: %s", err)
        return
    hass.data[DATA_SENTENCES] = unsubs
    _LOGGER.debug("Added %d Hive Local voice commands to Assist", sum(map(len, v.SENTENCES.values())))


def _trigger(
    hass: HomeAssistant, intent_type: str, channel: str | None
) -> Callable[[ConversationInput, RecognizeResult], Any]:
    async def _run(user_input: ConversationInput, result: RecognizeResult) -> str:
        slots: dict[str, Any] = {}
        if channel:
            slots["channel"] = {"value": channel}
        if v.DETAILS in result.entities:
            try:
                minutes, temperature = v.parse_boost(v.boost_details(user_input.text))
            except v.VoiceError as err:
                return str(err)
            if minutes is not None:
                slots["minutes"] = {"value": minutes}
            if temperature is not None:
                slots["temperature"] = {"value": temperature}
        try:
            response = await intent.async_handle(
                hass,
                DOMAIN,
                intent_type,
                slots,
                text_input=user_input.text,
                context=user_input.context,
                language=user_input.language,
                device_id=user_input.device_id,
            )
        except intent.IntentError as err:
            _LOGGER.debug("Voice command %r failed: %s", user_input.text, err)
            return str(err) or "Sorry, that didn't work"
        return response.speech.get("plain", {}).get("speech", "") or "Done"

    return _run
