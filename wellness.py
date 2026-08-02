"""
Health stress-relief protocols.

Every protocol is a list of timed steps the client can run as a guided timer,
so the app is useful with no model and no network. Durations are seconds.

These are self-regulation techniques, not therapy. Anything that looks like a
crisis is routed to `safety.crisis_message` before it reaches this module.
"""

from typing import Any, Dict, List, Optional

PROTOCOLS: Dict[str, Dict[str, Any]] = {
    "box_breathing": {
        "label": "Box breathing",
        "family": "breathing",
        "total_seconds": 240,
        "best_for": "Racing thoughts before an exam, interview or presentation",
        "why": "A slow, even breath with a held pause pulls your heart rate down. Four minutes is usually enough to feel the shift.",
        "cycle": [
            {"cue": "Breathe in through your nose", "seconds": 4, "phase": "in"},
            {"cue": "Hold", "seconds": 4, "phase": "hold"},
            {"cue": "Breathe out slowly through your mouth", "seconds": 4, "phase": "out"},
            {"cue": "Hold empty", "seconds": 4, "phase": "hold"},
        ],
        "repeat": 15,
        "closing": "Notice your shoulders. Let them drop once more before you go back.",
    },
    "physiological_sigh": {
        "label": "Double-inhale reset",
        "family": "breathing",
        "total_seconds": 90,
        "best_for": "The fastest way down when you feel your chest tightening",
        "why": "Two inhales stacked, then one long exhale. It reinflates the lungs and offloads carbon dioxide quickly.",
        "cycle": [
            {"cue": "Short inhale through the nose", "seconds": 2, "phase": "in"},
            {"cue": "Second short sip of air on top", "seconds": 1, "phase": "in"},
            {"cue": "Long, slow exhale through the mouth — longer than the inhale", "seconds": 6, "phase": "out"},
            {"cue": "Rest and breathe normally", "seconds": 6, "phase": "rest"},
        ],
        "repeat": 6,
        "closing": "If your chest still feels tight after this, that is worth telling someone.",
    },
    "four_seven_eight": {
        "label": "4-7-8 breathing",
        "family": "breathing",
        "total_seconds": 180,
        "best_for": "Winding down at night when sleep will not come",
        "why": "The long exhale is the active part. Keeping it roughly twice the inhale is what settles the nervous system.",
        "cycle": [
            {"cue": "Inhale quietly through the nose", "seconds": 4, "phase": "in"},
            {"cue": "Hold", "seconds": 7, "phase": "hold"},
            {"cue": "Exhale fully through the mouth", "seconds": 8, "phase": "out"},
        ],
        "repeat": 9,
        "closing": "Do not chase sleep. If you are still awake in 20 minutes, get up, dim the lights, and come back.",
    },
    "grounding_54321": {
        "label": "5-4-3-2-1 grounding",
        "family": "grounding",
        "total_seconds": 150,
        "best_for": "A panic wave, or dissociating during a stressful stretch",
        "why": "Naming what is actually in the room interrupts the loop. Say them out loud if you can.",
        "steps": [
            {"cue": "Name 5 things you can see", "seconds": 30},
            {"cue": "Name 4 things you can feel touching your body", "seconds": 30},
            {"cue": "Name 3 things you can hear", "seconds": 30},
            {"cue": "Name 2 things you can smell", "seconds": 30},
            {"cue": "Name 1 thing you can taste", "seconds": 30},
        ],
        "closing": "You are here, in this room, right now. That is the whole point of the exercise.",
    },
    "exam_reset": {
        "label": "Exam-day reset",
        "family": "student",
        "total_seconds": 300,
        "best_for": "The hour before a paper, or the moment your mind blanks mid-revision",
        "why": "Panic before an exam is not a sign you are unprepared. It is arousal without a channel — so give it one.",
        "steps": [
            {"cue": "Stand up. Shake out your hands and roll your shoulders back five times.", "seconds": 30},
            {"cue": "Four rounds of box breathing: in 4, hold 4, out 4, hold 4.", "seconds": 64},
            {"cue": "Write down the three things you DO know well. Not the gaps — the strengths.", "seconds": 90},
            {"cue": "Pick one gap. Only one. Give it a single focused pass.", "seconds": 90},
            {"cue": "Drink water. Look out of a window at something far away for 20 seconds.", "seconds": 26},
        ],
        "closing": "You cannot learn the whole syllabus in the last hour, and you were never going to. Walk in with what you have.",
    },
    "desk_reset": {
        "label": "Desk reset",
        "family": "worker",
        "total_seconds": 180,
        "best_for": "Hour three of the same screen, when your neck and eyes have gone stiff",
        "why": "Static posture is the problem, not the work. The fix is movement, not willpower.",
        "steps": [
            {"cue": "Stand. Roll your shoulders backward 10 times, slowly.", "seconds": 30},
            {"cue": "Chin tuck: pull your chin straight back, hold 5 seconds. Repeat 5 times.", "seconds": 30},
            {"cue": "Look at something 6 metres away for a full 20 seconds. Blink deliberately.", "seconds": 20},
            {"cue": "Open your chest: hands behind your head, elbows wide, gentle stretch back.", "seconds": 30},
            {"cue": "Walk to get water. Actually leave the desk.", "seconds": 60},
            {"cue": "Sit back down and reset the screen to arm's length, top edge at eye level.", "seconds": 10},
        ],
        "closing": "Set this to repeat every 90 minutes. The reminder matters more than the exercise.",
    },
    "sleep_winddown": {
        "label": "Wind down for sleep",
        "family": "sleep",
        "total_seconds": 420,
        "best_for": "A brain that starts working the moment your head hits the pillow",
        "why": "Racing thoughts at night are usually unfinished thinking. Put it on paper so your head can stop holding it.",
        "steps": [
            {"cue": "Screens off, or at minimum brightness. Dim the room lights.", "seconds": 30},
            {"cue": "Write tomorrow's three tasks on paper. Your brain will stop rehearsing them.", "seconds": 120},
            {"cue": "Write one line about anything still bothering you. One line only.", "seconds": 60},
            {"cue": "Body scan: attention from your feet to your head, releasing each area.", "seconds": 120},
            {"cue": "Nine rounds of 4-7-8 breathing.", "seconds": 90},
        ],
        "closing": "If your sleep has been broken for more than three weeks, mention it to a doctor — it is a real symptom, not a personal failing.",
    },
    "overwhelm_triage": {
        "label": "Overwhelm triage",
        "family": "worker",
        "total_seconds": 300,
        "best_for": "Too much to do, so nothing is getting done",
        "why": "Overwhelm is a decision problem wearing an emotion costume. Reduce the decisions.",
        "steps": [
            {"cue": "Dump every open item onto one page. No order, no editing.", "seconds": 120},
            {"cue": "Circle exactly one thing that must happen today. One.", "seconds": 45},
            {"cue": "Cross out everything that could slip a week with no real consequence.", "seconds": 60},
            {"cue": "For the circled item, write the single next physical action.", "seconds": 45},
            {"cue": "Set a 25-minute timer and start that action. Nothing else.", "seconds": 30},
        ],
        "closing": "The list is still long. That is fine — you only ever needed the next action, not the whole path.",
    },
}


def list_protocols(family: str = "") -> List[Dict[str, Any]]:
    items = []
    for pid, proto in PROTOCOLS.items():
        if family and proto["family"] != family:
            continue
        items.append({
            "id": pid,
            "label": proto["label"],
            "family": proto["family"],
            "minutes": max(1, round(proto["total_seconds"] / 60)),
            "best_for": proto["best_for"],
        })
    return sorted(items, key=lambda p: (p["family"], p["minutes"]))


def get_protocol(protocol_id: str) -> Optional[Dict[str, Any]]:
    proto = PROTOCOLS.get(protocol_id)
    if not proto:
        return None
    out = dict(proto)
    out["id"] = protocol_id
    out["minutes"] = max(1, round(proto["total_seconds"] / 60))

    # Flatten a cycle-based protocol into a concrete step list for the timer.
    if "cycle" in proto and "steps" not in proto:
        steps = []
        for _ in range(proto.get("repeat", 1)):
            for step in proto["cycle"]:
                steps.append(dict(step))
        out["steps"] = steps
    return out


def suggest(mood: str = "", pressure: str = "", role: str = "student") -> List[str]:
    """Pick protocol ids that fit a self-reported state. Deterministic."""
    mood = (mood or "").lower()
    pressure = (pressure or "").lower()
    picks: List[str] = []

    if "panic" in mood or "panic" in pressure or "racing" in mood:
        picks += ["physiological_sigh", "grounding_54321"]
    if "exam" in pressure or "test" in pressure or "deadline" in pressure:
        picks += ["exam_reset" if role == "student" else "overwhelm_triage", "box_breathing"]
    if "sleep" in mood or "tired" in mood or "insomnia" in pressure:
        picks += ["sleep_winddown", "four_seven_eight"]
    if "overwhelm" in mood or "too much" in pressure or "burnout" in mood:
        picks += ["overwhelm_triage", "box_breathing"]
    if "stiff" in mood or "desk" in pressure or "screen" in pressure:
        picks += ["desk_reset"]

    if not picks:
        picks = ["box_breathing", "grounding_54321",
                 "exam_reset" if role == "student" else "desk_reset"]

    seen = set()
    ordered = []
    for pid in picks:
        if pid not in seen and pid in PROTOCOLS:
            seen.add(pid)
            ordered.append(pid)
    return ordered[:3]
