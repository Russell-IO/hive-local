import importlib
import pathlib
import sys
import types

pkg = types.ModuleType("hl"); pkg.__path__ = [str(pathlib.Path(__file__).parents[1] / "custom_components/hive_local")]
sys.modules.setdefault("hl", pkg)
w = importlib.import_module("hl.rooms.window")

T0 = 1_800_000_000.0


def _decide(hold=None, **kw):
    args = dict(enabled=True, off=False, sensors=None, open_for=0, use_drop=True, dropped_now=False, current=20.0, now=T0)
    return w.decide(hold, **(args | kw))


def test_entity_roles_on_zha_and_z2m():
    zha = "00:11:22:33:44:55:66:77-1-513"
    assert w.entity_role("sensor", f"{zha}-open_window_detection", "open_window_detected", "sensor.bay_open_window") == w.STATE
    assert w.entity_role("switch", f"{zha}-window_open_feature", "use_internal_window_detection", "switch.bay_x") == w.FEATURE
    assert w.entity_role("sensor", "0x0011_window_open_internal_zigbee2mqtt", None, "sensor.bay_window_open_internal") == w.STATE
    assert w.entity_role("switch", "0x0011_window_open_feature_zigbee2mqtt", None, "switch.bay_window_open_feature") == w.FEATURE
    # Telling the valve a window's open isn't its detection.
    assert w.entity_role("switch", f"{zha}-external_open_window_detected", "external_window_sensor", "switch.bay_ext") is None
    assert w.entity_role("sensor", f"{zha}-battery", None, "sensor.bay_battery") is None


def test_valve_states_from_both():
    for state in ("Open", "open", "External", "external_open"):
        assert w.valve_open(state) is True
    for state in ("Closed", "quarantine", "Maybe", "hold"):
        assert w.valve_open(state) is False
    assert w.valve_open("unavailable") is None and w.valve_open(None) is None
    assert w.valve_detects("Closed", "on") and w.valve_detects("closed", None)
    assert not w.valve_detects("closed", "off") and not w.valve_detects(None, "on")
    assert not w.valve_detects("unavailable", "on")


def test_sensors_open():
    assert w.sensors_open([]) is None
    assert w.sensors_open(["unavailable", None]) is None
    assert w.sensors_open(["off", "unavailable"]) is False
    assert w.sensors_open(["off", "on"]) is True


def test_drop_within_five_minutes():
    readings = w.remember([], T0, 21.0)
    readings = w.remember(readings, T0 + 120, 20.4)
    assert not w.dropped(readings, T0 + 240, 19.6)  # 1.4
    assert w.dropped(readings, T0 + 240, 19.5)  # 1.5
    # The warm reading is too old by now.
    assert not w.dropped(readings, T0 + 400, 19.5)
    assert not w.dropped(readings, T0 + 240, None)
    # Old readings are forgotten.
    assert w.remember(readings, T0 + 1000, 19.0) == [(T0 + 1000, 19.0)]


def test_sensor_open_long_enough_starts():
    assert _decide(sensors=True, open_for=30) is None
    assert _decide(sensors=True, open_for=60) == w.START_SENSOR
    # Toggle off, or the room's off: nothing.
    assert _decide(sensors=True, open_for=600, enabled=False) is None
    assert _decide(sensors=True, open_for=600, off=True) is None
    # Window sensors decide: no drop detection beside them.
    assert _decide(sensors=False, dropped_now=True) is None


def test_sensor_hold_ends_when_closed_or_gone():
    hold = w.Hold("a1", w.SENSOR, T0)
    assert _decide(hold, sensors=True) is None
    assert _decide(hold, sensors=False) == w.END
    assert _decide(hold, sensors=None) == w.END
    assert _decide(hold, sensors=True, enabled=False) == w.END
    assert _decide(hold, sensors=True, off=True) == w.END


def test_drop_starts_and_ends():
    assert _decide(dropped_now=True) == w.START_DROP
    assert _decide(dropped_now=True, use_drop=False) is None
    hold = w.Hold("a1", w.DROP_SOURCE, T0, until=T0 + w.DROP_HOLD, low=18.0)
    assert _decide(hold, current=18.3, now=T0 + 600) is None
    assert _decide(hold, current=18.5, now=T0 + 600) == w.END  # warming again: closed
    assert _decide(hold, current=18.0, now=T0 + w.DROP_HOLD) == w.END  # time's up
    assert _decide(hold, current=18.0, now=T0 + 600, sensors=False) == w.END  # sensors added


def test_hold_round_trips_through_the_store():
    hold = w.Hold("a1", w.DROP_SOURCE, T0, until=T0 + 1800, low=18.2, targets={"climate.bay": 21.0, "climate.door": None})
    assert w.Hold.from_store(hold.as_store()) == hold
    assert w.Hold.from_store({"room_id": "a1"}) is None


def test_wants_heat():
    assert w.wants_heat(21.0, None, 12.0)
    assert not w.wants_heat(12.0, None, 12.0)
    assert w.wants_heat(None, [12.0, 19.0], 12.0)
    assert not w.wants_heat(None, None, 12.0)
