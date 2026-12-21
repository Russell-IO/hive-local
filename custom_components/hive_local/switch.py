"""Switches (heating), kept in HA: pre-heat, and rooms calling for heat."""

from __future__ import annotations

from typing import Any

from homeassistant.components.switch import SwitchEntity
from homeassistant.const import EntityCategory
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
from homeassistant.helpers.restore_state import RestoreEntity

from .const import CHANNEL_HEAT
from .data import HiveConfigEntry
from .entity import HiveEntity


async def async_setup_entry(
    hass: HomeAssistant,
    entry: HiveConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    entities: list[SwitchEntity] = []
    if entry.runtime_data.preheat.available:
        entities += [PreheatSwitch(entry, CHANNEL_HEAT), EarlyStopSwitch(entry, CHANNEL_HEAT)]
    # Away: until you're back (the holiday with no end), heating, hot water and the rooms.
    entities.append(AwaySwitch(entry, CHANNEL_HEAT if entry.runtime_data.preheat.available else entry.runtime_data.transport.channels[0]))
    if entry.runtime_data.demand.available:
        entities += [RoomDemandSwitch(entry, CHANNEL_HEAT), RoomDemandOutsideSwitch(entry, CHANNEL_HEAT),
                     RoomDemandManualSwitch(entry, CHANNEL_HEAT)]
    async_add_entities(entities)


class _RestoredSwitch(HiveEntity, SwitchEntity, RestoreEntity):
    _attr_entity_category = EntityCategory.CONFIG

    async def _async_set(self, on: bool) -> None:
        raise NotImplementedError

    async def async_turn_on(self, **kwargs: Any) -> None:
        await self._async_set(True)
        self.async_write_ha_state()

    async def async_turn_off(self, **kwargs: Any) -> None:
        await self._async_set(False)
        self.async_write_ha_state()

    async def async_added_to_hass(self) -> None:
        await super().async_added_to_hass()
        if (last := await self.async_get_last_state()) and last.state == "on":
            await self._async_set(True)


class PreheatSwitch(_RestoredSwitch):
    def __init__(self, entry: HiveConfigEntry, channel: str) -> None:
        super().__init__(entry, channel, "preheat")

    @property
    def is_on(self) -> bool:
        return self._data.preheat.enabled

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        info = self._data.preheat.as_dict()
        return {
            "warm_up_rate": info["rate"],
            "warm_up_rate_now": info["rate_now"],
            "warm_ups_seen": info["warmups"],
            # Weather-aware (#121): °C an hour faster per degree warmer outside, once fitted.
            "warm_up_rate_per_outdoor_degree": info["slope"],
            "outdoor_temperature": info["outdoor"],
            "schedule_known": info["schedule_known"],
            "pre_heating_for": info["active_for"],
            "next_start": (info["next"] or {}).get("start"),
        }

    async def _async_set(self, on: bool) -> None:
        await self._data.preheat.async_set_enabled(on)


class EarlyStopSwitch(_RestoredSwitch):
    """Early stop: turn the heating down before a scheduled drop, if the house would coast. Off by default."""

    def __init__(self, entry: HiveConfigEntry, channel: str) -> None:
        super().__init__(entry, channel, "early_stop")

    @property
    def is_on(self) -> bool:
        return self._data.preheat.early_stop

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        info = self._data.preheat.as_dict()["early_stop"]
        return {
            "cool_down_rate": info["cooling"],
            "cool_downs_seen": info["cooldowns"],
            "stopping_early_for": info["stopping_for"],
            "next_stop": (info["next"] or {}).get("start"),
        }

    async def _async_set(self, on: bool) -> None:
        await self._data.preheat.async_set_early_stop(on)


class RoomDemandSwitch(_RestoredSwitch):
    """Rooms call for heat: boost the heating while a room of this receiver is cold. Off by default."""

    def __init__(self, entry: HiveConfigEntry, channel: str) -> None:
        super().__init__(entry, channel, "room_demand")

    @property
    def is_on(self) -> bool:
        return self._data.demand.enabled

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        info = self._data.demand.as_dict()
        return {"heating_for": info["rooms"], "rooms_calling": info["calling"], "reason": info["reason"]}

    async def _async_set(self, on: bool) -> None:
        await self._data.demand.async_set_enabled(on)


class RoomDemandOutsideSwitch(_RestoredSwitch):
    """Let rooms call for heat during the schedule's "off" periods too. Off by default."""

    def __init__(self, entry: HiveConfigEntry, channel: str) -> None:
        super().__init__(entry, channel, "room_demand_outside_schedule")

    @property
    def is_on(self) -> bool:
        return self._data.demand.outside_schedule

    async def _async_set(self, on: bool) -> None:
        await self._data.demand.async_set_outside_schedule(on)


class RoomDemandManualSwitch(_RestoredSwitch):
    """Let rooms call for heat while the heating is on Manual too (back to Manual after). Off by default."""

    def __init__(self, entry: HiveConfigEntry, channel: str) -> None:
        super().__init__(entry, channel, "room_demand_from_manual")

    @property
    def is_on(self) -> bool:
        return self._data.demand.from_manual

    async def _async_set(self, on: bool) -> None:
        await self._data.demand.async_set_from_manual(on)


class AwaySwitch(HiveEntity, SwitchEntity):
    """Away until you're back: the heating holds frost protection (its self-ending boost,
    renewed while away), hot water is off, and the rooms go Off; turning it off puts
    everything back. On while any holiday runs (a dated one too), so off also ends that."""

    _attr_translation_key = "away"

    def __init__(self, entry: HiveConfigEntry, channel: str) -> None:
        super().__init__(entry, channel, "away")
        self._attr_translation_key = "away"
        self._attr_unique_id = f"{entry.entry_id}_away"

    @property
    def is_on(self) -> bool:
        return bool(self._data.holiday.away)

    @property
    def icon(self) -> str:
        return "mdi:bag-suitcase" if self.is_on else "mdi:home"

    async def async_turn_on(self, **kwargs: Any) -> None:
        if not self.is_on:
            await self._data.async_set_holiday(None)

    async def async_turn_off(self, **kwargs: Any) -> None:
        await self._data.holiday.async_cancel()
