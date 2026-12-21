"""Websocket API used by the sidebar panel.

hive_local/devices                                  -> configured receivers + limits
hive_local/subscribe                                -> pushes {"status": {entry_id: {...}}} on every change
hive_local/get   {entry_id, channel}                -> {"schedule": {day: [...]}, "complete": bool}
hive_local/set   {entry_id, channel, schedule}
hive_local/mode  {entry_id, channel, mode, setpoint?}   mode = schedule | manual | off
hive_local/boost {entry_id, channel, minutes?, temperature?}
hive_local/cancel_boost {entry_id, channel}
hive_local/back_to_schedule {entry_id, channel}  a boost ends and Manual / Off go back to the schedule
hive_local/target {entry_id, temperature}  like turning the thermostat dial (heating)
hive_local/preheat {entry_id, channel?, enabled?, max_lead?, early_stop?, early_stop_max_lead?}  pre-heat settings (heating only)
hive_local/demand {entry_id, channel?, enabled?, outside_schedule?, from_manual?}  rooms call for heat (heating only, through its switches)
hive_local/defaults {entry_id, channel, boost_minutes?, boost_temperature?, frost_temperature?} (through the number entities)
hive_local/settings                                -> {"outdoor_entity", "outdoor_candidates", "gas_meter", "gas_meter_candidates", "fit", "output_kw", "output_basis", "boiler_kw", "price_source", "fixed_price", "price_candidates", "energy_price", "price", "currency"} (house-wide)
hive_local/tidy | tidy/apply | tidy/undo      -> {receiver: [...], valves: [...], pending, undoable} (ZHA/Z2M duplicates)
hive_local/settings/set {outdoor_entity?, gas_meter?, boiler_kw?, price_source?: "energy"|"fixed"|entity_id|null, fixed_price?}
hive_local/stats {entry_id, channel, days: 1|7|30, offset?: periods back} -> heating time, cycles, modes, temperatures, outdoor temperature and the cost per hour of heating if set (from the recorder)
hive_local/holiday/set {until?, temperature?, entry_id?}  away until `until`, or until you're back without it (every receiver without entry_id; the rooms go Off too)
hive_local/holiday/cancel {entry_id?}               back to the previous modes now
Rooms are house-wide, so these don't take an entry_id:
hive_local/rooms/subscribe                         -> pushes {"receivers", "rooms"} on any room/valve/sensor/battery change
hive_local/rooms/candidates                        -> {"valves", "sensors", "windows", "receivers"} for the room editor
hive_local/rooms/valves                            -> {"valves": every Hive valve with state, battery, area, room and identify} for the Devices tab
hive_local/rooms/suggest                           -> {"rooms": a room per area with free Hive valves, "receivers"} for first-time setup
hive_local/rooms/identify {entity_id}              -> presses the valve's Identify button (it flashes its light)
hive_local/rooms/save {room_id?, name, valves, sensors?, receiver?, sensor_on_valves?, windows?, window_detection?}
hive_local/rooms/delete {room_id}
hive_local/rooms/set_target {room_id, temperature} -> {"failed": [valves that refused]} (while boosting: the boost's temperature)
hive_local/rooms/mode {room_id, mode: schedule|manual|off} -> {"failed": [...]} (as the room's climate entity)
hive_local/rooms/stats {room_id, days?, offset?}      -> like hive_local/stats, from the room's climate entity
hive_local/rooms/boost {room_id, minutes, temperature} -> {"failed": [...]} (the valves for a while, and the boiler)
hive_local/rooms/cancel_boost {room_id}            -> {"ok": true} (the valves' own targets back)
hive_local/rooms/back_to_schedule {room_id}        -> {"failed": [...]} (a boost ends, then the valves' own schedule)
hive_local/rooms/stats also returns `insights` (#122): the room's learned cool-down / warm-up rates and whether it can't reach its target
hive_local/rooms/preheat {room_id, enabled?, max_lead?, stop?} -> the room's pre-heat (warm it up early for its valves' schedule)
Schedules on the room's valves (#5; valve_schedule.py):
hive_local/rooms/schedule/get {room_id}            -> {"schedule", "complete", "differs": [days the valves disagree on], "valves": [per valve: days, error, clock, schedule_mode], "limits"}
hive_local/rooms/schedule/set {room_id, schedule}  -> {"schedule", "commands", "valves": [per valve: commands, clock, error], "failed"}  (every valve, one command per day)
Who may use each command (#130; access.py): reads are open to every user; commands that change a
receiver, room or valve need control of every entity involved; configuration (rooms/save|delete,
settings/set, tidy/apply|undo, schedules/profile/*) is admin only. `unauthorized` otherwise.
Schedule versions and profiles (#7; schedule_library.py), for a receiver channel {entry_id, channel} or a room {room_id}:
hive_local/schedules                    -> {"versions": [{id, at, source: read|write, schedule, complete}], "profiles": [{name, at, schedule}], "presets": [{name, description, schedule}] (built-in recommended weeks, never stored)}
hive_local/schedules/profile/save {name, schedule} -> the same, plus "replaced"
hive_local/schedules/profile/delete {name}         -> the same
"""

from __future__ import annotations

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback

from .access import access_of
from .house import ws_holiday_cancel, ws_holiday_set, ws_settings, ws_settings_set, ws_tidy, ws_tidy_apply, ws_tidy_undo
from .receiver import (
    ws_back_to_schedule,
    ws_boost,
    ws_cancel_boost,
    ws_defaults,
    ws_demand,
    ws_devices,
    ws_get,
    ws_mode,
    ws_preheat,
    ws_set,
    ws_subscribe,
    ws_target,
)
from .rooms import (
    ws_rooms_back_to_schedule,
    ws_rooms_boost,
    ws_rooms_cancel_boost,
    ws_rooms_candidates,
    ws_rooms_delete,
    ws_rooms_identify,
    ws_rooms_mode,
    ws_rooms_preheat,
    ws_rooms_save,
    ws_rooms_schedule_get,
    ws_rooms_schedule_set,
    ws_rooms_set_target,
    ws_rooms_subscribe,
    ws_rooms_suggest,
    ws_rooms_valves,
)
from .schedules import ws_schedules, ws_schedules_profile_delete, ws_schedules_profile_save
from .stats import ws_rooms_stats, ws_stats


@callback
def async_register(hass: HomeAssistant) -> None:
    for command in (
        ws_devices,
        ws_subscribe,
        ws_get,
        ws_set,
        ws_mode,
        ws_boost,
        ws_cancel_boost,
        ws_back_to_schedule,
        ws_target,
        ws_preheat,
        ws_demand,
        ws_defaults,
        ws_settings,
        ws_settings_set,
        ws_tidy,
        ws_tidy_apply,
        ws_tidy_undo,
        ws_holiday_set,
        ws_holiday_cancel,
        ws_stats,
        ws_rooms_subscribe,
        ws_rooms_candidates,
        ws_rooms_valves,
        ws_rooms_suggest,
        ws_rooms_identify,
        ws_rooms_save,
        ws_rooms_delete,
        ws_rooms_set_target,
        ws_rooms_boost,
        ws_rooms_stats,
        ws_rooms_mode,
        ws_rooms_cancel_boost,
        ws_rooms_back_to_schedule,
        ws_rooms_preheat,
        ws_rooms_schedule_get,
        ws_rooms_schedule_set,
        ws_schedules,
        ws_schedules_profile_save,
        ws_schedules_profile_delete,
    ):
        if access_of(command) is None:  # every command says who may use it (#130)
            raise RuntimeError(f"{command.__name__} has no access level")
        websocket_api.async_register_command(hass, command)
