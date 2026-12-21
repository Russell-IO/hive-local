import importlib.util
import pathlib

import pytest

spec = importlib.util.spec_from_file_location(
    "rooms", pathlib.Path(__file__).parents[1] / "custom_components/hive_local/rooms/rooms.py")
r = importlib.util.module_from_spec(spec); spec.loader.exec_module(r)

def valve(eid, temp=None, target=None, action="idle", battery=None, available=True):
    return {"entity_id": eid, "name": eid, "available": available, "current_temperature": temp,
            "target": target, "hvac_action": action, "battery": battery}

def test_sensor_wins_over_valves():
    s = r.summarise([valve("a", 23.0, 20)], "19.6")
    assert s["current_temperature"] == 19.6 and s["temperature_source"] == "sensor"

def test_valve_average_when_no_sensor():
    s = r.summarise([valve("a", 20.0, 20), valve("b", 21.3, 20)], None)
    assert s["current_temperature"] == 20.6 and s["temperature_source"] == "valves"
    assert r.summarise([valve("a")], "unavailable")["current_temperature"] is None

def test_targets_agree_or_spread():
    assert r.summarise([valve("a", target=20), valve("b", target=20)])["target"] == 20
    s = r.summarise([valve("a", target=18), valve("b", target=21)])
    assert s["target"] is None and s["target_range"] == [18, 21]

def test_heating_batteries_and_unavailable():
    s = r.summarise([valve("a", action="heating", battery=80), valve("b", battery=15),
                     valve("c", action="heating", available=False, battery=None)])
    assert s["heating"] and s["heating_valves"] == ["a"]  # an unavailable valve doesn't count
    assert s["lowest_battery"] == 15 and s["battery_low"]
    assert s["unavailable"] == ["c"]
    assert r.summarise([valve("a", battery=90)])["battery_low"] is False

def test_a_valve_heating_above_its_target_isnt_heating():
    # Turned down (or at frost protection) in a warm room: it still says heating while it closes.
    s = r.summarise([valve("a", temp=18.0, target=6.5, action="heating")])
    assert not s["heating"] and s["heating_valves"] == []
    # Below its target it is; the room sensor's reading is the room's temperature.
    assert r.summarise([valve("a", temp=18.0, target=21.0, action="heating")])["heating"]
    assert not r.summarise([valve("a", temp=17.0, target=19.0, action="heating")], "19.5")["heating"]
    # Without a reading or a target, take its word for it.
    assert r.summarise([valve("a", action="heating")])["heating"]


def test_clean_room():
    known = {"climate.a", "climate.b"}
    room = r.clean_room({"name": "  Front   room ", "valves": ["climate.a", "climate.a", "climate.b"], "sensor": ""},
                        known_valves=known, known_sensors=set(), receivers=["e1"])
    # One receiver: the room is heated by it without asking.
    assert room == {"name": "Front room", "valves": ["climate.a", "climate.b"], "sensors": [], "receiver": "e1",
                    "sensor_on_valves": True, "windows": [], "window_detection": True}
    assert r.clean_room({"name": "X", "valves": ["climate.a"], "sensor_on_valves": False}, known_valves=known,
                        known_sensors=set(), receivers=["e1"])["sensor_on_valves"] is False
    # Window sensors (#9): only binary sensors offered as windows, and the toggle.
    windowed = r.clean_room({"name": "X", "valves": ["climate.a"], "windows": ["binary_sensor.w", "binary_sensor.w"],
                             "window_detection": False}, known_valves=known, known_sensors=set(), receivers=["e1"],
                            known_windows={"binary_sensor.w"})
    assert (windowed["windows"], windowed["window_detection"]) == (["binary_sensor.w"], False)
    with pytest.raises(r.RoomError, match="Not a window sensor"):
        r.clean_room({"name": "X", "valves": ["climate.a"], "windows": ["binary_sensor.motion"]}, known_valves=known,
                     known_sensors=set(), receivers=["e1"], known_windows={"binary_sensor.w"})
    for bad in ({"name": "", "valves": ["climate.a"]}, {"name": "X", "valves": []},
                {"name": "X", "valves": ["climate.nope"]}, {"name": "X", "valves": ["climate.a"], "sensor": "sensor.nope"},
                {"name": "X", "valves": ["climate.a"], "sensors": ["sensor.ok", "sensor.nope"]}):
        with pytest.raises(r.RoomError):
            r.clean_room(bad, known_valves=known, known_sensors={"sensor.ok"}, receivers=["e1"])

def test_clean_room_sensors():
    """Several sensors (#23), de-duplicated; one `sensor` from an older panel still works."""
    kw = dict(known_valves={"climate.a"}, known_sensors={"sensor.a", "sensor.b"}, receivers=["e1"])
    room = r.clean_room({"name": "X", "valves": ["climate.a"], "sensors": ["sensor.b", "sensor.a", "sensor.b"]}, **kw)
    assert room["sensors"] == ["sensor.b", "sensor.a"] and "sensor" not in room
    assert r.clean_room({"name": "X", "valves": ["climate.a"], "sensor": "sensor.a"}, **kw)["sensors"] == ["sensor.a"]
    assert r.clean_room({"name": "X", "valves": ["climate.a"], "sensors": []}, **kw)["sensors"] == []
    # `sensors` wins over an old `sensor` when both come.
    assert r.clean_room({"name": "X", "valves": ["climate.a"], "sensors": [], "sensor": "sensor.a"}, **kw)["sensors"] == []


def test_room_sensors_and_average():
    assert r.room_sensors({"sensors": ["sensor.a", "sensor.b"]}) == ["sensor.a", "sensor.b"]
    # A room saved before #23.
    assert r.room_sensors({"sensor": "sensor.a"}) == ["sensor.a"]
    assert r.room_sensors({"sensor": None}) == [] and r.room_sensors({}) == []
    # Not a number, or nonsense (Danfoss's -80 "not used", an unset 0xFFFF /10), is left out.
    assert [r.sensor_value(v) for v in ("19.5", 21, "unavailable", None, "nan", -80, 6553.5)] == [
        19.5, 21.0, None, None, None, None, None]
    assert r.sensor_value(68.0) == 68.0  # °F
    assert r.average([]) is None
    assert r.average([19.53]) == 19.53  # one sensor as it reports
    assert r.average([19.0, 20.3]) == 19.6


def test_clean_room_receivers():
    base = {"name": "Landing", "valves": ["climate.a"]}
    kw = dict(known_valves={"climate.a"}, known_sensors=set())
    with pytest.raises(r.RoomError, match="Choose which receiver"):
        r.clean_room(base, receivers=["up", "down"], **kw)
    assert r.clean_room(base | {"receiver": "down"}, receivers=["up", "down"], **kw)["receiver"] == "down"
    with pytest.raises(r.RoomError, match="isn't set up"):
        r.clean_room(base | {"receiver": "gone"}, receivers=["up", "down"], **kw)

@pytest.mark.parametrize("model, model_id, expected", [
    ("TRV001", None, True),                          # ZHA (manufacturer reads "Danfoss")
    ("TRV003", None, True),
    ("Radiator valve (UK7004240)", None, True),      # Zigbee2MQTT
    ("Radiator valve", "UK7004240", True),
    ("eTRV0100", None, False),                       # a Danfoss-branded Ally
    ("TRVZB", None, False),                          # Sonoff
    ("SLR2b", None, False), (None, None, False),
])
def test_is_hive_valve(model, model_id, expected):
    assert (r.valve_kind(model, model_id) == r.HIVE) is expected

@pytest.mark.parametrize("model, model_id, expected", [
    ("TRV001", None, "hive"),
    ("Radiator valve (UK7004240)", None, "hive"),
    ("Zigbee thermostatic radiator valve", "TRVZB", "sonoff_trvzb"),  # Zigbee2MQTT's registry entry
    ("TRVZB", None, "sonoff_trvzb"),
    ("eTRV0100", None, None),
    ("SLR2b", None, None), (None, None, None),
])
def test_valve_kind(model, model_id, expected):
    assert r.valve_kind(model, model_id) == expected

def test_valve_capabilities():
    assert r.valve_capabilities("hive") == {"schedule", "room_sensor", "clock"}
    assert r.valve_capabilities("sonoff_trvzb") == {"schedule"}  # the room sensor (#133) on Zigbee2MQTT only
    assert r.valve_capabilities("sonoff_trvzb", "z2m") == {"schedule", "room_sensor"}
    assert r.valve_capabilities("sonoff_trvzb", "zha") == {"schedule"}  # its ZHA entities aren't handled yet
    assert r.valve_capabilities(None) == set()

def test_room_capabilities_are_what_every_valve_can_do():
    hive, trvzb, trvzb_zha = (r.valve_capabilities("hive"), r.valve_capabilities("sonoff_trvzb", "z2m"),
                              r.valve_capabilities("sonoff_trvzb", "zha"))
    assert r.room_capabilities([hive, hive]) == {"schedule", "room_sensor", "clock"}
    assert r.room_capabilities([hive, trvzb]) == {"schedule", "room_sensor"}
    assert r.room_capabilities([hive, trvzb_zha]) == {"schedule"}
    # A valve HA no longer knows (renamed or removed) takes nothing away: only a known
    # valve that can't do something does, as before there were other kinds.
    assert r.room_capabilities([hive, None]) == {"schedule", "room_sensor", "clock"}
    assert r.room_capabilities([trvzb, None]) == {"schedule", "room_sensor"}
    assert r.room_capabilities([None]) == {"schedule", "room_sensor", "clock"}
    assert r.room_capabilities([]) == {"schedule", "room_sensor", "clock"}

def test_new_room_id_is_unique():
    ids = set()
    for _ in range(50):
        ids.add(r.new_room_id(ids))
    assert len(ids) == 50


def test_suggest_rooms():
    valves = [
        {"entity_id": "climate.bay", "area": "Lounge"},
        {"entity_id": "climate.door", "area": "Lounge"},
        {"entity_id": "climate.bed", "area": "bedroom"},
        {"entity_id": "climate.kit", "area": "Kitchen"},
        {"entity_id": "climate.loose", "area": None},
    ]
    sensors = [{"entity_id": "sensor.hall", "area": "Hall"}, {"entity_id": "sensor.lounge", "area": "Lounge"},
               {"entity_id": "sensor.bookshelf", "area": "Lounge"}]
    out = r.suggest_rooms(valves, sensors, taken={"climate.kit"})
    # Sorted by area, ignoring case; taken valves and valves with no area are left out.
    assert out == [
        {"name": "bedroom", "valves": ["climate.bed"], "sensors": []},
        # An area with several sensors gets all of them, averaged (#23).
        {"name": "Lounge", "valves": ["climate.bay", "climate.door"], "sensors": ["sensor.lounge", "sensor.bookshelf"]},
    ]
    assert r.suggest_rooms(valves, sensors, taken={v["entity_id"] for v in valves}) == []
