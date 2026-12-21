import importlib
import pathlib
import sys
import types
from datetime import UTC, datetime, timedelta

import pytest

pkg = types.ModuleType("hl"); pkg.__path__ = [str(pathlib.Path(__file__).parents[1] / "custom_components/hive_local")]
sys.modules.setdefault("hl", pkg)
vs = importlib.import_module("hl.valves.valve_sensor")

T0 = datetime(2026, 11, 25, 12, 0, tzinfo=UTC)
MIN = timedelta(minutes=1)


def sent(value, ago):
    return vs.Sent(value, T0 - ago)


@pytest.mark.parametrize("domain, unique_id, key, entity_id, role", [
    # ZHA (zha 2.x Danfoss Ally entities)
    ("number", "00:15:bc:00:1a:01:02:03-1-external_measured_room_sensor", "external_temperature_sensor",
     "number.lounge_valve_external_temperature_sensor", vs.EXTERNAL),
    ("switch", "00:15:bc:00:1a:01:02:03-1-radiator_covered", "prioritize_external_temperature_sensor",
     "switch.lounge_valve_prioritize_external_temperature_sensor", vs.COVERED),
    # Zigbee2MQTT discovery
    ("number", "0x0015bc001a010203_external_measured_room_sensor_zigbee2mqtt", None,
     "number.lounge_valve_external_measured_room_sensor", vs.EXTERNAL),
    ("switch", "0x0015bc001a010203_radiator_covered_zigbee2mqtt", None, "switch.lounge_valve_radiator_covered", vs.COVERED),
    # Renamed in HA, unique id still tells
    ("number", "0x01_external_measured_room_sensor_zigbee2mqtt", None, "number.my_box", vs.EXTERNAL),
    # Sonoff TRVZB on Zigbee2MQTT (#133): the remote temperature and the sensor it uses
    ("number", "0x0ceff6fffe123456_external_temperature_input_zigbee2mqtt", None,
     "number.office_valve_external_temperature", vs.EXTERNAL),
    ("select", "0x0ceff6fffe123456_temperature_sensor_select_zigbee2mqtt", None,
     "select.office_valve_temperature_sensor", vs.SELECT),
    # Not ours
    ("select", "0x0ceff6fffe123456_temperature_accuracy_zigbee2mqtt", None, "select.v_temperature_accuracy", None),
    ("number", "x-1-load_room_mean", "load_room_mean", "number.v_load_room_mean", None),
    ("sensor", "x-1-external_measured_room_sensor", None, "sensor.v_external_measured_room_sensor", None),
    ("switch", "x-1-window_open", None, "switch.v_window_open", None),
])
def test_entity_role(domain, unique_id, key, entity_id, role):
    assert vs.entity_role(domain, unique_id, key, entity_id) == role


def test_native_units():
    # ZHA: °C, -80..35
    assert vs.native(19.44, -80, 35) == 19.4
    assert vs.native(vs.NOT_USED, -80, 35) == -80
    # Z2M: centi-°C, -8000..3500
    assert vs.native(19.4, -8000, 3500) == 1940 and isinstance(vs.native(19.4, -8000, 3500), int)
    assert vs.native(vs.NOT_USED, -8000, 3500) == -8000
    assert vs.native(40, -8000, 3500) == 3500  # clamped
    assert vs.native(21.0) == 21.0  # no range: °C
    assert vs.celsius("1940", -8000, 3500) == 19.4 and vs.celsius("19.4", -80, 35) == 19.4
    assert vs.celsius("unknown", -80, 35) is None


def test_first_send_and_clear():
    assert vs.decide(None, 19.43, False, T0) == 19.4
    assert vs.decide(None, 19.43, None, T0) == 19.4
    # Sensor gone: clear once, then nothing.
    assert vs.decide(sent(19.4, MIN), None, False, T0) == vs.NOT_USED
    assert vs.decide(None, None, False, T0) is None
    assert vs.decide(sent(vs.NOT_USED, MIN), None, False, T0) is None
    # Back again: sent straight away, whatever the interval.
    assert vs.decide(sent(vs.NOT_USED, MIN), 19.0, False, T0) == 19.0


def test_auto_offset_rates():
    # At most every 30 min, even when the room moves a lot.
    assert vs.decide(sent(19.0, 29 * MIN), 21.0, False, T0) is None
    assert vs.decide(sent(19.0, 30 * MIN), 21.0, False, T0) == 21.0
    # A small change waits for the refresh, which comes before 3 h.
    assert vs.decide(sent(19.0, 60 * MIN), 19.1, False, T0) is None
    assert vs.decide(sent(19.0, 174 * MIN), 19.0, False, T0) is None
    assert vs.decide(sent(19.0, 175 * MIN), 19.0, False, T0) == 19.0
    assert vs.decide(sent(19.0, 40 * MIN), 19.2, False, T0) == 19.2


def test_covered_rates():
    assert vs.decide(sent(19.0, 4 * MIN), 20.0, True, T0) is None
    assert vs.decide(sent(19.0, 5 * MIN), 20.0, True, T0) == 20.0
    assert vs.decide(sent(19.0, 10 * MIN), 19.1, True, T0) is None
    assert vs.decide(sent(19.0, 25 * MIN), 19.0, True, T0) == 19.0


def test_unknown_mode_keeps_to_the_shorter_limit():
    assert vs.decide(sent(19.0, 24 * MIN), 22.0, None, T0) is None
    assert vs.decide(sent(19.0, 25 * MIN), 19.0, None, T0) == 19.0


def test_valve_and_room_status():
    kw = dict(covered=False, now=T0)
    assert vs.valve_status(wanted=False, supported=True, last=None, **kw) == vs.OFF
    assert vs.valve_status(wanted=True, supported=False, last=None, **kw) == vs.UNSUPPORTED
    assert vs.valve_status(wanted=True, supported=True, last=None, **kw) == vs.WAITING
    assert vs.valve_status(wanted=True, supported=True, last=sent(19.0, 60 * MIN), **kw) == vs.USING
    # Not refreshed for over 3 h: the valve will have dropped it.
    assert vs.valve_status(wanted=True, supported=True, last=sent(19.0, 181 * MIN), **kw) == vs.WAITING
    assert vs.room_status([]) is None
    assert vs.room_status([vs.USING, vs.USING]) == vs.USING
    assert vs.room_status([vs.USING, vs.UNSUPPORTED]) == "partly"
    assert vs.room_status([vs.UNSUPPORTED]) == vs.UNSUPPORTED
    assert vs.room_status([vs.WAITING, vs.UNSUPPORTED]) == vs.WAITING
    assert vs.room_status([vs.OFF, vs.OFF]) == vs.OFF


def test_trvzb_units():
    # The TRVZB's external_temperature_input: °C, 0..99.9.
    assert vs.native(19.43, 0, 99.9) == 19.4
    assert vs.native(-3.0, 0, 99.9) == 0
    assert vs.native(120, 0, 99.9) == 99.9
    assert vs.celsius("19.4", 0, 99.9) == 19.4


def test_trvzb_rates():
    """A TRVZB (#133) falls back after about 2 h without a value: refreshed every 25 min,
    sooner on a change, but not more often than every 5 min."""
    assert vs.decide(None, 19.43, vs.REMOTE, T0) == 19.4
    assert vs.decide(sent(19.0, 4 * MIN), 20.0, vs.REMOTE, T0) is None
    assert vs.decide(sent(19.0, 5 * MIN), 20.0, vs.REMOTE, T0) == 20.0
    assert vs.decide(sent(19.0, 10 * MIN), 19.1, vs.REMOTE, T0) is None
    assert vs.decide(sent(19.0, 24 * MIN), 19.0, vs.REMOTE, T0) is None
    assert vs.decide(sent(19.0, 25 * MIN), 19.0, vs.REMOTE, T0) == 19.0
    # Sensor gone: let go once (the controller sets it back to its own sensor).
    assert vs.decide(sent(19.4, MIN), None, vs.REMOTE, T0) == vs.NOT_USED


def test_trvzb_status():
    kw = dict(wanted=True, supported=True, covered=vs.REMOTE, now=T0, last=sent(19.0, 10 * MIN))
    assert vs.valve_status(option=vs.REMOTE_OPTION, **kw) == vs.USING
    # Sent, but not switched to it yet (or Zigbee2MQTT hasn't read the select): not using it.
    assert vs.valve_status(option=vs.LOCAL_OPTION, **kw) == vs.WAITING
    assert vs.valve_status(option="unknown", **kw) == vs.WAITING
    # It says the remote sensor's offline: on its own reading again, a problem.
    assert vs.valve_status(option=vs.OFFLINE_OPTION, **kw) == vs.OFFLINE
    # Never given it by Hive Local (after a restart, or someone else's setting): not ours to warn about.
    assert vs.valve_status(option=vs.OFFLINE_OPTION, **(kw | {"last": None})) == vs.WAITING
    assert vs.room_status([vs.USING, vs.OFFLINE]) == vs.OFFLINE
    # Not refreshed past 30 min: something's wrong.
    assert vs.valve_status(option=vs.REMOTE_OPTION, **(kw | {"last": sent(19.0, 31 * MIN)})) == vs.WAITING
