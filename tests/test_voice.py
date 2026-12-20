import importlib
import pathlib
import sys
import types

import pytest

pkg = types.ModuleType("hl"); pkg.__path__ = [str(pathlib.Path(__file__).parents[1] / "custom_components/hive_local")]
sys.modules.setdefault("hl", pkg)
v = importlib.import_module("hl.voice.voice")


@pytest.mark.parametrize(
    ("said", "expected"),
    [
        ("for an hour", (60, None)),
        ("for 1 hour", (60, None)),
        ("for half an hour", (30, None)),
        ("for 30 minutes", (30, None)),
        ("for 45 mins", (45, None)),
        ("for thirty minutes", (30, None)),
        ("for ninety minutes", (90, None)),
        ("for an hour and a half", (90, None)),
        ("for one and a half hours", (90, None)),
        ("for 1.5 hours", (90, None)),
        ("for two hours", (120, None)),
        ("for 2 hours and 15 minutes", (135, None)),
        ("for 1 hour 30", (90, None)),
        ("for a quarter of an hour", (15, None)),
        ("for three quarters of an hour", (45, None)),
        ("for 2h", (120, None)),
        ("to 22", (None, 22.0)),
        ("to 22 degrees", (None, 22.0)),
        ("to twenty two degrees", (None, 22.0)),
        ("to 21.5°C", (None, 21.5)),
        ("to twenty one point five", (None, 21.5)),
        ("to 22 for an hour", (60, 22.0)),
        ("to 23 degrees for 2 hours.", (120, 23.0)),
        ("for an hour at 21", (60, 21.0)),
        ("for 30 minutes please", (30, None)),
        ("", (None, None)),
    ],
)
def test_parse_boost(said, expected):
    assert v.parse_boost(said) == expected


@pytest.mark.parametrize("said", ["for a while", "for 30", "until lunch"])
def test_parse_boost_says_what_it_didnt_follow(said):
    with pytest.raises(v.VoiceError):
        v.parse_boost(said)


def test_boost_details_takes_what_follows_the_channel():
    assert v.boost_details("Boost the heating to 22 for an hour.") == "to 22 for an hour."
    assert v.boost_details("put the hot water on boost for 30 minutes") == "for 30 minutes"
    assert v.boost_details("boost the heating and hot water for an hour") == "for an hour"
    assert v.boost_details("boost everything") == ""


@pytest.mark.parametrize(
    ("minutes", "said"),
    [
        (1, "1 minute"),
        (42, "42 minutes"),
        (60, "an hour"),
        (90, "an hour and a half"),
        (61, "an hour and 1 minute"),
        (130, "2 hours and 10 minutes"),
        (150, "2 and a half hours"),
        (360, "6 hours"),
    ],
)
def test_say_minutes(minutes, said):
    assert v.say_minutes(minutes) == said


def test_say_and_join():
    assert v.say_temperature(22.0) == "22 degrees"
    assert v.say_temperature(21.5) == "21.5 degrees"
    assert v.join(["the heating"]) == "the heating"
    assert v.join(["a", "b", "c"]) == "a, b and c"
    assert v.capitalise("the heating") == "The heating"


# What HA's agent would match: the triggers built the way the default agent builds them
# (every list reference is a wildcard). Each phrase must match exactly one trigger, since HA
# runs all the triggers that match.
ROUTES = [
    ("boost the heating", v.INTENT_BOOST, "heat"),
    ("Boost the heating for an hour.", v.INTENT_BOOST, "heat"),
    ("boost heating to 22 degrees for 2 hours", v.INTENT_BOOST, "heat"),
    ("put the heating on boost for 30 minutes", v.INTENT_BOOST, "heat"),
    ("boost the hot water", v.INTENT_BOOST, "water"),
    ("boost the hot water for 45 minutes", v.INTENT_BOOST, "water"),
    ("boost everything for an hour", v.INTENT_BOOST, None),
    ("boost the heating and the hot water", v.INTENT_BOOST, None),
    ("boost the heating and hot water for an hour", v.INTENT_BOOST, None),
    ("cancel the boost", v.INTENT_CANCEL_BOOST, None),
    ("stop boosting", v.INTENT_CANCEL_BOOST, None),
    ("cancel the heating boost", v.INTENT_CANCEL_BOOST, "heat"),
    ("stop boosting the hot water", v.INTENT_CANCEL_BOOST, "water"),
    ("cancel the boost on the hot water", v.INTENT_CANCEL_BOOST, "water"),
    ("put the heating back on schedule", v.INTENT_SCHEDULE, "heat"),
    ("set the hot water back to its schedule", v.INTENT_SCHEDULE, "water"),
    ("put everything back on the schedule", v.INTENT_SCHEDULE, None),
    ("how long is left on the boost?", v.INTENT_BOOST_LEFT, None),
    ("how long is left on the heating boost", v.INTENT_BOOST_LEFT, "heat"),
    ("how much time is left on the boost for the hot water", v.INTENT_BOOST_LEFT, "water"),
    ("is the heating boosting", v.INTENT_BOOST_LEFT, "heat"),
    ("is the hot water on boost", v.INTENT_BOOST_LEFT, "water"),
    ("is anything boosting", v.INTENT_BOOST_LEFT, None),
]


@pytest.fixture(scope="module")
def triggers():
    hassil = pytest.importorskip("hassil")
    from hassil.recognize import recognize_all

    names = {f"t{i}": key for i, key in enumerate(v.SENTENCES)}
    intents = hassil.Intents.from_dict(
        {
            "language": "en",
            "intents": {name: {"data": [{"sentences": v.SENTENCES[key]}]} for name, key in names.items()},
        }
    )
    intents.slot_lists[v.DETAILS] = hassil.WildcardSlotList(v.DETAILS)

    def match(text):
        return {names[r.intent.name] for r in recognize_all(text, intents)}

    return match


@pytest.mark.parametrize(("text", "intent", "channel"), ROUTES)
def test_each_phrase_matches_one_trigger(triggers, text, intent, channel):
    assert triggers(text) == {(intent, channel)}


@pytest.mark.parametrize("text", ["turn on the heating", "set the heating to 21", "what's the temperature"])
def test_leaves_other_phrases_to_home_assistant(triggers, text):
    assert triggers(text) == set()
