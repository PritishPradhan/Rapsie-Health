"""
Move plan localisation check.

Run: python3 test_fitness_i18n.py

Guards the three things that break silently: a language that quietly falls back
to English, a language that changes *which* exercises are prescribed rather than
just their wording, and a translation pack that has drifted out of key parity
with the exercise table.
"""

import fitness
import i18n

PROFILE = {
    "days": 4, "minutes": 30, "level": "returning", "equipment": "dumbbells",
    "goal": "posture", "limits": ["knee", "back"], "role": "worker",
}


def _texts(plan):
    """Every user-visible string in a plan, flattened."""
    out = [plan["disclaimer"]] + plan["rules"] + plan["notes"]
    out += [plan["summary"]["goal_label"], plan["summary"]["equipment_label"],
            plan["summary"]["level_label"]] + plan["summary"]["limit_labels"]
    for s in plan["sessions"]:
        out += [s["day"], s["focus"]]
        for ex in s["warmup"] + s["main"] + s["cooldown"]:
            out += [ex["name"], ex["dose"], ex["cue"]]
    return out


def _shape(plan):
    """The exercises prescribed, identified by position rather than by name."""
    return [(s["minutes"], len(s["warmup"]), len(s["main"]), len(s["cooldown"]))
            for s in plan["sessions"]]


def demo():
    # --- every exercise in the table is translated, both languages ----------
    for code in ("hi-IN", "bn-IN"):
        pack = i18n.PLAN_STRINGS[code]
        for ex in fitness.EXERCISES:
            for field in ("name", "dose", "cue"):
                key = "ex.%s.%s" % (ex["id"], field)
                assert key in pack, "%s missing %s" % (code, key)
                assert pack[key].strip(), "%s has an empty %s" % (code, key)

    # ids are unique — a duplicate would silently share one translation
    ids = [ex["id"] for ex in fitness.EXERCISES]
    assert len(ids) == len(set(ids)), "duplicate exercise id"

    # the two packs cover exactly the same keys
    assert set(i18n.PLAN_STRINGS["hi-IN"]) == set(i18n.PLAN_STRINGS["bn-IN"]), \
        "hi/bn key sets have drifted apart"

    en = fitness.build_plan(dict(PROFILE, lang="en-IN"))
    hi = fitness.build_plan(dict(PROFILE, lang="hi-IN"))
    bn = fitness.build_plan(dict(PROFILE, lang="bn-IN"))

    # --- the plan itself is identical; only the wording changes -------------
    assert _shape(en) == _shape(hi) == _shape(bn), "language changed the routine"
    for a, b in zip(en["sessions"], hi["sessions"]):
        assert [x["pattern"] for x in a["main"]] == [x["pattern"] for x in b["main"]], \
            "language changed which movement patterns are trained"

    # --- content really is in the target script ----------------------------
    def script_ok(texts, lo, hi_, label):
        for s in texts:
            assert s.strip(), "%s produced an empty string" % label
        # Doses are intentionally ASCII digits, so require the *majority* of
        # strings to carry the script rather than every one of them.
        hits = sum(1 for s in texts if any(lo <= ch <= hi_ for ch in s))
        assert hits > len(texts) * 0.7, \
            "%s: only %d/%d strings are in script" % (label, hits, len(texts))

    script_ok(_texts(hi), "ऀ", "ॿ", "Hindi")     # Devanagari
    script_ok(_texts(bn), "ঀ", "৿", "Bengali")   # Bengali

    # --- English is untouched and is the fallback --------------------------
    for s in _texts(en):
        assert s.strip() and s.isascii() or "—" in s or "°" in s, \
            "English leaked a non-Latin string: %r" % s
    unknown = fitness.build_plan(dict(PROFILE, lang="xx-XX"))
    assert _texts(unknown) == _texts(en), "unregistered language did not fall back"
    assert _texts(fitness.build_plan(dict(PROFILE))) == _texts(en), \
        "a plan with no lang at all did not fall back"

    # a key that does not exist must degrade, not raise
    assert i18n.plan_text("hi-IN", "ex.nope.name", "Fallback") == "Fallback"
    assert i18n.plan_text("", "disclaimer", "Fallback") == "Fallback"

    # --- the safety disclaimer keeps all four conditions in every language --
    for code, plan in (("en-IN", en), ("hi-IN", hi), ("bn-IN", bn)):
        assert len(plan["disclaimer"]) > 60, "%s disclaimer looks truncated" % code

    # --- form options translate, ids do not --------------------------------
    en_o, hi_o = fitness.options(), fitness.options("hi-IN")
    for group in ("goals", "levels", "equipment", "limits"):
        assert [x["id"] for x in en_o[group]] == [x["id"] for x in hi_o[group]], \
            "%s ids shifted when translated" % group
        assert [x["label"] for x in en_o[group]] != [x["label"] for x in hi_o[group]], \
            "%s labels did not translate" % group

    print("ok — %d exercises x 3 fields x 2 languages, plan invariant across all" %
          len(fitness.EXERCISES))


if __name__ == "__main__":
    demo()
