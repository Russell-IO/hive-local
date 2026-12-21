"""Small Home Assistant helpers shared by the controllers."""

from __future__ import annotations

from contextvars import ContextVar
from typing import Any

from homeassistant.const import ATTR_UNIT_OF_MEASUREMENT, UnitOfTemperature
from homeassistant.core import Context, HomeAssistant, callback
from homeassistant.helpers import area_registry as ar, device_registry as dr, entity_registry as er
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.util.unit_conversion import TemperatureConverter

from .const import DOMAIN, SIGNAL_ROOMS, SIGNAL_STATUS
from .rooms.rooms import average, room_sensors, sensor_value

# The context of the user whose websocket command is running (#130; set by websocket/access.py),
# so the services we call on their behalf carry it. None in background jobs.
USER_CONTEXT: ContextVar[Context | None] = ContextVar("hive_local_user_context", default=None)


def user_context() -> Context | None:
    """The context of the user whose command is running now, for the services it calls."""
    return USER_CONTEXT.get()


def area_name(hass: HomeAssistant, entity_id: str) -> str | None:
    """The name of an entity's area, or its device's when the entity has none."""
    entry = er.async_get(hass).async_get(entity_id)
    area_id = entry.area_id if entry else None
    if not area_id and entry and entry.device_id:
        device = dr.async_get(hass).async_get(entry.device_id)
        area_id = device.area_id if device else None
    area = ar.async_get(hass).async_get_area(area_id) if area_id else None
    return area.name if area else None


@callback
def poke_demand(hass: HomeAssistant) -> None:
    """Each receiver's rooms calling for heat looks again now, not at its next minute: a room
    turned down (or Off) should let the boiler go as soon as it can, and a boosted or
    pre-heating room should call for heat at once."""
    for entry in hass.config_entries.async_loaded_entries(DOMAIN):
        if (demand := getattr(entry.runtime_data, "demand", None)) is not None:
            demand.poke()


@callback
def rooms_changed(hass: HomeAssistant, *, rooms_only: bool = False) -> None:
    """Tell the panel's rooms subscription, and unless rooms_only, each receiver's rooms
    demand and status, that something on a room changed."""
    async_dispatcher_send(hass, SIGNAL_ROOMS)
    if rooms_only:
        return
    poke_demand(hass)
    async_dispatcher_send(hass, SIGNAL_STATUS)


def sensor_reading(hass: HomeAssistant, entity_id: str) -> float | None:
    """A temperature sensor's reading in HA's unit system, or None (unavailable, not a number, nonsense)."""
    state = hass.states.get(entity_id)
    value = sensor_value(state.state) if state else None
    if value is None or state is None:
        return None
    unit, wanted = state.attributes.get(ATTR_UNIT_OF_MEASUREMENT), hass.config.units.temperature_unit
    if unit in (UnitOfTemperature.CELSIUS, UnitOfTemperature.FAHRENHEIT) and unit != wanted:
        value = TemperatureConverter.convert(value, unit, wanted)
    return value


def room_sensor_temperature(hass: HomeAssistant, room: dict[str, Any]) -> float | None:
    """The room temperature from its sensors (#23): the average of those reporting, in HA's
    unit system; None when it has none or none is reporting (the valves' readings then)."""
    return average([v for s in room_sensors(room) if (v := sensor_reading(hass, s)) is not None])


def outdoor_now(hass: HomeAssistant) -> float | None:
    """The outside temperature now, from the house's outdoor entity (Settings → Outside
    temperature), in HA's unit system, or None without one or a reading."""
    from .stats.stats import outdoor_from_state  # noqa: PLC0415

    entity_id = outdoor_entity(hass)
    if not entity_id or (state := hass.states.get(entity_id)) is None:
        return None
    found = outdoor_from_state(entity_id.split(".", 1)[0], state.state, dict(state.attributes))
    if found is None:
        return None
    value, unit = found
    to_unit = hass.config.units.temperature_unit
    if unit and unit != to_unit and unit in TemperatureConverter.VALID_UNITS:
        value = TemperatureConverter.convert(value, unit, to_unit)
    return round(value, 1)


def outdoor_entity(hass: HomeAssistant) -> str | None:
    """The house's outdoor temperature entity, if one is set."""
    from .settings import DATA_SETTINGS  # noqa: PLC0415 - settings imports these helpers

    return getattr(hass.data.get(DATA_SETTINGS), "outdoor_entity", None) or None


def degrees(hass: HomeAssistant, celsius: float) -> float:
    """A temperature difference given in °C, in HA's unit system."""
    return celsius * 1.8 if hass.config.units.temperature_unit == UnitOfTemperature.FAHRENHEIT else celsius
