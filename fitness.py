"""
Health routine builder.

Written for the person the brief describes: no existing routine, unpredictable
hours, probably no gym. So the generator optimises for *turning up*, not for
optimal programming — short sessions, minimal equipment, and a plan that still
works if two days get skipped.

Fully deterministic. No model required, so it works offline.
"""

import hashlib
from typing import Any, Dict, List, Optional

# Movement patterns we rotate through so a week is balanced.
PUSH, PULL, SQUAT, HINGE, CORE, CARDIO, MOBILITY = (
    "push", "pull", "squat", "hinge", "core", "cardio", "mobility"
)

# level: 1 = never trained, 2 = returning, 3 = trains already
EXERCISES: List[Dict[str, Any]] = [
    # push
    {"name": "Wall push-up", "pattern": PUSH, "level": 1, "equipment": "none",
     "dose": "3 x 10", "cue": "Hands at chest height, body in one line, elbows tucked to about 45°.", "avoid": ["wrist"]},
    {"name": "Incline push-up (hands on desk or bed)", "pattern": PUSH, "level": 2, "equipment": "none",
     "dose": "3 x 8", "cue": "The lower the surface, the harder it gets. Ribs down, no sagging hips.", "avoid": ["wrist", "shoulder"]},
    {"name": "Push-up", "pattern": PUSH, "level": 3, "equipment": "none",
     "dose": "4 x 8", "cue": "Full range or nothing. Stop the set two reps before form breaks.", "avoid": ["wrist", "shoulder"]},
    {"name": "Band overhead press", "pattern": PUSH, "level": 2, "equipment": "bands",
     "dose": "3 x 12", "cue": "Stand on the band, press straight up, do not arch your lower back.", "avoid": ["shoulder"]},
    {"name": "Dumbbell floor press", "pattern": PUSH, "level": 2, "equipment": "dumbbells",
     "dose": "3 x 10", "cue": "Elbows stop at the floor. Kinder on the shoulder than a bench press.", "avoid": []},

    # pull
    {"name": "Band row", "pattern": PULL, "level": 1, "equipment": "bands",
     "dose": "3 x 12", "cue": "Pull to the ribs, squeeze the shoulder blades, do not shrug.", "avoid": []},
    {"name": "Towel row (door anchor)", "pattern": PULL, "level": 1, "equipment": "none",
     "dose": "3 x 12", "cue": "Loop a towel around a sturdy handle, lean back, row yourself up.", "avoid": ["shoulder"]},
    {"name": "Prone Y-T-W raise", "pattern": PULL, "level": 1, "equipment": "none",
     "dose": "2 x 8 each", "cue": "Face down, lift the arms a few centimetres only. This is the desk-posture antidote.", "avoid": []},
    {"name": "Dumbbell single-arm row", "pattern": PULL, "level": 2, "equipment": "dumbbells",
     "dose": "3 x 10 each", "cue": "Flat back, hand on a chair, drive the elbow past your ribs.", "avoid": ["back"]},
    {"name": "Inverted row / assisted pull-up", "pattern": PULL, "level": 3, "equipment": "gym",
     "dose": "4 x 6", "cue": "Slow on the way down — that half is where the strength is built.", "avoid": ["shoulder"]},

    # squat
    {"name": "Sit-to-stand from a chair", "pattern": SQUAT, "level": 1, "equipment": "none",
     "dose": "3 x 10", "cue": "Touch the chair, do not collapse into it. Knees track over the toes.", "avoid": []},
    {"name": "Bodyweight squat", "pattern": SQUAT, "level": 2, "equipment": "none",
     "dose": "3 x 12", "cue": "Feet shoulder width, chest up, go as deep as you can hold position.", "avoid": ["knee"]},
    {"name": "Split squat (hold a wall)", "pattern": SQUAT, "level": 2, "equipment": "none",
     "dose": "3 x 8 each", "cue": "Back knee drops straight down. Hold the wall until balance improves.", "avoid": ["knee"]},
    {"name": "Goblet squat", "pattern": SQUAT, "level": 3, "equipment": "dumbbells",
     "dose": "4 x 10", "cue": "Weight at the chest, elbows inside the knees at the bottom.", "avoid": ["knee"]},

    # hinge
    {"name": "Glute bridge", "pattern": HINGE, "level": 1, "equipment": "none",
     "dose": "3 x 12", "cue": "Drive through the heels, squeeze at the top, ribs stay down.", "avoid": []},
    {"name": "Hip hinge to a wall", "pattern": HINGE, "level": 1, "equipment": "none",
     "dose": "3 x 10", "cue": "Stand a foot from a wall, push the hips back to touch it. Back stays flat.", "avoid": []},
    {"name": "Single-leg glute bridge", "pattern": HINGE, "level": 2, "equipment": "none",
     "dose": "3 x 8 each", "cue": "Hips level throughout. If they tilt, go back to two legs.", "avoid": []},
    {"name": "Dumbbell Romanian deadlift", "pattern": HINGE, "level": 3, "equipment": "dumbbells",
     "dose": "3 x 10", "cue": "Soft knees, weights close to the legs, stop when the hamstrings tighten.", "avoid": ["back"]},

    # core
    {"name": "Dead bug", "pattern": CORE, "level": 1, "equipment": "none",
     "dose": "3 x 8 each", "cue": "Lower back stays pressed to the floor. Slow beats many.", "avoid": []},
    {"name": "Front plank", "pattern": CORE, "level": 1, "equipment": "none",
     "dose": "3 x 20 sec", "cue": "Squeeze glutes, tuck the ribs. Stop the moment the hips sag.", "avoid": ["wrist", "back"]},
    {"name": "Side plank (knees down)", "pattern": CORE, "level": 2, "equipment": "none",
     "dose": "3 x 20 sec each", "cue": "Stack the shoulders, lift the hip toward the ceiling.", "avoid": ["shoulder"]},
    {"name": "Bird dog", "pattern": CORE, "level": 1, "equipment": "none",
     "dose": "3 x 8 each", "cue": "Opposite arm and leg, no rotation through the hips. Balance a cup on your back.", "avoid": []},

    # cardio
    {"name": "Brisk walk", "pattern": CARDIO, "level": 1, "equipment": "none",
     "dose": "15 min", "cue": "Fast enough that talking takes effort. Outdoors if you can — daylight helps sleep.", "avoid": []},
    {"name": "Stair intervals", "pattern": CARDIO, "level": 2, "equipment": "none",
     "dose": "6 x (up + walk down)", "cue": "Hostel or office stairs work fine. Walk down, never run down.", "avoid": ["knee"]},
    {"name": "Marching in place / high knees", "pattern": CARDIO, "level": 1, "equipment": "none",
     "dose": "4 x 45 sec", "cue": "For a small room. Land softly, stay on the balls of the feet.", "avoid": ["knee"]},
    {"name": "Skipping", "pattern": CARDIO, "level": 3, "equipment": "none",
     "dose": "6 x 45 sec", "cue": "Small bounces, wrists doing the work, not the arms.", "avoid": ["knee", "foot"]},

    # mobility
    {"name": "Cat-cow", "pattern": MOBILITY, "level": 1, "equipment": "none",
     "dose": "10 slow reps", "cue": "Move with the breath. Arch on the inhale, round on the exhale.", "avoid": ["wrist"]},
    {"name": "Thoracic rotation (open book)", "pattern": MOBILITY, "level": 1, "equipment": "none",
     "dose": "8 each side", "cue": "Side lying, knees stacked, follow your top hand with your eyes.", "avoid": []},
    {"name": "Hip flexor stretch (half kneel)", "pattern": MOBILITY, "level": 1, "equipment": "none",
     "dose": "45 sec each", "cue": "Squeeze the back glute first, then ease forward. Do not arch the back.", "avoid": ["knee"]},
    {"name": "Chest doorway stretch", "pattern": MOBILITY, "level": 1, "equipment": "none",
     "dose": "45 sec each", "cue": "Forearm on the door frame, step through slowly. Direct fix for hunched posture.", "avoid": ["shoulder"]},
    {"name": "Neck chin tuck", "pattern": MOBILITY, "level": 1, "equipment": "none",
     "dose": "10 x 5 sec", "cue": "Chin straight back, not down. You should feel a stretch at the skull base.", "avoid": []},
    {"name": "Calf and hamstring stretch", "pattern": MOBILITY, "level": 1, "equipment": "none",
     "dose": "45 sec each", "cue": "Gentle tension, never sharp pain. Breathe out into it.", "avoid": []},
]

EQUIPMENT_TIERS = {
    "none": ["none"],
    "bands": ["none", "bands"],
    "dumbbells": ["none", "bands", "dumbbells"],
    "gym": ["none", "bands", "dumbbells", "gym"],
}

GOALS = {
    "energy":  {"label": "More energy day to day", "emphasis": [CARDIO, MOBILITY, CORE]},
    "strength": {"label": "Get stronger",           "emphasis": [SQUAT, PUSH, PULL, HINGE]},
    "posture": {"label": "Fix desk posture",       "emphasis": [PULL, MOBILITY, CORE]},
    "weight":  {"label": "Manage weight",          "emphasis": [CARDIO, SQUAT, HINGE, PUSH]},
    "stress":  {"label": "Lower stress",           "emphasis": [CARDIO, MOBILITY]},
}

LEVELS = {"new": 1, "returning": 2, "regular": 3}

# Weekly pattern templates, indexed by how many days the person will commit to.
DAY_TEMPLATES = {
    2: [[SQUAT, PUSH, CORE], [HINGE, PULL, CARDIO]],
    3: [[SQUAT, PUSH, CORE], [CARDIO, MOBILITY], [HINGE, PULL, CORE]],
    4: [[SQUAT, PUSH, CORE], [CARDIO, MOBILITY], [HINGE, PULL, CORE], [CARDIO, MOBILITY]],
    5: [[SQUAT, PUSH, CORE], [CARDIO, MOBILITY], [HINGE, PULL, CORE],
        [CARDIO, CORE], [MOBILITY, PULL]],
    6: [[SQUAT, PUSH, CORE], [CARDIO, MOBILITY], [HINGE, PULL, CORE],
        [CARDIO, CORE], [SQUAT, PUSH, MOBILITY], [PULL, MOBILITY]],
}

DAY_NAMES = ["Day 1", "Day 2", "Day 3", "Day 4", "Day 5", "Day 6", "Day 7"]


def _seed(profile: Dict[str, Any]) -> int:
    raw = "|".join(str(profile.get(k, "")) for k in
                   ("name", "goal", "level", "equipment", "days", "minutes"))
    return int(hashlib.sha256(raw.encode("utf-8")).hexdigest()[:8], 16)


def _pick(pattern: str, level: int, equipment: str, limits: List[str],
          seed: int, offset: int) -> Optional[Dict[str, Any]]:
    allowed_kit = EQUIPMENT_TIERS.get(equipment, ["none"])
    pool = [
        ex for ex in EXERCISES
        if ex["pattern"] == pattern
        and ex["level"] <= level
        and ex["equipment"] in allowed_kit
        and not (set(ex["avoid"]) & set(limits))
    ]
    if not pool:
        # Every limit filtered this pattern out — fall back to the gentlest
        # option for the pattern, ignoring equipment but keeping limits.
        pool = [ex for ex in EXERCISES
                if ex["pattern"] == pattern and not (set(ex["avoid"]) & set(limits))]
    if not pool:
        return None

    # Everything at or below the user's level is *eligible*, but a regular
    # trainee should not be handed wall push-ups. Bias to the hardest tier the
    # pool offers, widening by one tier only when that tier is a single option
    # (otherwise the same exercise repeats all week).
    pool.sort(key=lambda e: (e["level"], e["name"]))
    top = pool[-1]["level"]
    preferred = [ex for ex in pool if ex["level"] == top]
    if len(preferred) < 2:
        preferred = [ex for ex in pool if ex["level"] >= top - 1]
    return preferred[(seed + offset) % len(preferred)]


def build_plan(profile: Dict[str, Any]) -> Dict[str, Any]:
    """
    profile keys:
      days       int 2-6
      minutes    int 10-60
      level      new | returning | regular
      equipment  none | bands | dumbbells | gym
      goal       energy | strength | posture | weight | stress
      limits     list of: knee, back, wrist, shoulder, foot
      role       student | worker
    """
    try:
        days = max(2, min(int(profile.get("days", 3)), 6))
    except (TypeError, ValueError):
        days = 3
    try:
        minutes = max(10, min(int(profile.get("minutes", 20)), 60))
    except (TypeError, ValueError):
        minutes = 20

    level_key = str(profile.get("level", "new")).lower()
    level = LEVELS.get(level_key, 1)
    equipment = str(profile.get("equipment", "none")).lower()
    if equipment not in EQUIPMENT_TIERS:
        equipment = "none"
    goal = str(profile.get("goal", "energy")).lower()
    if goal not in GOALS:
        goal = "energy"
    limits = [str(x).lower() for x in (profile.get("limits") or [])]
    role = str(profile.get("role", "student")).lower()

    seed = _seed(profile)
    emphasis = GOALS[goal]["emphasis"]

    # How many main-work slots fit in the session length.
    if minutes <= 12:
        slots = 2
    elif minutes <= 20:
        slots = 3
    elif minutes <= 35:
        slots = 4
    else:
        slots = 5

    template = DAY_TEMPLATES[days]
    sessions: List[Dict[str, Any]] = []

    for i, patterns in enumerate(template):
        # Bias the day toward the goal by appending emphasis patterns.
        ordered = list(patterns)
        for pat in emphasis:
            if len(ordered) >= slots:
                break
            if pat not in ordered:
                ordered.append(pat)
        ordered = ordered[:slots]

        main = []
        for j, pat in enumerate(ordered):
            ex = _pick(pat, level, equipment, limits, seed, i * 7 + j)
            if ex:
                main.append({
                    "name": ex["name"], "dose": ex["dose"],
                    "cue": ex["cue"], "pattern": ex["pattern"],
                })

        warmup = []
        for j, pat in enumerate([MOBILITY, MOBILITY]):
            ex = _pick(pat, level, equipment, limits, seed, i * 11 + j + 3)
            if ex and all(w["name"] != ex["name"] for w in warmup):
                warmup.append({"name": ex["name"], "dose": "30-45 sec", "cue": ex["cue"]})

        cooldown = _pick(MOBILITY, level, equipment, limits, seed, i * 13 + 5)

        sessions.append({
            "day": DAY_NAMES[i],
            "focus": " + ".join(sorted(set(p for p in ordered))).title(),
            "minutes": minutes,
            "warmup": warmup,
            "main": main,
            "cooldown": ([{"name": cooldown["name"], "dose": cooldown["dose"], "cue": cooldown["cue"]}]
                         if cooldown else []),
        })

    rest_days = 7 - days
    notes = _notes(role, level_key, goal, limits, minutes, days)

    return {
        "summary": {
            "days_per_week": days,
            "rest_days": rest_days,
            "minutes_per_session": minutes,
            "level": level_key,
            "equipment": equipment,
            "goal": goal,
            "goal_label": GOALS[goal]["label"],
            "limits": limits,
        },
        "sessions": sessions,
        "rules": [
            "Stop a set two reps before your form breaks. That is the working set, not a failure.",
            "Muscle soreness for a day or two is normal. Sharp joint pain is not — stop and reassess.",
            "A missed day is one missed day. Restart on the next scheduled day, not next month.",
            "Progress by adding one rep per set before you add weight or difficulty.",
        ],
        "notes": notes,
        "disclaimer": (
            "Check with a doctor before starting if you have a heart condition, are pregnant, "
            "are recovering from surgery or injury, or have been told to avoid exercise."
        ),
    }


def _notes(role: str, level: str, goal: str, limits: List[str],
           minutes: int, days: int) -> List[str]:
    notes: List[str] = []

    if role == "student":
        notes.append(
            "Anchor the session to something that already happens daily — right after your last "
            "class, or before your evening study block. A fixed cue beats motivation."
        )
    else:
        notes.append(
            "Put the session in your calendar as a real block. Unscheduled exercise is the first "
            "thing a busy week deletes."
        )

    if level == "new":
        notes.append(
            "Your first two weeks should feel too easy. That is deliberate — the goal is to build "
            "the habit before you build the load."
        )
    if minutes <= 15:
        notes.append(
            "Short sessions work. Consistency at 15 minutes beats an hour you do twice and abandon."
        )
    if days >= 5:
        notes.append(
            "Five or more days is ambitious for a new routine. If you slip, drop to three good days "
            "rather than quitting the week."
        )
    if goal == "posture":
        notes.append(
            "Posture work only holds if the desk changes too: screen top at eye level, elbows at 90°, "
            "feet flat. Do a desk reset every 90 minutes."
        )
    if goal == "stress":
        notes.append(
            "For stress specifically, outdoor daylight walking outperforms indoor cardio — the light "
            "exposure helps your sleep as much as the movement does."
        )
    if limits:
        notes.append(
            "Exercises that commonly aggravate %s have been left out. If something still hurts, "
            "skip it and mention it to a physiotherapist." % ", ".join(sorted(limits))
        )
    return notes


def options() -> Dict[str, Any]:
    return {
        "goals": [{"id": k, "label": v["label"]} for k, v in GOALS.items()],
        "levels": [
            {"id": "new", "label": "Never really trained"},
            {"id": "returning", "label": "Coming back after a break"},
            {"id": "regular", "label": "Already train regularly"},
        ],
        "equipment": [
            {"id": "none", "label": "Nothing — bodyweight only"},
            {"id": "bands", "label": "Resistance bands"},
            {"id": "dumbbells", "label": "Dumbbells at home"},
            {"id": "gym", "label": "Full gym access"},
        ],
        "limits": [
            {"id": "knee", "label": "Knees"},
            {"id": "back", "label": "Lower back"},
            {"id": "shoulder", "label": "Shoulders"},
            {"id": "wrist", "label": "Wrists"},
            {"id": "foot", "label": "Feet / ankles"},
        ],
    }
