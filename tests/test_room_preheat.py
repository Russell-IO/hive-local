import importlib
import pathlib
import sys
import types

pkg = types.ModuleType("hl"); pkg.__path__ = [str(pathlib.Path(__file__).parents[1] / "custom_components/hive_local")]
sys.modules.setdefault("hl", pkg)
rp = importlib.import_module("hl.rooms.room_preheat")

DAY = [{"time": "06:30", "setpoint": 20.0}, {"time": "09:00", "setpoint": 12.0}, {"time": "22:00", "setpoint": 5.0}]
WEEK = {d: DAY for d in ("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday")}


def test_scheduled_now():
    assert rp.scheduled_now(WEEK, weekday=0, minute=7 * 60, frost=12) == 20.0
    assert rp.scheduled_now(WEEK, weekday=0, minute=10 * 60, frost=12) == 12.0
    # Before the first change: yesterday's last, an old 5 °C "off", which is frost protection now.
    assert rp.scheduled_now(WEEK, weekday=0, minute=5 * 60, frost=14) == 14
    assert rp.scheduled_now({}, weekday=0, minute=0, frost=12) is None


def test_judge_takes_valves_at_the_setpoint():
    taken, changed = rp.judge(20.0, {"a": 20.0, "b": 16.0, "c": None}, set())
    assert taken == {"a"} and not changed


def test_judge_sees_a_valve_turned_after_taking_it():
    taken, changed = rp.judge(20.0, {"a": 18.0, "b": 20.0}, {"a"})
    assert changed and "b" in taken


def test_judge_ignores_asleep_and_unavailable_valves():
    # b never took it (asleep), c went unavailable: neither counts as turned.
    taken, changed = rp.judge(20.0, {"a": 20.1, "b": 16.0, "c": "unavailable"}, {"a", "c"})
    assert not changed and taken == {"a", "c"}


S = importlib.import_module("hl.stats.stats").Sample
learn_rate = importlib.import_module("hl.heating.preheat").learn_rate
M = 60


def run(t0, rate, minutes=60, start=16.0, target=20.0):
    """The room's valves open for `minutes`, the room rising at `rate` °C/h, then idle."""
    out = [S(t0 - 10 * M, "schedule", heating=False, current=start, target=target)]
    for k in range(0, minutes, 10):
        out.append(S(t0 + k * M, "schedule", heating=True, current=round(start + rate * k / 60, 2), target=target))
    out.append(S(t0 + minutes * M, "schedule", heating=False, current=start + rate * minutes / 60, target=target))
    return out


def boiler(t0, minutes=60):
    return [S(t0, "schedule", heating=True), S(t0 + minutes * M, "schedule", heating=False)]


def test_with_boiler_drops_warmups_with_the_boiler_off():
    # Three real warm-ups at 2°/h with the boiler firing, and four slow ones (0.5°/h: the valve
    # was open but the boiler off), which alone would drag the median down to 0.5.
    fired = [0, 10_000, 20_000]
    cold = [30_000, 40_000, 50_000, 60_000]
    room = [s for t in fired for s in run(t, 2.0)] + [s for t in cold for s in run(t, 0.5)]
    fires = [s for t in fired for s in boiler(t)]
    assert learn_rate(room).per_hour == 0.5
    rate = learn_rate(rp.with_boiler(room, fires))
    assert rate.warmups == 3 and abs(rate.per_hour - 2.0) < 0.05


def test_with_boiler_keeps_the_rooms_readings():
    room = [S(0, "schedule", heating=True, current=16.0, target=20.0), S(600, "schedule", heating=True, current=16.5, target=20.0)]
    out = rp.with_boiler(room, [S(-100, "schedule", heating=False), S(300, "schedule", heating=True)])
    assert [(s.t, s.heating, s.current) for s in out] == [(0, False, 16.0), (300, True, 16.0), (600, True, 16.5)]
    assert rp.with_boiler([], [S(0, "schedule", heating=True)]) == []
