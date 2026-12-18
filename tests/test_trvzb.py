import importlib, pathlib, sys, types

import pytest

pkg = types.ModuleType("hl"); pkg.__path__ = [str(pathlib.Path(__file__).parents[1] / "custom_components/hive_local")]
sys.modules.setdefault("hl", pkg)
z = importlib.import_module("hl.trvzb")


def slot(time, setpoint):
    return {"time": time, "setpoint": setpoint}


def test_day_text_starts_at_midnight_with_last_nights_temperature():
    day = [slot("06:30", 21.0), slot("22:00", 12.0)]
    # Zigbee2MQTT refuses a day that doesn't start at 00:00: it carries on from the evening before.
    assert z.day_text(day, overnight=16.0) == "00:00/16 06:30/21 22:00/12"
    # No evening before known: the day's own last temperature (the same every night).
    assert z.day_text(day, overnight=None) == "00:00/12 06:30/21 22:00/12"
    assert z.day_text([slot("00:00", 18.0), slot("07:00", 20.0)], overnight=12.0) == "00:00/18 07:00/20"


def test_day_text_takes_half_degrees_within_the_valves_range():
    # Only whole and .5 values ("21", not "21.0"), 4-35 °C.
    assert z.day_text([slot("00:00", 20.3), slot("08:00", 20.75)], overnight=None) == "00:00/20.5 08:00/21"
    assert z.day_text([slot("00:00", 1.0), slot("08:00", 40.0)], overnight=None) == "00:00/4 08:00/35"


def test_day_text_refuses_more_than_six_changes_with_midnight():
    day = [slot(f"0{h}:00", 20.0) for h in range(1, 7)]
    with pytest.raises(ValueError, match="6 changes"):
        z.day_text(day, overnight=None)


def test_payloads_one_per_day_from_the_week_written():
    week = {"sunday": [slot("00:00", 15.0), slot("23:00", 14.0)], "monday": [slot("07:00", 21.0), slot("22:00", 12.0)]}
    # Monday carries on from Sunday's 14°; only the days given are sent.
    assert z.payloads({"monday": week["monday"]}, week) == [{"weekly_schedule_monday": "00:00/14 07:00/21 22:00/12"}]
    assert z.payloads(week, week) == [
        {"weekly_schedule_monday": "00:00/14 07:00/21 22:00/12"},
        {"weekly_schedule_sunday": "00:00/15 23:00/14"},
    ]
