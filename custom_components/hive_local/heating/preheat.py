"""Pre-heat: start heating early so the room is warm at the scheduled time. Pure: no HA imports.

`learn_rate` looks at recorded history (stats.Sample) for warm-ups: stretches where the
boiler ran from well below the target, and how fast the room temperature rose. The
median of those is the channel's warm-up rate in °C per hour. Given the outside
temperature too (#121), it also fits rate = a + b × outside once there are enough
warm-ups over a wide enough spread of outside temperatures, so cold mornings start
earlier (`Rate.at`).

`learn_cooling` does the same for cool-downs (the boiler off, the room falling), as a
rate per hour of the indoor - outdoor difference (Newton's law of cooling) when the
outside temperature is known, else plain °C per hour. `plan_stop` uses it for the early
stop: when the next change is a drop, turn the heating down early if the house will
coast to within `EARLY_STOP_DROOP` of the old temperature by then.

`plan` takes the onboard schedule, the time now, the room temperature and that rate,
and says whether the next scheduled change is a rise worth pre-heating for, and when
to start. The controller then boosts to the new temperature until the scheduled time,
so if Home Assistant stops, the receiver simply goes back to its schedule.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from statistics import median
from typing import Any

from ..schedules.schedule import DAYS, HEAT_MIN, hhmm_to_minutes
from ..stats.stats import Reading, Sample

# A warm-up counts if the boiler ran at least this long, starting at least this far
# below the target, and the room rose at least this much.
WARMUP_MIN_MINUTES = 20
WARMUP_MIN_GAP = 1.0
WARMUP_MIN_RISE = 0.3
# Rates outside this are sensor noise or a bad sample.
RATE_MIN = 0.3
RATE_MAX = 6.0
# How many warm-ups are needed before pre-heating starts.
MIN_WARMUPS = 3
# Start this many minutes earlier than the rate alone says (the boiler and radiators
# take a while to get going).
MARGIN_MINUTES = 10
# Don't pre-heat for a rise this small.
MIN_RISE = 0.5
# Weather-aware: fit the rate against the outside temperature only with this many warm-ups
# that have an outside reading, spread over at least this much (°C; a winter of similar
# mornings would give a slope from noise).
SLOPE_MIN_WARMUPS = 6
SLOPE_MIN_SPREAD = 4.0

# Cool-downs: the boiler off for at least this long, measured over at most the first
# COOL_MAX_MINUTES (cooling slows as the room nears the outside temperature), falling
# at least this much.
COOL_MIN_MINUTES = 45
COOL_MAX_MINUTES = 180
COOL_MIN_DROP = 0.3
# Only counted against the outside temperature when the room is at least this much warmer.
COOL_MIN_DIFF = 3.0
COOL_RATE_MAX = 3.0  # °C an hour: faster is a window open or a bad sample
MIN_COOLDOWNS = 3
# Early stop: let the room fall at most this far below the temperature it's leaving by the
# scheduled drop, only for a drop at least EARLY_STOP_MIN_DROP, and not for under 10 minutes.
EARLY_STOP_DROOP = 0.5
EARLY_STOP_MIN_DROP = 1.0
EARLY_STOP_MIN_LEAD = 10
# What the receiver is set to while stopping early (its lowest; the schedule's "off" is 1 °C).
EARLY_STOP_FLOOR = 5.0

Schedule = dict[str, list[dict[str, Any]]]


@dataclass(frozen=True)
class Rate:
    per_hour: float | None  # None until there are MIN_WARMUPS warm-ups
    warmups: int
    # rate = intercept + slope × outside, once fitted (see learn_rate); else None.
    slope: float | None = None
    intercept: float | None = None
    # The outside temperatures the fit saw (coldest, mildest), for the card and diagnostics.
    outdoor_range: tuple[float, float] | None = None

    def at(self, outdoor: float | None) -> float | None:
        """The warm-up rate with this outside temperature (the median without one or a fit)."""
        if self.per_hour is None:
            return None
        if outdoor is None or self.slope is None or self.intercept is None:
            return self.per_hour
        return round(min(RATE_MAX, max(RATE_MIN, self.intercept + self.slope * outdoor)), 2)


@dataclass(frozen=True)
class Cooling:
    """How fast the house cools with the boiler off."""

    per_hour: float | None  # median fall in °C an hour (None until MIN_COOLDOWNS)
    k: float | None  # per hour, of the indoor - outdoor difference (None without outdoor readings)
    cooldowns: int

    def minutes_to_fall(self, by: float, current: float, outdoor: float | None) -> float | None:
        """Minutes until a room at `current` falls `by` degrees, coasting."""
        if by <= 0:
            return 0.0
        if self.k is not None and self.k > 0 and outdoor is not None and current - outdoor > by:
            return -math.log(1 - by / (current - outdoor)) / self.k * 60
        if self.per_hour is not None and self.per_hour > 0:
            return by / self.per_hour * 60
        return None


@dataclass(frozen=True)
class StopPlan:
    minutes_until: int  # until the scheduled drop
    setpoint: float  # the temperature it drops to
    start_in: int  # minutes until the heating should be turned down (<= 0: now)
    lead: int  # minutes early


@dataclass(frozen=True)
class Plan:
    minutes_until: int  # until the scheduled rise
    setpoint: float  # the temperature it rises to
    start_in: int  # minutes until pre-heating should start (<= 0: now)
    lead: int  # minutes of pre-heating needed


def rate_to_store(rate: Rate) -> dict[str, Any]:
    return {
        "per_hour": rate.per_hour,
        "warmups": rate.warmups,
        "slope": rate.slope,
        "intercept": rate.intercept,
        "outdoor_range": list(rate.outdoor_range) if rate.outdoor_range else None,
    }


def rate_from_store(saved: dict[str, Any]) -> Rate:
    """A saved Rate (raises TypeError / ValueError on nonsense)."""
    per_hour = saved.get("per_hour")
    slope, intercept, span = saved.get("slope"), saved.get("intercept"), saved.get("outdoor_range")
    fitted = slope is not None and intercept is not None and isinstance(span, list) and len(span) == 2
    return Rate(
        None if per_hour is None else float(per_hour),
        int(saved.get("warmups") or 0),
        float(slope) if fitted else None,
        float(intercept) if fitted else None,
        (float(span[0]), float(span[1])) if fitted else None,
    )


def rate_dict(rate: Rate, outdoor: float | None) -> dict[str, Any]:
    """The weather-aware part of a pre-heat's status: the outside temperature now, the rate
    for it, and the fit (None until there's one)."""
    return {
        "outdoor": outdoor,
        "rate_now": rate.at(outdoor),
        "slope": rate.slope,
        "outdoor_range": list(rate.outdoor_range) if rate.outdoor_range else None,
        "slope_warmups_needed": SLOPE_MIN_WARMUPS,
    }


def _runs(samples: list[Sample], heating: bool) -> list[tuple[int, int]]:
    """(start, end) indexes of runs of samples where the boiler was (or wasn't) heating, mode known."""
    runs = []
    i = 0
    while i < len(samples):
        if not _is(samples[i], heating):
            i += 1
            continue
        j = i
        while j < len(samples) and _is(samples[j], heating):
            j += 1
        runs.append((i, j))
        i = j
    return runs


def _is(s: Sample, heating: bool) -> bool:
    if heating:
        return s.heating and s.mode not in (None, "off")
    return not s.heating and s.mode is not None


def outdoor_during(readings: list[Reading], t0: float, t1: float) -> float | None:
    """The average outside temperature between t0 and t1: the reading in force at t0 and
    each one after it, up to t1 (readings sorted oldest first)."""
    values = []
    before = None
    for r in readings:
        if r.t <= t0:
            before = r.value
        elif r.t <= t1:
            if r.value is not None:
                values.append(r.value)
        else:
            break
    if before is not None:
        values.insert(0, before)
    return sum(values) / len(values) if values else None


def learn_rate(
    samples: list[Sample], outdoor: list[Reading] | None = None, *, min_spread: float = SLOPE_MIN_SPREAD
) -> Rate:
    """Warm-up rate from recorded history (oldest first or not; it's sorted here), and with
    the outside temperature's history, the fit against it."""
    samples = sorted(samples, key=lambda s: s.t)
    readings = sorted(outdoor or [], key=lambda r: r.t)
    found: list[tuple[float, float | None]] = []  # (rate, outside)
    for i, j in _runs(samples, True):
        end_t = samples[j].t if j < len(samples) else samples[j - 1].t
        warm = _warmup(samples[i:j], end_t, _temp_before(samples, i))
        if warm is None:
            continue
        rate, t0, t1 = warm
        if RATE_MIN <= rate <= RATE_MAX:
            found.append((rate, outdoor_during(readings, t0, t1) if readings else None))
    if len(found) < MIN_WARMUPS:
        return Rate(None, len(found))
    per_hour = round(median(r for r, _ in found), 2)
    fit = fit_line([(o, r) for r, o in found if o is not None], SLOPE_MIN_WARMUPS, min_spread)
    if fit is None or fit[0] < 0:
        # Not enough to go on, or a milder day warming slower: noise, so the median it is.
        return Rate(per_hour, len(found))
    slope, intercept, lo, hi = fit
    return Rate(per_hour, len(found), round(slope, 4), round(intercept, 3), (round(lo, 1), round(hi, 1)))


def fit_line(points: list[tuple[float, float]], min_points: int, min_spread: float) -> tuple[float, float, float, float] | None:
    """Least squares y = intercept + slope × x: (slope, intercept, lowest x, highest x), or
    None with too few points or too narrow a spread of x."""
    if len(points) < min_points:
        return None
    xs = [x for x, _ in points]
    lo, hi = min(xs), max(xs)
    if hi - lo < min_spread:
        return None
    n = len(points)
    mx = sum(xs) / n
    my = sum(y for _, y in points) / n
    sxx = sum((x - mx) ** 2 for x in xs)
    slope = sum((x - mx) * (y - my) for x, y in points) / sxx
    return slope, my - slope * mx, lo, hi


def _temp_before(samples: list[Sample], i: int) -> float | None:
    for s in reversed(samples[: i + 1]):
        if s.current is not None:
            return s.current
    return None


def _warmup(run: list[Sample], end_t: float, start_temp: float | None) -> tuple[float, float, float] | None:
    """(rate, start, end of the rise) for a boiler run that's a warm-up."""
    if start_temp is None or (end_t - run[0].t) / 60 < WARMUP_MIN_MINUTES:
        return None
    targets = [s.target for s in run if s.target is not None]
    if not targets or max(targets) - start_temp < WARMUP_MIN_GAP:
        return None  # keeping a warm room warm, not warming it up
    # The highest temperature reached, and when it was first reached.
    peak, peak_t = start_temp, run[0].t
    for s in run:
        if s.current is not None and s.current > peak:
            peak, peak_t = s.current, s.t
    rise = peak - start_temp
    hours = (peak_t - run[0].t) / 3600
    if rise < WARMUP_MIN_RISE or hours <= 0:
        return None
    return rise / hours, run[0].t, peak_t


def learn_cooling(samples: list[Sample], outdoor: list[Reading] | None = None) -> Cooling:
    """How fast the house cools with the boiler off, from recorded history."""
    samples = sorted(samples, key=lambda s: s.t)
    readings = sorted(outdoor or [], key=lambda r: r.t)
    rates: list[float] = []
    ks: list[float] = []
    for i, j in _runs(samples, False):
        if i == 0:
            continue  # may have started cooling before the history did: unknown start
        start_temp = _temp_before(samples, i)
        end_t = samples[j].t if j < len(samples) else samples[j - 1].t
        t0 = samples[i].t
        if start_temp is None or (end_t - t0) / 60 < COOL_MIN_MINUTES:
            continue
        t1 = min(end_t, t0 + COOL_MAX_MINUTES * 60)
        # The temperature at t1: the last reading at or before it.
        last = start_temp
        for s in samples[i:j]:
            if s.t > t1:
                break
            if s.current is not None:
                last = s.current
        drop = start_temp - last
        hours = (t1 - t0) / 3600
        if drop < COOL_MIN_DROP or hours <= 0:
            continue
        rate = drop / hours
        if rate > COOL_RATE_MAX:
            continue
        rates.append(rate)
        out = outdoor_during(readings, t0, t1) if readings else None
        if out is not None and (start_temp + last) / 2 - out >= COOL_MIN_DIFF:
            ks.append(rate / ((start_temp + last) / 2 - out))
    per_hour = round(median(rates), 3) if len(rates) >= MIN_COOLDOWNS else None
    k = round(median(ks), 4) if len(ks) >= MIN_COOLDOWNS else None
    return Cooling(per_hour, k, len(rates))


def _transitions(schedule: Schedule, weekday: int) -> list[tuple[int, float]] | None:
    day = schedule.get(DAYS[weekday % 7])
    if not day:
        return None
    return sorted((hhmm_to_minutes(t["time"]), float(t["setpoint"])) for t in day)


def now_and_next(schedule: Schedule, weekday: int, minute: int) -> tuple[float, int, float] | None:
    """(what the schedule holds now, minutes until the next change, its temperature)."""
    today = _transitions(schedule, weekday)
    if today is None:
        return None
    # What the schedule holds now: today's last change at or before now, else yesterday's last.
    earlier = [sp for m, sp in today if m <= minute]
    if earlier:
        now_sp = earlier[-1]
    else:
        yesterday = _transitions(schedule, weekday - 1)
        if yesterday is None:
            return None
        now_sp = yesterday[-1][1]
    later = [(m - minute, sp) for m, sp in today if m > minute]
    if not later:
        tomorrow = _transitions(schedule, weekday + 1)
        if tomorrow is None:
            return None
        later = [(m + 1440 - minute, sp) for m, sp in tomorrow]
    return now_sp, *later[0]


def plan(
    schedule: Schedule,
    *,
    weekday: int,
    minute: int,
    current: float | None,
    rate: float | None,
    max_lead: int,
) -> Plan | None:
    """Should we pre-heat for the next scheduled change? weekday 0 = Monday, minute of the day.

    Only the very next change counts, and only if it's a rise from what the schedule
    holds now. Returns None if there's nothing to do (or not enough to go on). `rate` is
    the warm-up rate for now (`Rate.at` the outside temperature).
    """
    if current is None or rate is None or rate <= 0:
        return None
    found = now_and_next(schedule, weekday, minute)
    if found is None:
        return None
    now_sp, minutes_until, setpoint = found
    if setpoint <= HEAT_MIN or setpoint <= max(now_sp, HEAT_MIN):
        return None  # not a rise
    if setpoint - current < MIN_RISE:
        return None  # already warm enough
    if minutes_until > max_lead:
        return None  # too far off to start, whatever the rate
    lead = min(max_lead, math.ceil((setpoint - current) / rate * 60) + MARGIN_MINUTES)
    return Plan(minutes_until, setpoint, minutes_until - lead, lead)


def plan_stop(
    schedule: Schedule,
    *,
    weekday: int,
    minute: int,
    current: float | None,
    outdoor: float | None,
    cooling: Cooling,
    max_lead: int,
) -> StopPlan | None:
    """Should we turn the heating down early for the next scheduled change (a drop)?

    Only when the room is at (or near) the temperature it's leaving, and the house would
    coast to within EARLY_STOP_DROOP of it by the scheduled time. The lead is how long that
    coast takes, capped by `max_lead`.
    """
    if current is None:
        return None
    found = now_and_next(schedule, weekday, minute)
    if found is None:
        return None
    now_sp, minutes_until, setpoint = found
    if now_sp <= HEAT_MIN or now_sp - max(setpoint, HEAT_MIN) < EARLY_STOP_MIN_DROP:
        return None  # not a drop worth stopping early for
    floor = now_sp - EARLY_STOP_DROOP
    if current < floor:
        return None  # not warm enough to coast
    if minutes_until > max_lead:
        return None
    coast = cooling.minutes_to_fall(current - floor, current, outdoor)
    if coast is None:
        return None
    lead = min(max_lead, math.floor(coast))
    if lead < EARLY_STOP_MIN_LEAD:
        return None
    return StopPlan(minutes_until, setpoint, minutes_until - lead, lead)


def still_wanted(schedule: Schedule, *, weekday: int, minute: int) -> float | None:
    """The temperature a running pre-heat is for, if the schedule still has it.

    The change at that day and minute, if there is one and it isn't "off". None means
    the schedule no longer changes then (moved, removed or turned off): stop pre-heating.
    """
    day = _transitions(schedule, weekday)
    if day is None:
        return None
    for m, sp in day:
        if m == minute and sp > HEAT_MIN:
            return sp
    return None
