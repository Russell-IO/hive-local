# Room sensor on Sonoff TRVZB valves (#133)

Goal: "Use the room sensor on the valves" works for Sonoff TRVZB valves on Zigbee2MQTT as it does for Hive (Danfoss Ally) valves, so a TRVZB regulates on the room's temperature instead of its own reading beside the radiator. Hive valves behave exactly as today.

Facts (checked 2026-12-21):
- zigbee-herdsman-converters `sonoff.ts`, TRVZB: `temperature_sensor_select` (enum `local_temperature` 0, `remote_temperature` 1, `remote_source_offline` 2; the device reports 0x03 and goes back to remote when the source returns) and `external_temperature_input` (°C, 0-99.9, step 0.1, scale 100, entity category config). HA's entities: `select.<…>` unique id `<ieee>_temperature_sensor_select_zigbee2mqtt`, `number.<…>` unique id `<ieee>_external_temperature_input_zigbee2mqtt`, no translation keys.
- How long the TRVZB trusts a reading is undocumented (converter, Zigbee2MQTT's page, Sonoff). Users measure the fallback to `remote_source_offline` at about 2 h without a new value (119-124 min, better_thermostat#2704); community setups resend every 15-30 min.
- ZHA: not covered here (its TRVZB quirk's entity names are unverified); a ZHA TRVZB keeps reporting `unsupported`.

## 1. `valve_sensor.py` (pure)

- `entity_role`: `number` matching `external_temperature_input` is `EXTERNAL` too; new role `SELECT` for a `select` matching `temperature_sensor_select` (unique-id suffix, through `valve_entities.matches`).
- Intervals: a new mode `REMOTE` (a TRVZB) beside `radiator_covered`'s True / False / unknown: at most every 5 min, refreshed by 30 min (`INTERVALS[REMOTE] = (5 min, 30 min)`, so with `MARGIN` every 25 min), well inside the ~2 h fallback. `decide` and `valve_status` take it where they take `covered` today.
- `native` / `celsius` already treat a 0-99.9 range as °C: rounded to 0.1, clamped to 0-99.9.
- Option names: `LOCAL = "local_temperature"`, `REMOTE_OPTION = "remote_temperature"`, `OFFLINE = "remote_source_offline"`.
- `valve_status(..., offline=False)`: `offline` (the select reads `remote_source_offline`) makes a supported, wanted valve `WAITING`.

## 2. `valve_sensor_controller.py`

- `entities(valve)` also returns the device's `SELECT` entity.
- `_async_valve` for a valve with a select (a TRVZB):
  - mode `REMOTE` for `decide`;
  - a value to send is written to the number (as today), then, while the room pushes a reading, the select is set to `remote_temperature` if it reads `local_temperature` (each check, so it's put back if someone changes it; `remote_source_offline` is left alone, as the next value brings it back by itself);
  - `NOT_USED` (sensor unavailable, toggle off, room deleted, valve out of the room) sets the select to `local_temperature` instead of writing -80 to the number.
- What was sent stays in memory only, as for Hive valves: after a restart with the toggle off the select isn't reset, and the TRVZB falls back by itself after ~2 h.
- `valve_status` passes `offline`; diagnostics add the select and its state.

## 3. Rooms and panel

- `rooms._CAPABILITIES[SONOFF_TRVZB]` gains `ROOM_SENSOR`, so the editor's toggle and the room's sensor note cover TRVZB rooms (the "heats to its own reading" note goes for them). A ZHA TRVZB shows `unsupported` from the status.
- Docs: hardware.md and rooms.md say the TRVZB uses the room sensor on Zigbee2MQTT; CLAUDE.md notes.

## 4. Tests (red first)

- `tests/test_valve_sensor.py`: the two TRVZB unique ids get `EXTERNAL` / `SELECT`; `REMOTE` intervals (first value at once, not again within 5 min, a 0.2 °C change after 5 min, a refresh at 25 min); clamping to 0-99.9; `valve_status` with `offline`; the Danfoss cases unchanged.
- `tests/e2e/test_valve_sensor_e2e.py` (or the existing room sensor e2e): a Z2M TRVZB device with the number and select entities in a room with a sensor: the select set to remote and the reading written on enable; a change sent; the select put back to remote if changed to local; back to local when the sensor goes unavailable, the toggle is turned off, the valve leaves the room and the room is deleted; a Hive valve in the same house still gets its centi-°C / -80 writes.
