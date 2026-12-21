"""Heating as a climate entity.

auto = follow the onboard schedule, heat = manual hold, off = off.
Boost is a preset; clearing it goes back to whatever was running before.
Changing the temperature on auto overrides it until the next scheduled change.
"""

from __future__ import annotations

from typing import Any

from homeassistant.components.climate import (
    ATTR_HVAC_MODE,
    PRESET_AWAY,
    PRESET_BOOST,
    PRESET_NONE,
    ClimateEntity,
    ClimateEntityFeature,
    HVACAction,
    HVACMode,
)
from homeassistant.const import ATTR_TEMPERATURE, UnitOfTemperature
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .const import BOOST_MIN_TEMP, CHANNEL_HEAT, HEAT_MAX, HEAT_MIN
from .data import HiveConfigEntry
from .entity import HiveStatusEntity
from .protocol.z2m import MODE_BOOST, MODE_MANUAL, MODE_OFF, MODE_SCHEDULE
from .rooms.room_climate import async_setup_rooms
from .schedules.schedule import ScheduleError

TO_HVAC = {MODE_SCHEDULE: HVACMode.AUTO, MODE_MANUAL: HVACMode.HEAT, MODE_OFF: HVACMode.OFF}
FROM_HVAC = {v: k for k, v in TO_HVAC.items()}


async def async_setup_entry(
    hass: HomeAssistant,
    entry: HiveConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    if CHANNEL_HEAT in entry.runtime_data.transport.channels:
        async_add_entities([HiveClimate(entry)])
        # A climate entity per room this receiver heats.
        async_setup_rooms(hass, entry, async_add_entities)


class HiveClimate(HiveStatusEntity, ClimateEntity):
    _attr_hvac_modes = list(TO_HVAC.values())
    _attr_supported_features = (
        ClimateEntityFeature.TARGET_TEMPERATURE
        | ClimateEntityFeature.PRESET_MODE
        | ClimateEntityFeature.TURN_ON
        | ClimateEntityFeature.TURN_OFF
    )
    _attr_native_temperature_unit = UnitOfTemperature.CELSIUS
    _attr_target_temperature_step = 0.5
    _attr_min_temp = BOOST_MIN_TEMP
    _attr_max_temp = HEAT_MAX

    def __init__(self, entry: HiveConfigEntry) -> None:
        super().__init__(entry, CHANNEL_HEAT, "climate")

    @property
    def hvac_mode(self) -> HVACMode | None:
        if not self._status:
            return None
        mode = self._status["mode"]
        if mode == MODE_BOOST:
            # Boost is a preset on top of whatever it'll go back to.
            mode = self._data.transport.resume_mode(self._channel)
        return TO_HVAC[mode]

    @property
    def hvac_action(self) -> HVACAction | None:
        if not self._status:
            return None
        if self._status["mode"] == MODE_OFF:
            return HVACAction.OFF
        return HVACAction.HEATING if self._status["heating"] else HVACAction.IDLE

    @property
    def preset_modes(self) -> list[str]:
        # Away only shows while a holiday runs: it needs an end time, so it's set with
        # the hive_local.set_holiday action (or the panel), and cleared from here.
        if self._channel in self._data.holiday.away:
            return [PRESET_NONE, PRESET_BOOST, PRESET_AWAY]
        return [PRESET_NONE, PRESET_BOOST]

    @property
    def preset_mode(self) -> str | None:
        if not self._status:
            return None
        # While away the heating is our boost underneath; one someone starts on top shows as boost.
        if self._data.holiday.is_holding(self._channel):
            return PRESET_AWAY
        if self._status["mode"] == MODE_BOOST:
            return PRESET_BOOST
        return PRESET_AWAY if self._channel in self._data.holiday.away else PRESET_NONE

    @property
    def native_current_temperature(self) -> float | None:
        return self._status["current_temperature"] if self._status else None

    @property
    def native_target_temperature(self) -> float | None:
        if not self._status or self._status["mode"] == MODE_OFF:
            return None
        setpoint = self._status["setpoint"]
        if self._data.demand.on_manual:
            # Rooms heating from Manual: show the hold underneath, which a change here sets.
            setpoint = self._data.transport.resume_state(self._channel)[1]
        if not isinstance(setpoint, (int, float)):
            return None
        # Hive reports 1°C during a schedule "off" period, when the thermostat really
        # holds its frost-protection temperature. Show that (set in HA to match the
        # thermostat) so the target is meaningful and the control stays adjustable.
        if setpoint <= HEAT_MIN:
            return self._data.boost_defaults(self._channel).frost
        return max(setpoint, BOOST_MIN_TEMP)

    # HA before 2026.12 reads the old names; providing both in one class keeps 2026.12+ quiet (#112).
    _attr_temperature_unit = _attr_native_temperature_unit
    current_temperature = native_current_temperature
    target_temperature = native_target_temperature

    async def async_set_temperature(self, **kwargs: Any) -> None:
        """Like turning the thermostat dial.

        - Boosting: change the boost temperature, keeping the time left.
        - auto: override until the next scheduled change (only the setpoint is sent).
        - heat: change the manual hold.
        """
        hvac_mode = kwargs.get(ATTR_HVAC_MODE)
        if hvac_mode == HVACMode.OFF:
            await self.async_set_hvac_mode(HVACMode.OFF)
            return
        if (temperature := kwargs.get(ATTR_TEMPERATURE)) is not None:
            if hvac_mode is None and self._data.holiday.is_holding(self._channel):
                await self._run(self._data.holiday.async_set_temperature(temperature))
            elif hvac_mode is None and self._data.demand.is_active:
                # Rooms calling for heat (our boost): ends it, then acts on the schedule.
                await self._run(self._data.async_set_target(self._channel, temperature))
            elif hvac_mode is None and self.preset_mode == PRESET_BOOST:
                await self._run(self._data.async_boost(self._channel, self._boost_minutes_left(), temperature, rooms=False))
            elif (hvac_mode or self.hvac_mode) == HVACMode.AUTO:
                if hvac_mode is not None and self.hvac_mode != HVACMode.AUTO:
                    await self.async_set_hvac_mode(HVACMode.AUTO)
                await self._run(self._data.transport.async_set_setpoint(self._channel, temperature))
            else:
                await self._run(self._data.transport.async_set_mode(self._channel, MODE_MANUAL, temperature))
        elif hvac_mode is not None:
            await self.async_set_hvac_mode(hvac_mode)

    async def async_set_hvac_mode(self, hvac_mode: HVACMode) -> None:
        await self._run(self._data.async_set_mode(self._channel, FROM_HVAC[hvac_mode]))

    async def async_set_preset_mode(self, preset_mode: str) -> None:
        if preset_mode == PRESET_BOOST:
            await self._run(self._data.async_boost(self._channel))
        elif preset_mode == PRESET_AWAY:
            if self.preset_mode != PRESET_AWAY:
                raise ServiceValidationError("Use the hive_local.set_holiday action: it needs an end time")
        elif self.preset_mode == PRESET_BOOST:
            await self._run(self._data.async_cancel_boost(self._channel))
        elif self.preset_mode == PRESET_AWAY:
            await self._run(self._data.holiday.async_cancel())

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        # Stats counts a pre-heat as following the schedule, not as a boost.
        until = self._data.holiday.until(self._channel)
        # Rooms calling for heat is a boost underneath too, but it's still the schedule.
        return {
            "preheat": self._data.preheat.is_active,
            "early_stop": self._data.preheat.is_stopping,
            "holiday_until": until.isoformat() if until else None,
            "room_demand": self._data.demand.rooms_heating(),
        }

    def _boost_minutes_left(self) -> int | None:
        """Changing the temperature mid-boost keeps the time left (None: use the default)."""
        if self._status and self._status["mode"] == MODE_BOOST and self._status["boost_remaining"]:
            return self._status["boost_remaining"]
        return None

    async def async_turn_on(self) -> None:
        await self.async_set_hvac_mode(HVACMode.AUTO)

    async def async_turn_off(self) -> None:
        await self.async_set_hvac_mode(HVACMode.OFF)

    async def _run(self, coro) -> None:
        try:
            await coro
        except ScheduleError as err:
            raise ServiceValidationError(str(err)) from err
