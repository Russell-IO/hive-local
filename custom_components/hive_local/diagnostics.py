"""Diagnostics download: what a bug report needs (#12).

On the entry, and on each of its devices (the receiver and its rooms): the device's
download is the entry's, plus that device and, for a room, its room.
"""

from __future__ import annotations

from dataclasses import asdict
from typing import Any

from homeassistant.components.diagnostics import async_redact_data
from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr, entity_registry as er

from .const import CONF_DEVICE_ID, DOMAIN
from .data import HiveConfigEntry
from .rooms.insights_controller import DATA_ROOM_INSIGHTS
from .rooms.room_boost_controller import DATA_ROOM_BOOSTS
from .rooms.room_manager import DATA_ROOMS
from .rooms.room_preheat_controller import DATA_ROOM_PREHEAT
from .rooms.window_controller import DATA_WINDOWS
from .schedules.schedule_library_store import DATA_SCHEDULE_LIBRARY
from .settings import DATA_SETTINGS
from .tidy import DATA_TIDY
from .valves.valve_clock_controller import DATA_VALVE_CLOCKS
from .valves.valve_sensor_controller import DATA_VALVE_SENSORS

TO_REDACT = {CONF_DEVICE_ID, "unique_id", "ieee", "identifiers", "connections", "serial_number"}


async def async_get_config_entry_diagnostics(
    hass: HomeAssistant, entry: HiveConfigEntry
) -> dict[str, Any]:
    data = entry.runtime_data
    rooms = hass.data.get(DATA_ROOMS)
    entities = [
        {
            "entity_id": e.entity_id,
            "disabled": e.disabled_by is not None,
            "state": (s.state if (s := hass.states.get(e.entity_id)) else None),
            "attributes": dict(s.attributes) if s else None,
        }
        for e in er.async_entries_for_config_entry(er.async_get(hass), entry.entry_id)
    ]
    device = None
    if (device_id := entry.data.get(CONF_DEVICE_ID)) and (zha_device := dr.async_get(hass).async_get(device_id)):
        device = _device(zha_device)
    return {
        "entry": async_redact_data(
            {"title": entry.title, "version": entry.version, "data": dict(entry.data), "options": dict(entry.options)},
            TO_REDACT,
        ),
        "integration_version": _version(hass),
        "zha_device": device,
        "transport": async_redact_data(data.transport.diagnostics(), TO_REDACT),
        "boost_defaults": {c: asdict(d) for c, d in data.boost.items()},
        "preheat": data.preheat.diagnostics(),
        "holiday": data.holiday.diagnostics(),
        "demand": data.demand.diagnostics(),
        "health": data.health.diagnostics() if data.health else None,
        "entities": entities,
        "rooms": [r for r in rooms.rooms if r.get("receiver") in (None, entry.entry_id)] if rooms else None,
        # House-wide: what each room valve was given from its room's sensor (issue #3).
        "valve_sensors": vs.diagnostics() if (vs := hass.data.get(DATA_VALVE_SENSORS)) else None,
        # House-wide: each Hive valve's clock on ZHA (Zigbee2MQTT manages its own).
        "valve_clocks": vc.diagnostics() if (vc := hass.data.get(DATA_VALVE_CLOCKS)) else None,
        "room_boosts": rbs.diagnostics() if (rbs := hass.data.get(DATA_ROOM_BOOSTS)) else None,
        "room_preheat": rph.diagnostics() if (rph := hass.data.get(DATA_ROOM_PREHEAT)) else None,
        "room_insights": ri.diagnostics() if (ri := hass.data.get(DATA_ROOM_INSIGHTS)) else None,
        "windows": win.diagnostics() if (win := hass.data.get(DATA_WINDOWS)) else None,
        "house_settings": _settings(hass),
        "tidy": dict(tidy.changed) if (tidy := hass.data.get(DATA_TIDY)) else None,
        # How many schedule versions are kept, and the profiles' names (issue #7).
        "schedule_library": lib.diagnostics() if (lib := hass.data.get(DATA_SCHEDULE_LIBRARY)) else None,
    }


async def async_get_device_diagnostics(
    hass: HomeAssistant, entry: HiveConfigEntry, device: dr.DeviceEntry
) -> dict[str, Any]:
    """The entry's diagnostics, plus this device and, for a room's device, the room."""
    result = await async_get_config_entry_diagnostics(hass, entry)
    result["device"] = _device(device)
    room_id = next(
        (ident[5:] for domain, ident in device.identifiers if domain == DOMAIN and ident.startswith("room_")),
        None,
    )
    if room_id is not None and (rooms := hass.data.get(DATA_ROOMS)):
        result["room"] = next((r for r in rooms.rooms if r.get("id") == room_id), None)
        result["room_entities"] = [
            e["entity_id"] for e in result["entities"]
            if (reg := er.async_get(hass).async_get(e["entity_id"])) and reg.device_id == device.id
        ]
    return result


def _device(device: dr.DeviceEntry) -> dict[str, Any]:
    return {
        "name": device.name_by_user or device.name,
        "manufacturer": device.manufacturer,
        "model": device.model,
        "model_id": device.model_id,
        "sw_version": device.sw_version,
        "hw_version": device.hw_version,
    }


def _settings(hass: HomeAssistant) -> dict[str, Any] | None:
    """House-wide settings (outdoor temperature, heating cost)."""
    if (settings := hass.data.get(DATA_SETTINGS)) is None:
        return None
    output = settings.output_kw()
    return {
        "outdoor_entity": settings.outdoor_entity,
        "onboarded": settings.onboarded,
        "boiler_kw": settings.boiler_kw,
        "gas_meter": settings.gas_meter,
        "fit": settings.fit.as_dict() if settings.fit else None,
        "learned_at": settings.learned_at,
        "output_kw": {"kw": round(output[0], 2), "source": output[1]} if output else None,
        "price_source": settings.price_source,
        "fixed_price": settings.fixed_price,
    }


def _version(hass: HomeAssistant) -> str | None:
    from homeassistant.loader import async_get_loaded_integration  # noqa: PLC0415

    try:
        return str(async_get_loaded_integration(hass, DOMAIN).version)
    except Exception:  # noqa: BLE001
        return None
