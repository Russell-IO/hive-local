"""Per-entry runtime data."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime
from typing import TYPE_CHECKING

from homeassistant.config_entries import ConfigEntry
from homeassistant.helpers.dispatcher import async_dispatcher_send

from .const import CHANNEL_HEAT, DEFAULT_BOOST_MINUTES, DEFAULT_BOOST_TEMP, DEFAULT_FROST_TEMP, SIGNAL_STATUS
from .heating.demand_controller import Demand
from .heating.holiday_controller import Holiday
from .heating.preheat_controller import Preheat
from .protocol.z2m import MODE_BOOST, MODE_MANUAL, MODE_OFF, MODE_SCHEDULE
from .rooms.room_boost_controller import DATA_ROOM_BOOSTS
from .schedules.schedule import ScheduleError
from .transports import Transport

if TYPE_CHECKING:
    from .health.health import ReceiverHealth


@dataclass
class BoostDefaults:
    """Per-channel settings kept in HA, set by the number entities.

    minutes/temperature are used when a boost doesn't say otherwise; frost is the
    heating frost-protection temperature shown during schedule "off" periods.
    """

    minutes: int = DEFAULT_BOOST_MINUTES
    temperature: float = DEFAULT_BOOST_TEMP
    frost: float = DEFAULT_FROST_TEMP


@dataclass
class HiveData:
    transport: Transport
    preheat: Preheat
    holiday: Holiday
    demand: Demand
    boost: dict[str, BoostDefaults] = field(default_factory=dict)
    health: ReceiverHealth | None = None

    def boost_defaults(self, channel: str) -> BoostDefaults:
        return self.boost.setdefault(channel, BoostDefaults())

    def notify_settings(self) -> None:
        """Tell entities and open panels the settings changed."""
        async_dispatcher_send(self.transport.hass, f"{SIGNAL_STATUS}_{self.transport.entry_id}")
        async_dispatcher_send(self.transport.hass, SIGNAL_STATUS)

    async def async_boost(
        self,
        channel: str,
        minutes: int | None = None,
        temperature: float | None = None,
        *,
        rooms: bool = True,
    ) -> None:
        """Boost a channel. Heating also boosts every room this receiver heats, at the same
        length and temperature (`rooms=False` for a change to a running boost's temperature)."""
        defaults = self.boost_defaults(channel)
        minutes = minutes if minutes is not None else defaults.minutes
        temperature = temperature if temperature is not None else defaults.temperature
        if channel == CHANNEL_HEAT:
            self.demand.receiver_boosted()  # the room boosts below mustn't start a boost over it
        await self.transport.async_boost(channel, minutes, temperature)
        if channel == CHANNEL_HEAT and rooms:
            room_boosts = self.transport.hass.data.get(DATA_ROOM_BOOSTS)
            if room_boosts is not None:
                await room_boosts.async_boost_receiver(self.transport.entry_id, minutes, temperature)

    async def async_cancel_boost(self, channel: str, *, to_schedule: bool = False) -> None:
        """End a boost, back to what was running before (or to the schedule). Heating also ends
        the boosts of the rooms this receiver heats (however they were started)."""
        await self.transport.async_cancel_boost(channel, to_schedule=to_schedule)
        if channel == CHANNEL_HEAT:
            room_boosts = self.transport.hass.data.get(DATA_ROOM_BOOSTS)
            if room_boosts is not None:
                await room_boosts.async_cancel_receiver(self.transport.entry_id)

    async def async_back_to_schedule(self, channel: str) -> None:
        """Back on the schedule now: a boost ends (and with the heating's, its rooms' boosts),
        and Manual or Off, or what a boost would go back to, becomes the schedule. A pre-heat
        or rooms calling for heat already is the schedule, so they're left running."""
        if channel in self.holiday.away:
            raise ScheduleError("Away: choose I'm back to end it")
        status = self.transport.status(channel)
        if not status:
            raise ScheduleError("The receiver hasn't reported yet")
        if channel == CHANNEL_HEAT and (self.preheat.is_active or (self.demand.is_active and not self.demand.on_manual)):
            return
        mode = status["mode"]
        if channel == CHANNEL_HEAT:
            self.demand.hand_over()
        if mode == MODE_BOOST:
            # One write, whatever the boost would have gone back to.
            await self.async_cancel_boost(channel, to_schedule=True)
        elif mode != MODE_SCHEDULE:
            await self.async_set_mode(channel, MODE_SCHEDULE)

    async def async_set_holiday(self, until: datetime | None, temperature: float | None = None) -> None:
        """Away until `until` (None: until you're back): heating holds `temperature` (default:
        frost protection), hot water off, and the rooms Off."""
        if temperature is None:
            temperature = self.boost_defaults(CHANNEL_HEAT).frost
        await self.holiday.async_set(until, temperature)

    async def async_set_mode(self, channel: str, mode: str, setpoint: float | None = None) -> None:
        """Schedule | manual | off, from the panel, the climate entity or the mode select."""
        if channel == CHANNEL_HEAT and mode == MODE_SCHEDULE and self.preheat.is_active:
            return  # a pre-heat is the schedule starting early: ending it would skip that change
        if channel == CHANNEL_HEAT and mode == MODE_SCHEDULE and self.demand.is_active and not self.demand.on_manual:
            return  # rooms calling for heat is part of following the schedule (Stop ends it)
        if channel == CHANNEL_HEAT and mode == MODE_MANUAL and setpoint is None and self.demand.on_manual:
            return  # already Manual underneath: holding now would keep the rooms' boost temperature
        if channel == CHANNEL_HEAT and mode == MODE_SCHEDULE:
            self.demand.hand_over()
        await self.transport.async_set_mode(channel, mode, setpoint)

    async def async_set_target(self, channel: str, temperature: float) -> None:
        """Like turning the thermostat dial (heating only).

        Boosting: boost to the new temperature, keeping the time left. Manual: change
        the hold. Schedule: override until the next scheduled change.
        """
        if channel != CHANNEL_HEAT:
            raise ScheduleError("Hot water has no temperature")
        status = self.transport.status(channel)
        if not status:
            raise ScheduleError("The receiver hasn't reported yet")
        mode = status["mode"]
        if self.holiday.is_holding(channel):
            # Away: change the holiday temperature (the boost underneath is ours).
            await self.holiday.async_set_temperature(temperature)
            return
        if self.demand.is_active:
            # Rooms calling for heat is our boost, shown as the schedule: turning the dial ends
            # it (until the rooms are warm) and then acts on the mode underneath. Re-boosting at
            # the new temperature, as for a boost, left the boiler on for the rest of the lease.
            mode, _ = self.transport.resume_state(channel)
            await self.demand.async_step_aside("the target was changed")
        if mode == MODE_OFF:
            raise ScheduleError("Heating is off")
        if mode == MODE_BOOST:
            await self.async_boost(channel, status.get("boost_remaining") or None, temperature, rooms=False)
        elif mode == MODE_MANUAL:
            await self.transport.async_set_mode(channel, MODE_MANUAL, temperature)
        else:
            await self.transport.async_set_setpoint(channel, temperature)


type HiveConfigEntry = ConfigEntry[HiveData]
