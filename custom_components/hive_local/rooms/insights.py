"""Room insights (#122): heating problems spotted from history we already record. Pure: no HA imports.

- **Can't reach its target** (`short_of_target`): on a day, the room's valves heated for at
  least `SHORT_AFTER_MINUTES` with the boiler firing and the room was still more than
  `SHORT_GAP` below its target at the end of that run. On `SHORT_DAYS` of the last
  `SHORT_WINDOW` days, that's worth a look: a cold radiator, air in it, or a stuck valve pin.
  It's raised as a Repairs issue (the only insight that is), which clears itself.
- **How fast it cools and warms**: the cool-down rate with the boiler off (`preheat.learn_cooling`)
  and the warm-up rate with it firing (`preheat.learn_rate`), compared across rooms
  (`compare`): a room cooling much faster than the slowest one hints at draughts or poor
  insulation. Shown only on the room's History tab.

The thresholds are deliberately loose, so a normal house never sees one.
"""

from __future__ import annotations

from dataclasses import dataclass

from ..stats.stats import Sample

SHORT_GAP = 1.0  # °C below target
SHORT_AFTER_MINUTES = 120
SHORT_DAYS = 2
SHORT_WINDOW = 3
# A room "cools faster" than another only from this ratio, and only with two rooms learned.
FAST_RATIO = 1.5


@dataclass(frozen=True)
class Short:
    """The room stayed short of its target on `days` of the last `of` days."""

    target: float
    shortfall: float  # °C, the largest of the days'
    days: int
    of: int


def _day_shortfall(samples: list[Sample], start: float, end: float) -> tuple[float, float] | None:
    """(target, shortfall) for the worst heating run in [start, end) that heated at least
    SHORT_AFTER_MINUTES and ended more than SHORT_GAP below target, or None."""
    worst: tuple[float, float] | None = None
    i = 0
    n = len(samples)
    while i < n:
        s = samples[i]
        if s.t >= end:
            break
        if not s.heating or s.mode in (None, "off") or s.t < start:
            i += 1
            continue
        j = i
        while j < n and samples[j].heating and samples[j].mode not in (None, "off"):
            j += 1
        run_end = samples[j].t if j < n else samples[j - 1].t
        if (run_end - s.t) / 60 >= SHORT_AFTER_MINUTES:
            # The last reading and target while it heated (the next sample may have a new target).
            last = next((x for x in reversed(samples[i:j]) if x.current is not None and x.target is not None), None)
            if last is not None and last.target - last.current > SHORT_GAP:
                gap = round(last.target - last.current, 1)
                if worst is None or gap > worst[1]:
                    worst = (last.target, gap)
        i = j
    return worst


def short_of_target(samples: list[Sample], day_starts: list[float], end: float) -> Short | None:
    """Was the room short of its target on SHORT_DAYS of the days starting at `day_starts`
    (the last SHORT_WINDOW local days, oldest first; `end` closes the last)? Samples should
    already count heating only while the boiler fired (`room_preheat.with_boiler`)."""
    samples = sorted(samples, key=lambda s: s.t)
    bounds = [*day_starts[1:], end]
    found = [d for d in (_day_shortfall(samples, a, b) for a, b in zip(day_starts, bounds, strict=True)) if d]
    if len(found) < SHORT_DAYS:
        return None
    target = found[-1][0]
    return Short(target, max(g for _, g in found), len(found), len(day_starts))


@dataclass(frozen=True)
class Comparison:
    """How a room's rate compares with the others'."""

    room: str  # the room it's compared with (the slowest-cooling / the other extreme)
    rate: float
    ratio: float  # this room's rate / that room's
    rank: str | None  # "fastest" / "slowest" among the rooms learned (3 or more), else None


def compare(rates: dict[str, float], room: str) -> Comparison | None:
    """A room's cool-down (or warm-up) rate against the slowest of the others, when there
    are at least two rooms learned. None when the room has no rate."""
    if room not in rates or len(rates) < 2:
        return None
    others = {k: v for k, v in rates.items() if k != room and v > 0}
    if not others:
        return None
    other = min(others, key=lambda k: others[k])
    rank = None
    if len(rates) >= 3:
        if rates[room] >= max(rates.values()):
            rank = "fastest"
        elif rates[room] <= min(rates.values()):
            rank = "slowest"
    return Comparison(other, others[other], round(rates[room] / others[other], 2), rank)


def cools_fast(c: Comparison | None) -> bool:
    return c is not None and c.ratio >= FAST_RATIO
