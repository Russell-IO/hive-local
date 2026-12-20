import importlib
import pathlib
import sys
import types

import pytest

pkg = types.ModuleType("hl"); pkg.__path__ = [str(pathlib.Path(__file__).parents[1] / "custom_components/hive_local")]
sys.modules.setdefault("hl", pkg)
z = importlib.import_module("hl.valves.trvzb")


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


def test_payloads_send_the_next_day_again_when_its_midnight_depends_on_a_changed_day():
    week = {"sunday": [slot("07:00", 21.0), slot("22:00", 18.0)], "monday": [slot("06:30", 20.0), slot("22:00", 12.0)],
            "tuesday": [slot("00:00", 15.0), slot("07:00", 20.0)]}
    # Sunday's evening changed: Monday's midnight carries on from it, so Monday goes again.
    assert z.payloads({"sunday": week["sunday"]}, week) == [
        {"weekly_schedule_monday": "00:00/18 06:30/20 22:00/12"},
        {"weekly_schedule_sunday": "00:00/18 07:00/21 22:00/18"},
    ]
    # Tuesday starts at midnight itself, so a change to Monday leaves it alone.
    assert z.payloads({"monday": week["monday"]}, week) == [{"weekly_schedule_monday": "00:00/18 06:30/20 22:00/12"}]


def test_read_week_from_zigbee2mqtts_text():
    texts = {
        "sunday": "00:00/16 07:00/19 10:00/19 10:00/19 10:00/19 23:00/16",
        "monday": "00:00/16 07:00/19 10:00/16 10:00/16 17:00/19 23:00/16",
        "tuesday": "00:00/18 07:00/19 23:00/16",
        "wednesday": None,  # not known to Zigbee2MQTT
    }
    week = z.read_week(texts)
    # Repeats dropped; a midnight change that only carries on from the evening before is the one
    # Hive Local adds when it writes, so it's left out (Sunday ends at 16°, so Monday's goes).
    assert week["monday"] == [slot("07:00", 19.0), slot("10:00", 16.0), slot("17:00", 19.0), slot("23:00", 16.0)]
    # A real change at midnight (18° after Monday's 16°) stays.
    assert week["tuesday"][0] == slot("00:00", 18.0)
    assert "wednesday" not in week
    # Round trip: what's read writes back as the same text.
    assert z.payloads({"monday": week["monday"]}, week) == [{"weekly_schedule_monday": "00:00/16 07:00/19 10:00/16 17:00/19 23:00/16"}]


def test_read_week_keeps_every_change_within_what_rooms_set():
    # The TRVZB takes 4-35 °C; a room's valves 5-32: every change is kept, held to that range.
    week = z.read_week({"monday": "00:00/16 06:30/35 22:00/4"})
    assert week["monday"] == [slot("00:00", 16.0), slot("06:30", 32.0), slot("22:00", 5.0)]


def test_read_week_takes_a_missing_evening_before_from_what_was_known():
    known = {"sunday": [slot("07:00", 21.0), slot("22:00", 14.0)]}
    # Sunday's text is gone for now: Monday's midnight still carries on from the 14° known.
    week = z.read_week({"monday": "00:00/14 06:30/20"}, known)
    assert week["monday"] == [slot("06:30", 20.0)]


def test_read_week_keeps_a_midnight_change_the_week_has_on_purpose():
    known = {"sunday": [slot("07:00", 21.0), slot("22:00", 16.0)], "monday": [slot("00:00", 16.0), slot("07:00", 20.0)]}
    texts = {"sunday": "00:00/16 07:00/21 22:00/16", "monday": "00:00/16 07:00/20"}
    # Monday's 00:00 is in the room's schedule, so it isn't one Hive Local added: it stays, and a
    # later change to Sunday evening doesn't carry over into Monday's night.
    week = z.read_week(texts, known)
    assert week["monday"] == [slot("00:00", 16.0), slot("07:00", 20.0)]
    sunday = [slot("07:00", 21.0), slot("22:00", 21.0)]
    # Only Sunday is sent (no Saturday known, so its own midnight is its last, 21); not Monday.
    assert z.payloads({"sunday": sunday}, week | {"sunday": sunday}) == [{"weekly_schedule_sunday": "00:00/21 07:00/21 22:00/21"}]


def test_read_week_drops_the_midnight_change_added_without_an_evening_before():
    # Monday written with no Sunday known: its midnight change was its own last, 12°.
    known = {"monday": [slot("06:00", 21.0), slot("22:00", 12.0)]}
    week = z.read_week({"monday": "00:00/12 06:00/21 22:00/12"}, known)
    assert week["monday"] == known["monday"]
    # So when Sunday is written, Monday's night carries on from Sunday's evening.
    sunday = [slot("07:00", 20.0), slot("22:00", 17.0)]
    assert z.payloads({"sunday": sunday}, week | {"sunday": sunday})[0] == {"weekly_schedule_monday": "00:00/17 06:00/21 22:00/12"}


def test_zcl_reply_keeps_every_change_within_what_rooms_set():
    # ZHA's get_weekly_schedule_response for Monday (bit 0x02), heat: 35° is kept, held to 32°.
    assert z.zcl_reply(0x02, 0x01, [0, 1700, 420, 3500, 1320, 1800]) == {
        "monday": [slot("00:00", 17.0), slot("07:00", 32.0), slot("22:00", 18.0)]}


def test_unwritten_skips_an_empty_day():
    assert z.unwritten({"monday": [], "tuesday": [slot("07:00", 20.0)]}) == {"tuesday": [slot("07:00", 20.0)]}
