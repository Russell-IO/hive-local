"""Voice (Assist) helpers with no HA imports: the English sentences, reading what was said
after "boost the heating" (how long, how warm) and saying minutes back.

The sentences are registered as conversation triggers by `intents.py`, one trigger per intent
and channel: a trigger's list references are all wildcards, so the channel can't be a list and
is fixed per trigger instead. Boosts take a wildcard after "for" / "to" / "at", and
`boost_details` + `parse_boost` read how long and how warm from the whole sentence.
"""

from __future__ import annotations

import re

INTENT_BOOST = "HiveLocalBoost"
INTENT_CANCEL_BOOST = "HiveLocalCancelBoost"
INTENT_SCHEDULE = "HiveLocalSchedule"
INTENT_BOOST_LEFT = "HiveLocalBoostLeft"

HEAT = "heat"
WATER = "water"

# Channel → the words for it, as a hassil template, and as spoken in replies.
_WHAT = {HEAT: "[the] (heating|heat)", WATER: "[the] hot water"}
_BOTH = "(everything|[the] heating and [the] hot water)"
SAY = {HEAT: "heating", WATER: "hot water"}

DETAILS = "details"  # the wildcard after "boost the heating"



def _boost(what: str) -> list[str]:
    """Boost sentences. The wildcard only starts after "for", "to" or "at", so "boost the
    heating and hot water" can't also match "boost the heating {details}" (HA runs every
    trigger that matches). `boost_details` reads the details from the whole sentence."""
    return [
        f"boost {what}",
        f"boost {what} (for|to|at) {{{DETAILS}}}",
        f"(put|turn|switch) {what} on boost",
        f"(put|turn|switch) {what} on boost (for|to|at) {{{DETAILS}}}",
    ]


# (intent, channel or None for every channel) → hassil templates.
SENTENCES: dict[tuple[str, str | None], list[str]] = {
    (INTENT_BOOST, HEAT): _boost(_WHAT[HEAT]),
    (INTENT_BOOST, WATER): _boost(_WHAT[WATER]),
    (INTENT_CANCEL_BOOST, HEAT): [
        f"(cancel|stop|end) {_WHAT[HEAT]} boost",
        f"(cancel|stop|end) [the] boost on {_WHAT[HEAT]}",
        f"stop boosting {_WHAT[HEAT]}",
    ],
    (INTENT_CANCEL_BOOST, WATER): [
        f"(cancel|stop|end) {_WHAT[WATER]} boost",
        f"(cancel|stop|end) [the] boost on {_WHAT[WATER]}",
        f"stop boosting {_WHAT[WATER]}",
    ],
    (INTENT_CANCEL_BOOST, None): [
        "(cancel|stop|end) [the] boost[s]",
        "stop boosting",
    ],
    (INTENT_SCHEDULE, HEAT): [
        f"(put|set|turn|switch) {_WHAT[HEAT]} back (on|to) [its|the] schedule",
        f"(put|set|turn|switch) {_WHAT[HEAT]} (on|to) [its|the] schedule",
    ],
    (INTENT_SCHEDULE, WATER): [
        f"(put|set|turn|switch) {_WHAT[WATER]} back (on|to) [its|the] schedule",
        f"(put|set|turn|switch) {_WHAT[WATER]} (on|to) [its|the] schedule",
    ],
    (INTENT_SCHEDULE, None): [
        "(put|set|turn|switch) everything back (on|to) [its|the] schedule",
        "(put|set|turn|switch) [the] heating and [the] hot water back (on|to) [its|the|their] schedule[s]",
        "back to [the] schedule",
    ],
    (INTENT_BOOST_LEFT, HEAT): [
        f"how (long|much time) is left on {_WHAT[HEAT]} boost",
        f"how (long|much time) is left on [the] boost for {_WHAT[HEAT]}",
        f"how long (is|will) {_WHAT[HEAT]} [be] boosting [for]",
        f"is {_WHAT[HEAT]} boosting",
    ],
    (INTENT_BOOST_LEFT, WATER): [
        f"how (long|much time) is left on {_WHAT[WATER]} boost",
        f"how (long|much time) is left on [the] boost for {_WHAT[WATER]}",
        f"how long (is|will) {_WHAT[WATER]} [be] boosting [for]",
        f"is {_WHAT[WATER]} boosting",
    ],
    (INTENT_BOOST_LEFT, None): [
        "how (long|much time) is left on [the] boost[s]",
        "how long has [the] boost got left",
        "is anything boosting",
        "is anything on boost",
    ],
}
for _channel in (HEAT, WATER):
    SENTENCES[(INTENT_BOOST_LEFT, _channel)].append(f"is {_WHAT[_channel]} on boost")
SENTENCES[(INTENT_BOOST, None)] = _boost(_BOTH)


class VoiceError(ValueError):
    """What was said couldn't be understood; the message is said back."""


_UNITS = {
    "zero": 0, "one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7,
    "eight": 8, "nine": 9, "ten": 10, "eleven": 11, "twelve": 12, "thirteen": 13,
    "fourteen": 14, "fifteen": 15, "sixteen": 16, "seventeen": 17, "eighteen": 18,
    "nineteen": 19,
}  # fmt: skip
_TENS = {"twenty": 20, "thirty": 30, "forty": 40, "fifty": 50, "sixty": 60, "ninety": 90}
_NUM = r"\d+(?:\.\d+)?"
_HOURS = r"(?:hours?|hrs?|h)"
_MINUTES = r"(?:minutes?|mins?|m)"
_FILLER = {"for", "and", "the", "a", "please", "about", "around", "another", "of", "boost"}


def _numbers(text: str) -> str:
    """Spell numbers as digits: "twenty two" → "22", "an hour" → "1 hour"."""
    text = re.sub(r"\bhalf an? hour\b|\bhalf hour\b|\bhalf of an hour\b", "30 minutes", text)
    text = re.sub(r"\bthree quarters of an hour\b", "45 minutes", text)
    text = re.sub(r"\b(?:an? |one )?quarter of an hour\b|\ba quarter hour\b", "15 minutes", text)
    text = re.sub(r"\ban? (hour|minute)\b", r"1 \1", text)
    words = text.split()
    out: list[str] = []
    i = 0
    while i < len(words):
        word = words[i]
        if word in _TENS:
            value = _TENS[word]
            if i + 1 < len(words) and words[i + 1] in _UNITS and 0 < _UNITS[words[i + 1]] < 10:
                value += _UNITS[words[i + 1]]
                i += 1
            out.append(str(value))
        elif word in _UNITS:
            out.append(str(_UNITS[word]))
        else:
            out.append(word)
        i += 1
    text = " ".join(out)
    # "22 point 5" → "22.5"
    return re.sub(r"\b(\d+) point (\d)\b", r"\1.\2", text)


def _normalise(text: str) -> str:
    text = text.lower().replace("-", " ").replace("½", " and a half")
    text = re.sub(r"(\d)\s*°\s*c?\b|(\d)\s*°", lambda m: f"{m.group(1) or m.group(2)} degrees", text)
    text = re.sub(r"[^\w\s.]", " ", text)
    text = re.sub(r"\.(?!\d)", " ", text)  # full stops, not decimal points
    return _numbers(" ".join(text.split()))


def parse_temperature(text: str) -> tuple[float | None, str]:
    """A temperature in already-normalised text, and the text without it.

    "to 22", "at 22 degrees", "22 degrees", "22c".
    """
    for pattern in (
        rf"\b(?:to|at)\s+({_NUM})\s*(?:degrees?|celsius|c)?(?:\s+celsius)?\b",
        rf"\b({_NUM})\s*(?:degrees?|celsius|c)(?:\s+celsius)?\b",
    ):
        if match := re.search(pattern, text):
            rest = (text[: match.start()] + " " + text[match.end() :]).strip()
            return float(match.group(1)), " ".join(rest.split())
    return None, text


def parse_minutes(text: str) -> int | None:
    """How long, in already-normalised text: "1 hour", "90 minutes", "1 hour and a half",
    "1.5 hours", "2 hours 15", "45 minutes". None if there's nothing; VoiceError if there's
    something we don't follow."""
    text = re.sub(rf"\b({_NUM}) and a half ({_HOURS})\b", lambda m: f"{float(m[1]) + 0.5} {m[2]}", text)
    text = re.sub(rf"\b({_NUM}) ({_HOURS}) and a half\b", lambda m: f"{float(m[1]) + 0.5} {m[2]}", text)
    total = 0.0
    found = False
    after_hours = False
    for token in re.finditer(rf"({_NUM})\s*({_HOURS}|{_MINUTES})?\b|(\S+)", text):
        number, unit, word = token.groups()
        if word is not None:
            if word in _FILLER:
                continue
            raise VoiceError(f"Sorry, I didn't follow “{word}”")
        value = float(number)
        if unit and re.fullmatch(_HOURS, unit):
            total += value * 60
            after_hours = True
        elif unit or after_hours:  # "2 hours 15": the bare number is minutes
            total += value
            after_hours = False
        else:
            raise VoiceError("Sorry, how long? Say it in minutes or hours")
        found = True
    if not found:
        return None
    return round(total)


def boost_details(sentence: str) -> str:
    """What follows the last "heating" / "hot water" / "everything" (and "on boost"):
    "Boost the heating to 22 for an hour" → "to 22 for an hour"."""
    match = re.search(
        r"^.*\b(?:heating|heat|hot water|everything)\b(?:\s+on\s+boost)?(.*)$",
        sentence.lower(),
        re.DOTALL,
    )
    return match.group(1).strip() if match else ""


def parse_boost(details: str | None) -> tuple[int | None, float | None]:
    """What followed "boost the heating": (minutes, temperature), either may be None.

    "for an hour", "to 22 degrees", "to twenty one for 2 hours", "for 30 minutes at 23".
    """
    if not details:
        return None, None
    text = _normalise(details)
    temperature, text = parse_temperature(text)
    return parse_minutes(text), temperature


def say_minutes(minutes: int) -> str:
    """Minutes as you'd say them: "45 minutes", "an hour", "an hour and a half", "2 hours and 10 minutes"."""
    minutes = max(0, int(round(minutes)))
    hours, mins = divmod(minutes, 60)
    if not hours:
        return "1 minute" if mins == 1 else f"{mins} minutes"
    if mins == 30:
        return "an hour and a half" if hours == 1 else f"{hours} and a half hours"
    said = "an hour" if hours == 1 else f"{hours} hours"
    if mins:
        said += " and 1 minute" if mins == 1 else f" and {mins} minutes"
    return said


def say_temperature(temperature: float) -> str:
    """22.0 → "22 degrees", 21.5 → "21.5 degrees"."""
    return f"{temperature:g} degrees"


def join(items: list[str]) -> str:
    """["a", "b", "c"] → "a, b and c"."""
    if len(items) <= 1:
        return "".join(items)
    return ", ".join(items[:-1]) + " and " + items[-1]


def capitalise(text: str) -> str:
    return text[:1].upper() + text[1:]
