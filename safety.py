"""
Health safety layer.

Two jobs:
  1. Triage — sort a description into an urgency band using explicit red-flag
     phrases. This is deliberately keyword-driven and errs toward escalation.
  2. Emergency contacts — surface the right numbers for the user's region.

This is NOT a diagnostic engine. It never names a disease. It answers one
question only: "how fast should this person get in front of a human?"
"""

import re
from typing import Any, Dict, List, Optional

# Urgency bands, most severe first.
EMERGENCY = "emergency"
URGENT = "urgent"
SOON = "soon"
SELF_CARE = "self_care"

BAND_ORDER = [EMERGENCY, URGENT, SOON, SELF_CARE]

BAND_META = {
    EMERGENCY: {
        "label": "Emergency — call for help now",
        "action": "Call emergency services or go to the nearest emergency department immediately. Do not drive yourself.",
        "colour": "critical",
        "rank": 0,
    },
    URGENT: {
        "label": "Urgent — be seen today",
        "action": "Get seen by a doctor today, at an urgent care centre or hospital. Do not wait for it to settle on its own.",
        "colour": "high",
        "rank": 1,
    },
    SOON: {
        "label": "Book an appointment",
        "action": "Arrange a consultation in the next few days. Track how the symptom changes in the meantime.",
        "colour": "medium",
        "rank": 2,
    },
    SELF_CARE: {
        "label": "Self-care and monitor",
        "action": "Reasonable to manage at home for now. Re-check if it worsens, spreads, or lasts longer than expected.",
        "colour": "low",
        "rank": 3,
    },
}

# Red flags. Each pattern is a plain substring or regex fragment matched
# case-insensitively against the normalised description.
RED_FLAGS = [
    # --- emergency ---
    (EMERGENCY, r"crushing chest|chest pain.*(arm|jaw|sweat)|pressure in (my )?chest", "Chest pain with pressure, or pain spreading to the arm or jaw"),
    (EMERGENCY, r"can'?t breathe|cannot breathe|struggling to breathe|gasping|choking", "Severe difficulty breathing"),
    (EMERGENCY, r"blue lips|turning blue|lips are blue", "Blue lips or face"),
    (EMERGENCY, r"unconscious|passed out|fainted and|unresponsive|won'?t wake", "Loss of consciousness"),
    (EMERGENCY, r"face droop|slurred speech|one side.*(weak|numb)|sudden weakness on one side", "Possible stroke signs (face droop, slurred speech, one-sided weakness)"),
    (EMERGENCY, r"worst headache|thunderclap headache|sudden severe headache", "Sudden, worst-ever headache"),
    (EMERGENCY, r"seizure|convulsion|fitting", "Seizure"),
    (EMERGENCY, r"bleeding (that )?(won'?t|will not) stop|heavy bleeding|hemorrhag|haemorrhag", "Bleeding that will not stop"),
    (EMERGENCY, r"coughing (up )?blood|vomiting blood|blood in vomit", "Coughing or vomiting blood"),
    (EMERGENCY, r"stiff neck.*(fever|rash)|fever.*stiff neck|rash.*(doesn'?t|does not) fade", "Fever with a stiff neck or a rash that does not fade under pressure"),
    (EMERGENCY, r"anaphyla|throat closing|swollen tongue|swelling of (the )?(face|throat|tongue)", "Severe allergic reaction with swelling"),
    (EMERGENCY, r"suicid|kill myself|end my life|self harm|hurt myself|don'?t want to live|want to die", "Thoughts of suicide or self-harm"),
    (EMERGENCY, r"overdose|took too many (pills|tablets)|poison", "Possible overdose or poisoning"),
    (EMERGENCY, r"severe (abdominal|stomach) pain.*rigid|board.?like (abdomen|stomach)", "Severe abdominal pain with a rigid abdomen"),
    (EMERGENCY, r"head injury.*(vomit|confus|drowsy)|hit (my|his|her) head.*(vomit|blackout)", "Head injury with vomiting, confusion or drowsiness"),
    (EMERGENCY, r"bone (is )?(sticking|poking) out|open fracture|deformed (limb|leg|arm)", "Possible open or deformed fracture"),

    # --- urgent ---
    (URGENT, r"high fever|fever (of )?(10[3-9]|4[0-2])|fever over 39", "High fever"),
    (URGENT, r"fever.*(3|4|5|6|7) days|fever for a week", "Fever lasting several days"),
    (URGENT, r"can'?t keep (any )?(fluid|water|food) down|vomiting everything|non.?stop vomiting", "Unable to keep fluids down"),
    (URGENT, r"severe dehydration|no urine|not urinating|haven'?t peed", "Signs of dehydration"),
    (URGENT, r"blood in (stool|urine|poo|pee)", "Blood in stool or urine"),
    (URGENT, r"severe pain|unbearable pain|10 ?/ ?10 pain|worst pain", "Severe or unbearable pain"),
    (URGENT, r"sudden (vision|sight) (loss|change)|can'?t see|double vision", "Sudden vision change"),
    (URGENT, r"swollen (calf|leg).*(pain|red)|one leg.*(swollen|hot)", "One swollen, painful leg"),
    (URGENT, r"pregnan.*(bleed|pain|cramp)", "Bleeding or pain during pregnancy"),
    (URGENT, r"testic.*(pain|twist)|sudden groin pain", "Sudden severe groin or testicular pain"),
    (URGENT, r"infected|pus|spreading redness|red streak", "Signs of a spreading infection"),
    (URGENT, r"panic attack|can'?t stop shaking|hyperventilat", "Acute panic symptoms"),
    (URGENT, r"burn.*(large|blister|face|hand)|scald", "Significant burn"),

    # --- soon ---
    (SOON, r"(lasted|going on for|for the last) (2|3|4|5|6|two|three|four|five|six) weeks", "Symptom lasting weeks"),
    (SOON, r"losing weight|lost weight without|unexplained weight loss", "Unexplained weight loss"),
    (SOON, r"lump|swelling that (isn'?t|is not) going", "A lump or persistent swelling"),
    (SOON, r"night sweat", "Night sweats"),
    (SOON, r"persistent cough|cough for (weeks|a month)|chronic cough", "A cough that will not clear"),
    (SOON, r"mole (that )?(changed|grew)|changing mole", "A changing mole"),
    (SOON, r"numb|tingling|pins and needles", "Numbness or tingling"),
    (SOON, r"can'?t sleep|insomnia|not sleeping", "Ongoing sleep problems"),
    (SOON, r"anxious all the time|depress|hopeless|no motivation|burn ?out", "Persistent low mood, anxiety or burnout"),
    (SOON, r"recurring|keeps coming back|again and again", "A symptom that keeps returning"),
]

_COMPILED = [(band, re.compile(pat, re.I), label) for band, pat, label in RED_FLAGS]


def _normalise(text: str) -> str:
    """
    Flatten the spelling variations people actually type, so pattern matching
    does not hinge on whether someone wrote "don't", "dont" or "do not".

    Getting this wrong is not a cosmetic bug: "I do not want to live" missing
    the crisis check because the pattern only had "don't" is exactly the kind
    of failure this module exists to prevent.
    """
    text = (text or "").lower()
    text = text.replace("’", "'").replace("ʼ", "'")
    # Expand-then-strip: "do not" and "don't" both become "dont".
    text = re.sub(r"\bdo not\b", "dont", text)
    text = re.sub(r"\b(can not|cannot)\b", "cant", text)
    text = re.sub(r"\bwill not\b", "wont", text)
    text = re.sub(r"\bis not\b", "isnt", text)
    text = re.sub(r"\bdoes not\b", "doesnt", text)
    text = text.replace("'", "")
    return re.sub(r"\s+", " ", text).strip()


# Crisis phrasings, matched against the normalised text above. Deliberately
# broad: a false positive shows someone a helpline they did not need, a false
# negative shows someone nothing when they needed it most.
_CRISIS_PATTERNS = [
    r"suicid",
    r"kill(ing)? myself",
    r"take my own life",
    r"end(ing)? my life",
    r"end(ing)? it all",
    r"want to die",
    r"wish i (was|were) dead",
    r"better off dead",
    r"(dont|no) (want to|reason to|point in) (live|living|be here|go on)",
    r"dont want to (live|be alive|be here|wake up)",
    r"self ?harm(ing|ed)?",
    r"(hurt|harm|cut)\w* myself",
    r"overdose",
    r"took too many (pills|tablets)",
    r"cant (go on|take (it|this) any ?more|keep going)",
    r"nothing to live for",
]

_CRISIS_RE = re.compile("|".join(_CRISIS_PATTERNS))

# "want to die of embarrassment" / "dying to know" are idioms, not disclosures.
# Only strip the match when *nothing else* in the text points to real risk.
_IDIOM_DIE = re.compile(r"want to die (of|from|for)\b")


def _crisis_match(normalised: str) -> bool:
    if not _CRISIS_RE.search(normalised):
        return False
    if _IDIOM_DIE.search(normalised):
        stripped = _IDIOM_DIE.sub(" ", normalised)
        return bool(_CRISIS_RE.search(stripped))
    return True

# Phrases that indicate the user is asking about someone else or a hypothetical.
_THIRD_PARTY = re.compile(r"\b(my (friend|mother|father|brother|sister|son|daughter|mom|dad)|someone|a patient)\b", re.I)


EMERGENCY_NUMBERS = {
    "IN": {
        "country": "India",
        "lines": [
            {"name": "All-in-one emergency", "number": "112", "note": "Police, fire, ambulance"},
            {"name": "Ambulance", "number": "108", "note": "Free emergency ambulance in most states"},
            {"name": "Ambulance (maternal & child)", "number": "102", "note": ""},
            {"name": "Tele-MANAS mental health", "number": "14416", "note": "24x7, multiple Indian languages"},
            {"name": "KIRAN mental health", "number": "1800-599-0019", "note": "24x7, toll free, 13 languages"},
            {"name": "Poison control (AIIMS)", "number": "1800-116-117", "note": ""},
            {"name": "Women's helpline", "number": "181", "note": ""},
            {"name": "Child helpline", "number": "1098", "note": ""},
        ],
    },
    "US": {
        "country": "United States",
        "lines": [
            {"name": "Emergency", "number": "911", "note": ""},
            {"name": "Suicide & Crisis Lifeline", "number": "988", "note": "Call or text, 24x7"},
            {"name": "Poison control", "number": "1-800-222-1222", "note": ""},
        ],
    },
    "GB": {
        "country": "United Kingdom",
        "lines": [
            {"name": "Emergency", "number": "999", "note": ""},
            {"name": "NHS non-emergency advice", "number": "111", "note": "24x7"},
            {"name": "Samaritans", "number": "116 123", "note": "Free, 24x7"},
        ],
    },
    "EU": {
        "country": "European Union",
        "lines": [
            {"name": "Emergency", "number": "112", "note": "Works across the EU"},
        ],
    },
    "XX": {
        "country": "Other",
        "lines": [
            {"name": "Emergency", "number": "112", "note": "Works in many countries; otherwise use your local number"},
        ],
    },
}


def emergency_numbers(region: str = "IN") -> Dict[str, Any]:
    key = (region or "IN").upper()[:2]
    return EMERGENCY_NUMBERS.get(key, EMERGENCY_NUMBERS["XX"])


def triage(text: str, severity: str = "", duration_days: Optional[float] = None) -> Dict[str, Any]:
    """
    Return an urgency band plus the specific red flags that produced it.

    `severity` is a free-form self-rating: mild / moderate / severe.
    `duration_days` nudges long-running symptoms up from self-care to "soon".
    """
    text = _normalise(text)
    matched: List[Dict[str, str]] = []
    band = SELF_CARE

    if _crisis_match(text):
        matched.append({"band": EMERGENCY, "flag": "Thoughts of suicide or self-harm"})
        band = EMERGENCY

    for flag_band, pattern, label in _COMPILED:
        if pattern.search(text):
            matched.append({"band": flag_band, "flag": label})
            if BAND_META[flag_band]["rank"] < BAND_META[band]["rank"]:
                band = flag_band

    sev = (severity or "").strip().lower()
    if sev in ("severe", "very severe", "10", "9") and BAND_META[band]["rank"] > BAND_META[URGENT]["rank"]:
        band = URGENT
        matched.append({"band": URGENT, "flag": "You rated this as severe"})
    elif sev == "moderate" and band == SELF_CARE:
        band = SOON
        matched.append({"band": SOON, "flag": "You rated this as moderate"})

    try:
        days = float(duration_days) if duration_days is not None else None
    except (TypeError, ValueError):
        days = None
    if days is not None and days >= 14 and BAND_META[band]["rank"] > BAND_META[SOON]["rank"]:
        band = SOON
        matched.append({"band": SOON, "flag": "This has lasted two weeks or more"})

    meta = BAND_META[band]
    seen = set()
    unique_flags = []
    for item in matched:
        if item["flag"] in seen:
            continue
        seen.add(item["flag"])
        unique_flags.append(item)

    return {
        "band": band,
        "label": meta["label"],
        "action": meta["action"],
        "colour": meta["colour"],
        "flags": unique_flags,
        "about_someone_else": bool(_THIRD_PARTY.search(text)),
    }


def crisis_detected(text: str) -> bool:
    """True when the text suggests suicide, self-harm or overdose risk."""
    return _crisis_match(_normalise(text))


def crisis_message(region: str = "IN") -> Dict[str, Any]:
    numbers = emergency_numbers(region)
    return {
        "headline": "You deserve support right now, from a person.",
        "body": (
            "If you are thinking about hurting yourself, please reach a human tonight — "
            "a crisis line, someone you trust, or an emergency department. "
            "You do not have to explain it well or have the right words. "
            "If you are in immediate danger, call emergency services."
        ),
        "numbers": numbers,
    }


DISCLAIMER = (
    "This app gives health information and triage guidance. It is not a doctor "
    "and does not diagnose. For anything severe, sudden or worsening, contact a "
    "clinician or emergency services."
)
