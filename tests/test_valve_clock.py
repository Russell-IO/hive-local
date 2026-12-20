import importlib.util
import pathlib
import sys
from datetime import UTC, datetime, timedelta

spec = importlib.util.spec_from_file_location(
    "hive_valve_clock", pathlib.Path(__file__).parents[1] / "custom_components/hive_local/valves/valve_clock.py")
vc = importlib.util.module_from_spec(spec); sys.modules["hive_valve_clock"] = vc; spec.loader.exec_module(vc)

T0 = datetime(2026, 12, 12, 8, 0, tzinfo=UTC)
HOUR = timedelta(hours=1)
DAY = timedelta(days=1)


def test_due_at_first_then_weekly():
    state = vc.ClockState()
    assert vc.due(None, T0) and vc.due(state, T0)
    # Already right: counts as checked, no write, next look in a week.
    vc.checked(state, T0, offset=30, was_set=False)
    assert not vc.due(state, T0 + 6 * DAY)
    assert vc.due(state, T0 + 7 * DAY)
    assert state.last_checked == T0 and state.last_set is None and state.offset == 30
    # Set by us: same, and remembered.
    vc.checked(state, T0 + 7 * DAY, offset=0, was_set=True)
    assert state.last_set == T0 + 7 * DAY and state.next_due == T0 + 14 * DAY


def test_failure_backs_off():
    state = vc.ClockState()
    vc.failed(state, T0, "asleep")
    assert state.failures == 1 and state.error == "asleep"
    assert not vc.due(state, T0 + 59 * timedelta(minutes=1))
    assert vc.due(state, T0 + HOUR)
    vc.failed(state, T0 + HOUR, "asleep")
    assert state.next_due == T0 + 3 * HOUR  # two hours this time
    vc.failed(state, T0 + 3 * HOUR, "refused")
    assert state.next_due == T0 + 7 * HOUR  # four
    # It never waits more than a day, however often it fails.
    for n in range(4, 12):
        vc.failed(state, T0, "refused")
        assert state.next_due - T0 == min(HOUR * 2 ** (n - 1), DAY)
    # A success clears the backoff.
    vc.checked(state, T0 + DAY, offset=0, was_set=True)
    assert state.failures == 0 and state.error is None
    assert state.next_due == T0 + DAY + vc.SYNC_INTERVAL


def test_returned_is_due_at_once():
    state = vc.ClockState()
    vc.checked(state, T0, offset=0, was_set=True)
    # A battery change three days later loses the clock: due now, not in four days.
    assert vc.returned(state, T0 + 3 * DAY)
    assert vc.due(state, T0 + 3 * DAY)
    # Coming back also forgets a failure backoff.
    vc.failed(state, T0 + 3 * DAY, "asleep")
    assert vc.returned(state, T0 + 3 * DAY + HOUR)
    assert state.failures == 0 and vc.due(state, T0 + 3 * DAY + HOUR)


def test_returned_straight_after_a_try_is_left_alone():
    state = vc.ClockState()
    vc.checked(state, T0, offset=0, was_set=False)
    # Flapping in and out: not woken again minutes after a check.
    assert not vc.returned(state, T0 + timedelta(minutes=2))
    assert state.next_due == T0 + vc.SYNC_INTERVAL
    assert vc.returned(state, T0 + vc.RETURN_MIN_INTERVAL)
    # But a return straight after a failure is the retry arriving: due at once.
    vc.failed(state, T0, "asleep")
    assert vc.returned(state, T0 + timedelta(minutes=1))


def test_as_dict():
    assert vc.as_dict(None) == {"checked": None, "set": None, "offset": None,
                                 "error": None, "next_due": None}
    state = vc.ClockState()
    vc.checked(state, T0, offset=-313_140_000, was_set=True)
    assert vc.as_dict(state) == {
        "checked": T0.isoformat(), "set": T0.isoformat(), "offset": -313_140_000,
        "error": None, "failures": 0, "next_due": (T0 + vc.SYNC_INTERVAL).isoformat(),
    }
