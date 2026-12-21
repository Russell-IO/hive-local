import importlib
import pathlib
import sys
import types

pkg = types.ModuleType("hl"); pkg.__path__ = [str(pathlib.Path(__file__).parents[1] / "custom_components/hive_local")]
sys.modules.setdefault("hl", pkg)
ins = importlib.import_module("hl.rooms.insights")
S = importlib.import_module("hl.stats.stats").Sample
M, DAY = 60, 86_400


def day(t0, *, reach=19.0, target=19.0, minutes=180):
    """From 07:00 the valves heat for `minutes`, the room rising from 16° to `reach`."""
    start = t0 + 7 * 3600
    out = [S(t0, "auto", heating=False, current=16.0, target=15.0)]
    steps = minutes // 15
    for k in range(steps + 1):
        out.append(S(start + k * 15 * M, "auto", heating=True, current=round(16 + (reach - 16) * k / steps, 2), target=target))
    out.append(S(start + (minutes + 15) * M, "auto", heating=False, current=reach, target=target))
    return out


STARTS = [0, DAY, 2 * DAY]
END = 3 * DAY


def test_short_on_two_of_three_days():
    samples = day(0, reach=17.6) + day(DAY, reach=19.0) + day(2 * DAY, reach=17.8)
    short = ins.short_of_target(samples, STARTS, END)
    assert short == ins.Short(target=19.0, shortfall=1.4, days=2, of=3)


def test_not_short_on_one_day_or_when_warm():
    assert ins.short_of_target(day(0, reach=17.0) + day(DAY) + day(2 * DAY), STARTS, END) is None
    assert ins.short_of_target(day(0) + day(DAY) + day(2 * DAY), STARTS, END) is None
    # A gap of a degree or less is normal.
    assert ins.short_of_target(day(0, reach=18.1) + day(DAY, reach=18.1) + day(2 * DAY), STARTS, END) is None


def test_short_runs_dont_count():
    # Under two hours of heating: still warming up, not a fault.
    samples = day(0, reach=17.0, minutes=90) + day(DAY, reach=17.0, minutes=90) + day(2 * DAY, reach=17.0, minutes=90)
    assert ins.short_of_target(samples, STARTS, END) is None


def test_boiler_off_doesnt_count():
    # Valves open but not heating (the samples were masked by with_boiler): nothing to judge.
    samples = [S(s.t, s.mode, heating=False, current=s.current, target=s.target) for s in day(0, reach=16.5) + day(DAY, reach=16.5)]
    assert ins.short_of_target(samples, STARTS, END) is None


def test_compare():
    rates = {"Nursery": 1.2, "Lounge": 0.5, "Bedroom": 0.8}
    c = ins.compare(rates, "Nursery")
    assert c == ins.Comparison("Lounge", 0.5, 2.4, "fastest") and ins.cools_fast(c)
    c = ins.compare(rates, "Lounge")
    assert c.room == "Bedroom" and c.rank == "slowest" and not ins.cools_fast(c)
    two = ins.compare({"A": 0.6, "B": 0.5}, "A")
    assert two.rank is None and two.ratio == 1.2
    assert ins.compare({"A": 0.6}, "A") is None
    assert ins.compare(rates, "Kitchen") is None
