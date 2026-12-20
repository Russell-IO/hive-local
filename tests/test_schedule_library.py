import importlib.util
import pathlib

import pytest

spec = importlib.util.spec_from_file_location(
    "schedule_library", pathlib.Path(__file__).parents[1] / "custom_components/hive_local/schedules/schedule_library.py")
lib = importlib.util.module_from_spec(spec); spec.loader.exec_module(lib)

DAY = [{"time": "06:30", "setpoint": 20.0}, {"time": "22:00", "setpoint": 1.0}]
WARM = [{"time": "06:30", "setpoint": 21.0}, {"time": "22:00", "setpoint": 1.0}]
WEEK = {d: DAY for d in lib.DAYS}


def test_first_read_is_a_version():
    out = lib.add_version([], WEEK, source=lib.READ, at=100.0)
    assert len(out) == 1
    assert out[0] == {"id": "100000", "at": 100.0, "source": "read", "schedule": WEEK, "complete": True}
    assert list(out[0]["schedule"]) == list(lib.DAYS)


def test_same_schedule_again_only_moves_the_time():
    out = lib.add_version([], WEEK, source=lib.READ, at=100.0)
    out = lib.add_version(out, dict(reversed(WEEK.items())), source=lib.READ, at=200.0)
    assert len(out) == 1
    assert out[0]["at"] == 200.0 and out[0]["id"] == "100000"


def test_write_of_changed_days_keeps_the_rest_of_the_week():
    out = lib.add_version([], WEEK, source=lib.READ, at=100.0)
    out = lib.add_version(out, {"monday": WARM}, source=lib.WRITE, at=200.0)
    assert len(out) == 2
    assert out[0]["source"] == "write"
    assert out[0]["schedule"]["monday"] == WARM
    assert out[0]["schedule"]["tuesday"] == DAY
    assert out[0]["complete"]
    assert out[1]["schedule"]["monday"] == DAY  # the older version is kept as it was


def test_partial_read_fills_in_from_the_last_version():
    out = lib.add_version([], WEEK, source=lib.READ, at=100.0)
    out = lib.add_version(out, {"monday": DAY, "tuesday": DAY}, source=lib.READ, at=200.0)
    assert len(out) == 1  # nothing new


def test_partial_with_nothing_before_is_incomplete():
    out = lib.add_version([], {"monday": DAY}, source=lib.READ, at=100.0)
    assert out[0]["complete"] is False


def test_empty_read_adds_nothing():
    assert lib.add_version([], {}, source=lib.READ, at=1.0) == []


def test_keeps_the_last_twenty():
    out = []
    for i in range(30):
        out = lib.add_version(out, {"monday": [{"time": "06:00", "setpoint": 10.0 + i / 2}]}, source=lib.WRITE, at=float(i))
    assert len(out) == lib.MAX_VERSIONS
    assert out[0]["at"] == 29.0 and out[-1]["at"] == 10.0


def test_save_profile_sorted_and_replaced_by_name():
    profiles, replaced = lib.save_profile([], " Winter ", WEEK, at=1.0)
    assert not replaced and profiles[0]["name"] == "Winter"
    profiles, _ = lib.save_profile(profiles, "summer", WEEK, at=2.0)
    assert [p["name"] for p in profiles] == ["summer", "Winter"]
    profiles, replaced = lib.save_profile(profiles, "WINTER", {"monday": WARM}, at=3.0)
    assert replaced
    assert [p["name"] for p in profiles] == ["summer", "WINTER"]
    assert profiles[1]["schedule"] == {"monday": WARM}


@pytest.mark.parametrize("name", ["", "   ", "x" * 41])
def test_bad_names(name):
    with pytest.raises(lib.LibraryError):
        lib.save_profile([], name, WEEK, at=1.0)


def test_profile_limit_but_replacing_is_fine():
    profiles = []
    for i in range(lib.MAX_PROFILES):
        profiles, _ = lib.save_profile(profiles, f"p{i}", WEEK, at=1.0)
    with pytest.raises(lib.LibraryError):
        lib.save_profile(profiles, "one more", WEEK, at=1.0)
    profiles, replaced = lib.save_profile(profiles, "p3", WEEK, at=2.0)
    assert replaced and len(profiles) == lib.MAX_PROFILES


def test_delete_profile():
    profiles, _ = lib.save_profile([], "Winter", WEEK, at=1.0)
    assert lib.delete_profile(profiles, " winter") == []
    assert lib.delete_profile(profiles, "Summer") == profiles


def test_load_drops_junk():
    good = {"versions": [{"id": "1", "at": 1, "source": "read", "schedule": WEEK, "complete": True}], "profiles": []}
    data = {"schedules": {"receiver/a/heat": good, "bad": "x", "room/r": {"versions": [{"schedule": {}}, 3], "profiles": [{"name": ""}]}}}
    assert lib.load(data) == {"receiver/a/heat": good}
    assert lib.load(None) == {}


def test_keys():
    assert lib.receiver_key("abc", "water") == "receiver/abc/water"
    assert lib.room_key("r1") == "room/r1"


def _schedule_module():
    spec = importlib.util.spec_from_file_location(
        "schedule", pathlib.Path(__file__).parents[1] / "custom_components/hive_local/schedules/schedule.py")
    mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
    return mod


@pytest.mark.parametrize("key,kind,warm", [
    ("receiver/a/heat", "heat", 20.0),
    ("receiver/a/water", "water", 22.0),
    ("room/lounge", "room", 19.0),
])
def test_recommended_preset(key, kind, warm):
    schedule = _schedule_module()
    assert lib.preset_kind(key) == kind
    [preset] = lib.presets(key)
    assert preset["name"] == "Recommended" and preset["description"]
    week = preset["schedule"]
    assert list(week) == list(lib.DAYS)
    # Valid as written: within the receiver/valve transition limit and setpoint range.
    assert schedule.validate(week, max_transitions=6, min_setpoint=1.0, max_setpoint=32.0) == week
    assert max(t["setpoint"] for day in week.values() for t in day) == warm
    if kind == "water":
        assert {t["setpoint"] for day in week.values() for t in day} == {schedule.WATER_ON, schedule.WATER_OFF}
        assert week["monday"] == week["sunday"]  # same every day
    else:
        assert week["monday"][1] == {"time": "06:30", "setpoint": warm}
        assert week["saturday"][1] == {"time": "08:00", "setpoint": warm}
        assert min(t["setpoint"] for day in week.values() for t in day) == 16.0


def test_preset_is_a_fresh_copy_and_a_profile_of_the_same_name_is_separate():
    preset = lib.presets("receiver/a/heat")[0]
    preset["schedule"]["monday"][0]["setpoint"] = 5.0
    assert lib.presets("receiver/a/heat")[0]["schedule"]["monday"][0]["setpoint"] == 16.0
    profiles, _ = lib.save_profile([], "Recommended", WEEK, at=1.0)
    assert lib.delete_profile(profiles, "Recommended") == []
    assert lib.presets("receiver/a/heat")[0]["name"] == "Recommended"
