import importlib
import pathlib
import sys
import types

# preheat.py imports its siblings, so load it as part of a bare package (skipping __init__.py).
pkg = types.ModuleType("hl"); pkg.__path__ = [str(pathlib.Path(__file__).parents[1] / "custom_components/hive_local")]
sys.modules.setdefault("hl", pkg)
p = importlib.import_module("hl.heating.preheat")
S = importlib.import_module("hl.stats.stats").Sample
M = 60

DAY = [{"time": "06:30", "setpoint": 20.0}, {"time": "09:00", "setpoint": 16.0},
       {"time": "17:00", "setpoint": 21.0}, {"time": "22:30", "setpoint": 1.0}]
WEEK = {d: DAY for d in p.DAYS}


def warmup(t0, start=17.0, rate=2.0, minutes=60, target=20.0):
    """A boiler run from `start` rising at `rate` °C/h, then idle."""
    out = [S(t0 - 10 * M, "schedule", heating=False, current=start, target=target)]
    for k in range(0, minutes, 10):
        out.append(S(t0 + k * M, "schedule", heating=True, current=round(start + rate * k / 60, 2), target=target))
    out.append(S(t0 + minutes * M, "schedule", heating=False, current=start + rate * minutes / 60, target=target))
    return out


def test_learns_the_median_warmup_rate():
    samples = warmup(0, rate=1.5) + warmup(10_000, rate=2.0) + warmup(20_000, rate=3.0)
    rate = p.learn_rate(samples)
    assert rate.warmups == 3
    assert abs(rate.per_hour - 2.0) < 0.05


def test_needs_enough_warmups():
    rate = p.learn_rate(warmup(0) + warmup(10_000))
    assert rate == p.Rate(None, 2)


def test_ignores_short_runs_and_keeping_warm():
    samples = (
        warmup(0, minutes=10)  # too short
        + warmup(10_000, start=19.6, target=20.0)  # already near the target
        + warmup(20_000) + warmup(30_000) + warmup(40_000)
    )
    assert p.learn_rate(samples).warmups == 3


def test_plans_the_next_rise():
    # Monday 05:00, 17 °C, warming 2 °C/h: 3 °C to 20 °C is 90 min + margin.
    plan = p.plan(WEEK, weekday=0, minute=5 * 60, current=17.0, rate=2.0, max_lead=120)
    assert plan == p.Plan(minutes_until=90, setpoint=20.0, start_in=90 - 100, lead=100)


def test_waits_until_it_needs_to_start():
    plan = p.plan(WEEK, weekday=0, minute=16 * 60, current=19.0, rate=2.0, max_lead=120)
    assert plan.minutes_until == 60 and plan.lead == 70 and plan.start_in == -10
    plan = p.plan(WEEK, weekday=0, minute=15 * 60 + 30, current=20.0, rate=2.0, max_lead=120)
    assert plan.start_in == 90 - 40


def test_no_plan_for_drops_off_or_far_away():
    # 07:00 → next is 09:00 16 °C (a drop)
    assert p.plan(WEEK, weekday=0, minute=7 * 60, current=17.0, rate=2.0, max_lead=120) is None
    # 23:00 → next is 06:30 tomorrow, too far off
    assert p.plan(WEEK, weekday=0, minute=23 * 60, current=15.0, rate=2.0, max_lead=120) is None
    # Already warm
    assert p.plan(WEEK, weekday=0, minute=16 * 60, current=20.8, rate=2.0, max_lead=120) is None
    # Not learned yet
    assert p.plan(WEEK, weekday=0, minute=16 * 60, current=17.0, rate=None, max_lead=120) is None


def test_lead_is_capped_and_wraps_to_tomorrow():
    # Sunday 05:00 (after Saturday's 22:30 off), very cold: capped at max_lead.
    plan = p.plan(WEEK, weekday=6, minute=5 * 60, current=10.0, rate=1.0, max_lead=120)
    assert plan.lead == 120 and plan.start_in == -30
    # Sunday 23:00 → Monday 06:30 is 450 min away
    plan = p.plan(WEEK, weekday=6, minute=23 * 60, current=10.0, rate=1.0, max_lead=480)
    assert plan.minutes_until == 450


def test_missing_days_mean_no_plan():
    assert p.plan({"monday": DAY}, weekday=0, minute=5 * 60, current=17.0, rate=2.0, max_lead=120) is None
    assert p.plan({"tuesday": DAY}, weekday=0, minute=5 * 60, current=17.0, rate=2.0, max_lead=120) is None


def test_still_wanted_while_the_change_is_there():
    assert p.still_wanted(WEEK, weekday=0, minute=17 * 60) == 21.0
    assert p.still_wanted(WEEK, weekday=0, minute=17 * 60 + 15) is None  # moved or removed
    assert p.still_wanted(WEEK, weekday=0, minute=22 * 60 + 30) is None  # off
    assert p.still_wanted({}, weekday=0, minute=17 * 60) is None


# -- weather-aware pre-heat (#121) ---------------------------------------------------

R = importlib.import_module("hl.stats.stats").Reading


def warmups_with_outdoor(pairs):
    """A warm-up per (rate, outside), a day apart, with the outside temperature recorded."""
    samples, readings = [], []
    for k, (rate, out) in enumerate(pairs):
        t0 = k * 86_400
        samples += warmup(t0, rate=rate)
        readings.append(R(t0 - 30 * M, out))
    return samples, readings


def test_fits_the_rate_against_the_outside_temperature():
    # Warms 0.1 °C/h faster for each degree outside: 1.5 at 0°, 2.5 at 10°.
    pairs = [(1.5 + 0.1 * o, o) for o in (0, 2, 4, 6, 8, 10)]
    rate = p.learn_rate(*warmups_with_outdoor(pairs))
    assert rate.warmups == 6
    assert abs(rate.slope - 0.1) < 0.01 and abs(rate.intercept - 1.5) < 0.05
    assert rate.outdoor_range == (0, 10)
    assert abs(rate.at(-3) - 1.2) < 0.05  # a cold morning: slower, so it starts earlier
    assert abs(rate.at(12) - 2.7) < 0.05
    assert rate.at(None) == rate.per_hour  # no reading now: the median


def test_no_slope_without_enough_spread_or_warmups():
    narrow = [(2.0 + 0.1 * o, o) for o in (3, 4, 5, 3, 4, 5)]  # 2° of spread
    rate = p.learn_rate(*warmups_with_outdoor(narrow))
    assert rate.per_hour is not None and rate.slope is None
    few = [(1.5 + 0.1 * o, o) for o in (0, 5, 10)]
    assert p.learn_rate(*warmups_with_outdoor(few)).slope is None
    # Without the outside temperature, just the median, as before.
    assert p.learn_rate(warmups_with_outdoor(narrow)[0]).slope is None


def test_ignores_a_backwards_slope():
    pairs = [(2.5 - 0.1 * o, o) for o in (0, 2, 4, 6, 8, 10)]  # milder days warming slower: noise
    rate = p.learn_rate(*warmups_with_outdoor(pairs))
    assert rate.slope is None and rate.per_hour is not None


def test_rate_at_is_clamped():
    rate = p.Rate(2.0, 6, 0.5, 1.0, (0, 10))
    assert rate.at(-20) == p.RATE_MIN and rate.at(40) == p.RATE_MAX
    assert p.Rate(None, 2).at(5) is None


# -- early stop ------------------------------------------------------------------------

def cooldown(t0, start=21.0, rate=0.6, minutes=180):
    """Heating, then the boiler off with the room falling at `rate` °C/h."""
    out = [S(t0 - 30 * M, "schedule", heating=True, current=start, target=21.0)]
    for k in range(0, minutes + 1, 15):
        out.append(S(t0 + k * M, "schedule", heating=False, current=round(start - rate * k / 60, 2), target=16.0))
    out.append(S(t0 + (minutes + 15) * M, "schedule", heating=True, current=start - rate * minutes / 60, target=21.0))
    return out


def test_learns_the_cooling_rate():
    samples = cooldown(0, rate=0.4) + cooldown(86_400, rate=0.6) + cooldown(2 * 86_400, rate=0.9)
    cooling = p.learn_cooling(samples)
    assert cooling.cooldowns == 3 and abs(cooling.per_hour - 0.6) < 0.02 and cooling.k is None
    # With the outside temperature at 5°: k = rate / (inside - outside).
    readings = [R(-3600, 5.0)]
    cooling = p.learn_cooling(samples, readings)
    assert cooling.k is not None and 0.03 < cooling.k < 0.05


def test_needs_enough_cooldowns_and_skips_short_ones():
    assert p.learn_cooling(cooldown(0) + cooldown(86_400)).per_hour is None
    short = cooldown(0, minutes=20) + cooldown(86_400, minutes=20) + cooldown(2 * 86_400, minutes=20)
    assert p.learn_cooling(short).cooldowns == 0


def test_minutes_to_fall():
    flat = p.Cooling(0.6, None, 3)
    assert flat.minutes_to_fall(0.5, 21.0, None) == 50
    newton = p.Cooling(0.6, 0.04, 3)
    # Colder outside: falls sooner.
    assert newton.minutes_to_fall(0.5, 21.0, 0.0) < newton.minutes_to_fall(0.5, 21.0, 10.0)
    assert p.Cooling(None, None, 1).minutes_to_fall(0.5, 21.0, 5.0) is None


def test_plans_an_early_stop_before_a_drop():
    cooling = p.Cooling(1.0, None, 3)  # a degree an hour: 0.5 below in 30 min
    # 21:00 on 21° (from 17:00), next 22:30 off: stop up to 30 min early.
    stop = p.plan_stop(WEEK, weekday=0, minute=22 * 60, current=21.0, outdoor=None, cooling=cooling, max_lead=30)
    assert stop == p.StopPlan(30, 1.0, 0, 30)
    # Capped by max_lead: nothing until 20 minutes before.
    assert p.plan_stop(WEEK, weekday=0, minute=22 * 60, current=21.0, outdoor=None, cooling=cooling, max_lead=20) is None
    stop = p.plan_stop(WEEK, weekday=0, minute=22 * 60 + 10, current=21.0, outdoor=None, cooling=cooling, max_lead=20)
    assert stop.lead == 20 and stop.start_in == 0
    # Too far off yet.
    assert p.plan_stop(WEEK, weekday=0, minute=21 * 60, current=21.0, outdoor=None, cooling=cooling, max_lead=30) is None


def test_no_early_stop_when_cold_or_a_rise_or_unknown():
    cooling = p.Cooling(1.0, None, 3)
    kw = dict(weekday=0, outdoor=None, cooling=cooling, max_lead=30)
    assert p.plan_stop(WEEK, minute=22 * 60, current=20.3, **kw) is None  # below 21 - 0.5
    assert p.plan_stop(WEEK, minute=16 * 60 + 40, current=17.0, **kw) is None  # next is a rise
    assert p.plan_stop(WEEK, minute=22 * 60, current=None, **kw) is None
    unknown = dict(kw, cooling=p.Cooling(None, None, 0))
    assert p.plan_stop(WEEK, minute=22 * 60, current=21.0, **unknown) is None
    slow = dict(kw, cooling=p.Cooling(0.1, None, 3))  # 5 h to fall 0.5: capped at 30
    assert p.plan_stop(WEEK, minute=22 * 60, current=21.0, **slow).lead == 30
    fast = dict(kw, cooling=p.Cooling(6.0, None, 3))  # 5 min: not worth it
    assert p.plan_stop(WEEK, minute=22 * 60, current=21.0, **fast) is None
