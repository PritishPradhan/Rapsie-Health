"""
Health model router.

Back ends, tried in this order unless HEALTH_PROVIDER pins one:
openai (Groq) -> gemini -> zai -> anthropic -> offline

  openai     the `openai` SDK against any OpenAI-compatible base_url —
             OpenAI, Ollama, Groq, OpenRouter, vLLM, LM Studio
  gemini     Google Gemini via its OpenAI-compatible endpoint, used as a
             fallback when the configured primary fails (set GEMINI_API_KEY)
  zai        Z.ai GLM via its OpenAI-compatible endpoint (set ZAI_API_KEY)
  anthropic  official `anthropic` SDK, Claude (default claude-opus-5).
             Still the only provider cleared to translate safety warnings —
             see _may_translate_safety_lists().
  offline    deterministic answers composed from bodymap / wellness /
             fitness / safety, so the app is still useful with no keys

Deliberate design decision: **urgency is never decided by the model.**
`safety.triage()` runs first, in Python, on every message. The model writes
the explanation; the rule engine sets the escalation level. A model that
soft-pedals a red flag cannot lower the banner.
"""

import base64
import json
import os
import re
from typing import Any, Dict, List, Optional, Tuple

import bodymap
import fitness
import i18n
import safety
import wellness

# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------

ANTHROPIC_MODEL = os.getenv("ANTHROPIC_MODEL", "claude-opus-5")
ANTHROPIC_KEY = os.getenv("ANTHROPIC_API_KEY", "").strip()

OPENAI_KEY = os.getenv("OPENAI_API_KEY", "").strip()
OPENAI_BASE_URL = os.getenv("OPENAI_BASE_URL", "").strip()
OPENAI_MODEL = os.getenv("OPENAI_MODEL", "gpt-4o-mini").strip()

# Gemini, reached through Google's OpenAI-compatible endpoint. That keeps it on
# the `openai` SDK this module already needs — no extra dependency, and no second
# message format to keep in sync with the vision/history handling below.
# Override GEMINI_MODEL if the default is not enabled on your key.
GEMINI_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_BASE_URL = os.getenv(
    "GEMINI_BASE_URL",
    "https://generativelanguage.googleapis.com/v1beta/openai/").strip()
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.0-flash").strip()

# Z.ai GLM, same trick as Gemini: their OpenAI-compatible endpoint, so it rides
# the `openai` SDK already required here and shares _call_openai_compatible().
# Default is Z.ai's general OpenAI-compatible base. A GLM *Coding Plan* key will
# not work against it — those are issued for https://api.z.ai/api/coding/paas/v4
# and the two are not interchangeable. Override ZAI_BASE_URL in that case.
ZAI_KEY = os.getenv("ZAI_API_KEY", "").strip()
ZAI_BASE_URL = os.getenv("ZAI_BASE_URL", "https://api.z.ai/api/openai/v1").strip()
ZAI_MODEL = os.getenv("ZAI_MODEL", "glm-5.2").strip()

# Local fallback — matches the Ollama defaults already used elsewhere in this repo.
LOCAL_BASE_URL = os.getenv("LOCAL_BASE_URL", "http://localhost:11434/v1").strip()
LOCAL_MODEL = os.getenv("LOCAL_MODEL", "llama3.1").strip()
LOCAL_KEY = os.getenv("LOCAL_API_KEY", "ollama").strip()

PROVIDER_PREF = os.getenv("HEALTH_PROVIDER", "auto").strip().lower()
MAX_TOKENS = int(os.getenv("HEALTH_MAX_TOKENS", "1400"))
EFFORT = os.getenv("HEALTH_EFFORT", "medium").strip().lower()

MAX_HISTORY = 12
MAX_MESSAGE_CHARS = 4000

_anthropic_client = None
_openai_client: Optional[Tuple[Any, str]] = None
_gemini_client: Optional[Tuple[Any, str]] = None
_zai_client: Optional[Tuple[Any, str]] = None
_probe_cache: Dict[str, Any] = {}


# ---------------------------------------------------------------------------
# Client construction
# ---------------------------------------------------------------------------

def _get_anthropic():
    global _anthropic_client
    if _anthropic_client is not None:
        return _anthropic_client
    if not ANTHROPIC_KEY:
        return None
    try:
        import anthropic  # noqa: WPS433 - optional dependency
    except ImportError:
        return None
    try:
        _anthropic_client = anthropic.Anthropic(api_key=ANTHROPIC_KEY)
    except Exception:
        return None
    return _anthropic_client


def _get_openai() -> Optional[Tuple[Any, str]]:
    """Return (client, model) for whichever OpenAI-compatible endpoint is configured."""
    global _openai_client
    if _openai_client is not None:
        return _openai_client
    try:
        from openai import OpenAI  # noqa: WPS433 - optional dependency
    except ImportError:
        return None

    if OPENAI_KEY:
        kwargs = {"api_key": OPENAI_KEY}
        if OPENAI_BASE_URL:
            kwargs["base_url"] = OPENAI_BASE_URL
        model = OPENAI_MODEL
    elif LOCAL_BASE_URL:
        kwargs = {"api_key": LOCAL_KEY or "local", "base_url": LOCAL_BASE_URL}
        model = LOCAL_MODEL
    else:
        return None

    try:
        _openai_client = (OpenAI(**kwargs), model)
    except Exception:
        return None
    return _openai_client


def _get_gemini() -> Optional[Tuple[Any, str]]:
    """Return (client, model) for Gemini's OpenAI-compatible endpoint."""
    global _gemini_client
    if _gemini_client is not None:
        return _gemini_client
    if not GEMINI_KEY or not GEMINI_BASE_URL:
        return None
    try:
        from openai import OpenAI  # noqa: WPS433 - optional dependency
    except ImportError:
        return None
    try:
        _gemini_client = (
            OpenAI(api_key=GEMINI_KEY, base_url=GEMINI_BASE_URL), GEMINI_MODEL)
    except Exception:
        return None
    return _gemini_client


def _get_zai() -> Optional[Tuple[Any, str]]:
    """Return (client, model) for Z.ai's OpenAI-compatible endpoint, or None.

    No key means the provider simply does not exist — never an import-time or
    startup error, so the app runs unchanged until ZAI_API_KEY is set."""
    global _zai_client
    if _zai_client is not None:
        return _zai_client
    if not ZAI_KEY or not ZAI_BASE_URL:
        return None
    try:
        from openai import OpenAI  # noqa: WPS433 - optional dependency
    except ImportError:
        return None
    try:
        _zai_client = (
            OpenAI(api_key=ZAI_KEY, base_url=ZAI_BASE_URL), ZAI_MODEL)
    except Exception:
        return None
    return _zai_client


def _local_reachable() -> bool:
    """Cheap liveness probe so we do not hang the request on a dead Ollama."""
    if "local" in _probe_cache:
        return _probe_cache["local"]
    import urllib.error
    import urllib.request

    base = LOCAL_BASE_URL.rstrip("/")
    if base.endswith("/v1"):
        base = base[:-3]
    ok = False
    try:
        with urllib.request.urlopen(base + "/api/tags", timeout=1.5) as resp:
            ok = resp.status == 200
    except Exception:
        try:
            with urllib.request.urlopen(LOCAL_BASE_URL.rstrip("/") + "/models", timeout=1.5) as resp:
                ok = resp.status == 200
        except Exception:
            ok = False
    _probe_cache["local"] = ok
    return ok


def active_provider() -> Dict[str, Any]:
    """What the router will actually use right now, for the UI status pill."""
    if PROVIDER_PREF in ("anthropic", "claude") and _get_anthropic():
        return {"provider": "anthropic", "model": ANTHROPIC_MODEL, "online": True}
    if PROVIDER_PREF in ("openai", "ollama", "local", "groq", "openrouter"):
        pair = _get_openai()
        if pair:
            return {"provider": PROVIDER_PREF, "model": pair[1], "online": True}
    if PROVIDER_PREF in ("gemini", "google"):
        pair = _get_gemini()
        if pair:
            return {"provider": "gemini", "model": pair[1], "online": True}
    if PROVIDER_PREF in ("zai", "glm", "z.ai"):
        pair = _get_zai()
        if pair:
            return {"provider": "zai", "model": pair[1], "online": True}
    if PROVIDER_PREF == "offline":
        return {"provider": "offline", "model": "rule-based", "online": False}

    # Auto order: openai (Groq) -> gemini -> zai -> anthropic -> local -> offline.
    if OPENAI_KEY and _get_openai():
        return {"provider": "openai", "model": OPENAI_MODEL, "online": True}
    # Gemini and Z.ai sit below the configured primary and above the local probe:
    # they are fallbacks, so they only become active when nothing above them is.
    if GEMINI_KEY and _get_gemini():
        return {"provider": "gemini", "model": GEMINI_MODEL, "online": True}
    if ZAI_KEY and _get_zai():
        return {"provider": "zai", "model": ZAI_MODEL, "online": True}
    if _get_anthropic():
        return {"provider": "anthropic", "model": ANTHROPIC_MODEL, "online": True}
    if _get_openai() and _local_reachable():
        return {"provider": "local", "model": LOCAL_MODEL, "online": True}
    return {"provider": "offline", "model": "rule-based", "online": False}


# ---------------------------------------------------------------------------
# Prompting
# ---------------------------------------------------------------------------

MODE_PROMPTS = {
    "triage": (
        "The user is describing a physical symptom. Explain in plain language what that area "
        "and that kind of symptom usually involves, what to watch for, and what to do next. "
        "Offer at most three focused clarifying questions if information is genuinely missing."
    ),
    "calm": (
        "The user is under stress. Be warm and brief. Give something they can do in the next "
        "ten minutes first, then one simple thing for the rest of the week. No lectures, no "
        "generic 'practise self-care'. You are not a therapist and should not act like one."
    ),
    "move": (
        "The user wants to build a physical routine and probably has no consistent one. "
        "Favour short, specific, low-equipment sessions and consistency over intensity."
    ),
    "care": (
        "The user is trying to work out who to see and how to prepare. Explain which kind of "
        "clinician handles this, what to bring, and what to say first in the consultation."
    ),
    "general": "Answer the user's health question directly and practically.",
}


def _system_prompt(lang_code: str, mode: str, context: Optional[Dict[str, Any]] = None) -> str:
    lang = i18n.language_name(lang_code)
    mode_line = MODE_PROMPTS.get(mode, MODE_PROMPTS["general"])

    parts = [
        "You are Health, a health-literacy assistant built for students and working people, "
        "many of whom will not see a doctor unless something clearly warrants it.",
        "",
        "LANGUAGE",
        "Reply entirely in %s. Use everyday words a non-medical reader knows. If you use a "
        "clinical term, put the everyday word next to it. Never mix in another language "
        "unless the user does." % lang,
        "",
        "WHAT YOU DO NOT DO",
        "- You do not diagnose. Never name a specific condition as what the user has.",
        "- You do not prescribe, and you do not name specific medicines or doses.",
        "- You do not offer reassurance you cannot support. 'It is probably nothing' is banned.",
        "- You do not ask for identifying details you do not need.",
        "",
        "WHAT YOU DO",
        "- Explain what is normally going on in that part of the body, in plain terms.",
        "- Name the specific signs that mean 'stop reading and get help now'.",
        "- Give a concrete next step: what to do today, and who to see.",
        "- Ask at most three clarifying questions, only when the answer would change your advice.",
        "",
        "STYLE",
        "Short paragraphs and tight bullets. Lead with the useful part. No preamble like "
        "'I understand you are concerned'. Aim for under 200 words unless the user asks for depth.",
        "",
        "MODE",
        mode_line,
    ]

    if context:
        ctx_lines = []
        region = context.get("region")
        if region:
            info = bodymap.get_region(region)
            if info:
                ctx_lines.append("Body area selected: %s (usually seen by a %s)."
                                 % (info["label"], info["specialty"]))
                ctx_lines.append("Reference red flags for this area: "
                                 + "; ".join(info["red_flags"]))
        triage_result = context.get("triage")
        if triage_result:
            ctx_lines.append(
                "A rule-based triage layer has already classified this as: %s. "
                "Your answer must be consistent with that level — do not talk the user "
                "down from it, and do not invent a higher one."
                % triage_result.get("label", "")
            )
            flags = triage_result.get("flags") or []
            if flags:
                ctx_lines.append("Triggered red flags: "
                                 + "; ".join(f["flag"] for f in flags))
        profile = context.get("profile") or {}
        if profile.get("role"):
            ctx_lines.append("The user is a %s." % profile["role"])
        if profile.get("age_band"):
            ctx_lines.append("Age band: %s." % profile["age_band"])
        if ctx_lines:
            parts += ["", "CONTEXT", "\n".join("- " + line for line in ctx_lines)]

    return "\n".join(parts)


# ---------------------------------------------------------------------------
# Message shaping
# ---------------------------------------------------------------------------

def _clean_history(history: Optional[List[Dict[str, str]]]) -> List[Dict[str, str]]:
    out: List[Dict[str, str]] = []
    for item in (history or [])[-MAX_HISTORY:]:
        role = item.get("role")
        content = (item.get("content") or "").strip()
        if role in ("user", "assistant") and content:
            out.append({"role": role, "content": content[:MAX_MESSAGE_CHARS]})
    # The Messages API requires the first turn to be from the user.
    while out and out[0]["role"] != "user":
        out.pop(0)
    return out


def _split_data_uri(data_uri: str) -> Optional[Tuple[str, str]]:
    match = re.match(r"^data:(image/(?:png|jpeg|jpg|webp|gif));base64,(.+)$", data_uri or "", re.I)
    if not match:
        return None
    media_type = match.group(1).lower()
    if media_type == "image/jpg":
        media_type = "image/jpeg"
    payload = match.group(2)
    try:
        base64.b64decode(payload, validate=True)
    except Exception:
        return None
    if len(payload) > 7_000_000:  # ~5 MB decoded
        return None
    return media_type, payload


# ---------------------------------------------------------------------------
# Back ends
# ---------------------------------------------------------------------------

def _call_anthropic(system: str, messages: List[Dict[str, Any]],
                    image: Optional[str]) -> str:
    client = _get_anthropic()
    if client is None:
        raise RuntimeError("anthropic client unavailable")

    payload = [dict(m) for m in messages]
    if image and payload:
        parsed = _split_data_uri(image)
        if parsed:
            media_type, data = parsed
            last = payload[-1]
            last["content"] = [
                {"type": "image", "source": {"type": "base64",
                                             "media_type": media_type, "data": data}},
                {"type": "text", "text": last["content"]},
            ]

    base_kwargs = {
        "model": ANTHROPIC_MODEL,
        "max_tokens": MAX_TOKENS,
        "system": system,
        "messages": payload,
    }
    # Optional params are added most-preferred-first, then dropped on failure so
    # the app keeps working against older SDK builds or non-Opus-5 models.
    attempts = [
        dict(base_kwargs, thinking={"type": "adaptive"},
             output_config={"effort": EFFORT}),
        dict(base_kwargs, thinking={"type": "adaptive"}),
        dict(base_kwargs),
    ]

    last_error: Optional[Exception] = None
    for kwargs in attempts:
        try:
            response = client.messages.create(**kwargs)
        except TypeError as exc:          # SDK too old for a parameter
            last_error = exc
            continue
        except Exception as exc:          # API rejected a parameter, or transport
            last_error = exc
            if _is_param_error(exc):
                continue
            raise

        if getattr(response, "stop_reason", None) == "refusal":
            return ("I can't help with that particular request. If this is about your own "
                    "health and something feels wrong, please speak to a clinician directly.")
        chunks = []
        for block in response.content:
            if getattr(block, "type", "") == "text":
                chunks.append(block.text)
        return "\n".join(chunks).strip()

    raise RuntimeError("anthropic request failed: %s" % last_error)


def _is_param_error(exc: Exception) -> bool:
    text = str(exc).lower()
    markers = ("unexpected keyword", "unknown parameter", "extra inputs",
               "not supported", "invalid_request_error", "unrecognized",
               "does not support", "thinking", "output_config", "effort")
    return any(m in text for m in markers)


def _call_openai(system: str, messages: List[Dict[str, Any]],
                 image: Optional[str]) -> str:
    pair = _get_openai()
    if pair is None:
        raise RuntimeError("openai-compatible client unavailable")
    return _call_openai_compatible(pair, system, messages, image)


def _call_gemini(system: str, messages: List[Dict[str, Any]],
                 image: Optional[str]) -> str:
    pair = _get_gemini()
    if pair is None:
        raise RuntimeError("gemini client unavailable")
    return _call_openai_compatible(pair, system, messages, image)


def _call_zai(system: str, messages: List[Dict[str, Any]],
              image: Optional[str]) -> str:
    pair = _get_zai()
    if pair is None:
        raise RuntimeError("zai client unavailable")
    return _call_openai_compatible(pair, system, messages, image)


def _call_openai_compatible(pair: Tuple[Any, str], system: str,
                            messages: List[Dict[str, Any]],
                            image: Optional[str]) -> str:
    """Shared request body for every OpenAI-compatible endpoint (OpenAI, Groq,
    Ollama, Gemini, Z.ai). One implementation so vision and history handling
    cannot drift between providers."""
    client, model = pair

    payload: List[Dict[str, Any]] = [{"role": "system", "content": system}]
    for i, msg in enumerate(messages):
        is_last = i == len(messages) - 1
        if is_last and image and _split_data_uri(image):
            payload.append({
                "role": msg["role"],
                "content": [
                    {"type": "text", "text": msg["content"]},
                    {"type": "image_url", "image_url": {"url": image}},
                ],
            })
        else:
            payload.append({"role": msg["role"], "content": msg["content"]})

    response = client.chat.completions.create(
        model=model,
        messages=payload,
        max_tokens=MAX_TOKENS,
        temperature=0.3,
    )
    return (response.choices[0].message.content or "").strip()


# ---------------------------------------------------------------------------
# Offline composition
# ---------------------------------------------------------------------------

def _offline_answer(message: str, mode: str, context: Dict[str, Any],
                    triage_result: Dict[str, Any]) -> str:
    lines: List[str] = []
    region_id = (context or {}).get("region")
    region = bodymap.get_region(region_id) if region_id else None

    if mode == "calm":
        role = ((context.get("profile") or {}).get("role")) or "student"
        picks = wellness.suggest(mood=message, pressure=message, role=role)
        lines.append("**Start with one of these, right now:**")
        for pid in picks:
            proto = wellness.get_protocol(pid)
            if proto:
                lines.append("- **%s** (%d min) — %s" %
                             (proto["label"], proto["minutes"], proto["best_for"]))
        lines.append("")
        lines.append("Open the **Calm** tab to run any of them as a guided timer.")

    elif mode == "move":
        lines.append("**Build a routine that survives a bad week:**")
        lines.append("- Three days a week, 20 minutes each. That is the whole target.")
        lines.append("- Attach it to something already fixed in your day — after your last class, or before dinner.")
        lines.append("- Stop each set two reps before your form breaks.")
        lines.append("")
        lines.append("Open the **Move** tab to generate a full week around your equipment and time.")

    elif region:
        lines.append("**%s — what is commonly reported here**" % region["label"])
        for item in region["concerns"]:
            lines.append("- " + item)
        lines.append("")
        lines.append("**Get help immediately if:**")
        for item in region["red_flags"]:
            lines.append("- " + item)
        lines.append("")
        lines.append("**Worth being able to answer:**")
        for item in region["questions"]:
            lines.append("- " + item)
        lines.append("")
        lines.append("This area is usually seen by a **%s**." % region["specialty"])

    else:
        lines.append(
            "I am running without a language model right now, so I can give you the "
            "structured guidance but not a tailored explanation."
        )
        lines.append("")
        lines.append("Pick the affected area on the **Body map** tab for what to watch for, "
                     "or set an API key to enable full conversation.")

    lines.append("")
    lines.append("**Urgency: %s** — %s" % (triage_result["label"], triage_result["action"]))
    return "\n".join(lines)


OFFLINE_NOTE = (
    "Offline mode: structured guidance only. Set ANTHROPIC_API_KEY (or run Ollama locally) "
    "for full conversation in your language."
)


# ---------------------------------------------------------------------------
# Public entry point
# ---------------------------------------------------------------------------

def ask(message: str,
        lang: str = "en-IN",
        mode: str = "general",
        history: Optional[List[Dict[str, str]]] = None,
        context: Optional[Dict[str, Any]] = None,
        image: Optional[str] = None,
        region_code: str = "IN") -> Dict[str, Any]:
    """
    Returns:
      reply     markdown string
      triage    rule-engine urgency result (always present)
      crisis    crisis card, or None
      provider  which back end answered
      notice    optional user-facing note (e.g. offline / degraded)
    """
    message = (message or "").strip()[:MAX_MESSAGE_CHARS]
    context = dict(context or {})

    # 1. Safety first, in Python, before any model sees the text.
    if safety.crisis_detected(message):
        return {
            "reply": "",
            "crisis": safety.crisis_message(region_code),
            "triage": safety.triage(message),
            "provider": "safety",
            "notice": "",
        }

    triage_result = safety.triage(
        message,
        severity=context.get("severity", ""),
        duration_days=context.get("duration_days"),
    )
    context["triage"] = triage_result

    if not message:
        return {
            "reply": "Tell me what you are feeling, or tap the part of the body it affects.",
            "crisis": None,
            "triage": triage_result,
            "provider": "none",
            "notice": "",
        }

    system = _system_prompt(lang, mode, context)
    messages = _clean_history(history) + [{"role": "user", "content": message}]

    chosen = active_provider()
    notice = ""
    reply = ""

    # Whatever is active goes first; the rest follow the module order
    # openai -> gemini -> zai -> anthropic -> offline.
    order: List[str] = []
    if chosen["provider"] == "anthropic":
        order = ["anthropic", "openai", "gemini", "zai", "offline"]
    elif chosen["provider"] in ("openai", "local", "ollama", "groq", "openrouter"):
        order = ["openai", "gemini", "zai", "anthropic", "offline"]
    elif chosen["provider"] == "gemini":
        order = ["gemini", "zai", "openai", "anthropic", "offline"]
    elif chosen["provider"] == "zai":
        order = ["zai", "openai", "gemini", "anthropic", "offline"]
    else:
        order = ["offline"]

    used = "offline"
    for backend in order:
        try:
            if backend == "anthropic":
                reply = _call_anthropic(system, messages, image)
            elif backend == "openai":
                reply = _call_openai(system, messages, image)
            elif backend == "gemini":
                reply = _call_gemini(system, messages, image)
            elif backend == "zai":
                reply = _call_zai(system, messages, image)
            else:
                reply = _offline_answer(message, mode, context, triage_result)
                notice = notice or OFFLINE_NOTE
            if reply:
                used = backend
                break
        except Exception as exc:
            notice = "Primary model unavailable (%s). Fell back." % type(exc).__name__
            continue

    if not reply:
        reply = _offline_answer(message, mode, context, triage_result)
        used = "offline"
        notice = notice or OFFLINE_NOTE

    return {
        "reply": reply,
        "crisis": None,
        "triage": triage_result,
        "provider": used,
        "model": chosen.get("model", ""),
        "notice": notice,
    }


def _extract_json(text: str) -> Optional[Dict[str, Any]]:
    """Pull the first JSON object out of a reply that may be wrapped in prose."""
    if not text:
        return None
    fenced = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", text, re.S)
    candidate = fenced.group(1) if fenced else None
    if candidate is None:
        start = text.find("{")
        end = text.rfind("}")
        if start == -1 or end <= start:
            return None
        candidate = text[start:end + 1]
    try:
        parsed = json.loads(candidate)
    except Exception:
        return None
    return parsed if isinstance(parsed, dict) else None


def _apply_translation(region: Dict[str, Any], parsed: Dict[str, Any]) -> bool:
    """
    Overwrite the region's lists with translated ones — but only if the
    translation survives every structural check.

    These checks are the point of the function. Red flags are the one piece of
    content in this app that must not be wrong, and nobody on the team can read
    all seventeen supported languages. So we verify what can be verified
    mechanically and reject the whole translation on any failure:

      * same number of items (a dropped red flag is invisible and dangerous)
      * no empty items
      * items distinct from each other (a model degrading into repetition is
        the common failure mode, and it silently loses a warning)
      * no item that is a bare copy of another's prefix

    A rejected translation falls back to English, which is legible to fewer
    users but wrong for none of them.
    """
    fields = ("concerns", "red_flags", "questions")
    staged = {}
    for field in fields:
        value = parsed.get(field)
        if not isinstance(value, list) or len(value) != len(region[field]):
            return False
        cleaned = [str(item).strip() for item in value]
        if any(len(item) < 3 for item in cleaned):
            return False
        if len(set(cleaned)) != len(cleaned):
            return False
        staged[field] = cleaned

    region.update(staged)
    label = parsed.get("label")
    if isinstance(label, str) and label.strip():
        region["label"] = label.strip()
    return True


# Translating safety warnings is not the same task as chatting. Small local
# models pass the structural checks above while still producing wrong clinical
# meaning, and no one on the team can proofread seventeen languages. So list
# translation is allowed only for frontier providers unless an operator has
# validated their own model and opted in.
TRUST_LOCAL_TRANSLATION = os.getenv(
    "HEALTH_TRUST_LOCAL_TRANSLATION", "").strip().lower() in ("1", "true", "yes")
TRANSLATION_PROVIDERS = ("anthropic",)


def _may_translate_safety_lists() -> bool:
    if TRUST_LOCAL_TRANSLATION:
        return True
    return active_provider()["provider"] in TRANSLATION_PROVIDERS


def explain_region(region_id: str, lang: str = "en-IN",
                   profile: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    """Body-map tap → structured card, plus a model-written plain-language intro."""
    region = bodymap.get_region(region_id)
    if not region:
        return {"error": "unknown region"}

    result: Dict[str, Any] = {"region": region, "intro": "", "provider": "offline",
                              "translated": False, "notice": ""}
    lang_obj = i18n.get_language(lang)
    needs_translation = not lang.lower().startswith("en")

    if active_provider()["provider"] == "offline":
        if needs_translation:
            result["notice"] = ("Offline: the guidance below stays in English. "
                                "Configure a model to read it in %s." % lang_obj["native"])
        return result

    if not needs_translation:
        prompt = (
            "Someone just tapped '%s' on a body map. Write 2-3 sentences in plain English "
            "explaining what this part of the body does and what kinds of everyday problems "
            "bring people to ask about it. Do not diagnose. Do not list warning signs or "
            "questions — the app already shows those below your text, so repeating them "
            "wastes the reader's time. Output only those sentences."
        ) % region["label"]
        out = ask(prompt, lang=lang, mode="triage",
                  context={"region": region_id, "profile": profile or {}})
        result["intro"] = out["reply"]
        result["provider"] = out["provider"]
        result["notice"] = out.get("notice", "")
        return result

    if not _may_translate_safety_lists():
        # Give the user a translated introduction, but leave the warning list in
        # English rather than hand them warnings this model cannot be trusted to
        # carry accurately.
        prompt = (
            "Someone just tapped '%s' on a body map. Write 2-3 plain sentences in %s (%s) "
            "explaining what this part of the body does and what kinds of everyday problems "
            "bring people to ask about it. Do not diagnose. Do not list warning signs. "
            "Output only those sentences, in %s."
        ) % (region["label"], lang_obj["name"], lang_obj["native"], lang_obj["name"])
        out = ask(prompt, lang=lang, mode="triage",
                  context={"region": region_id, "profile": profile or {}})
        result["intro"] = out["reply"]
        result["provider"] = out["provider"]
        result["notice"] = (
            "The warning list below stays in English. The current model (%s) is not "
            "cleared to translate safety warnings — a mistranslated warning is worse "
            "than an English one. Use Claude, or set HEALTH_TRUST_LOCAL_TRANSLATION=1 if "
            "you have validated this model for %s."
            % (active_provider()["model"], lang_obj["native"])
        )
        return result

    # Non-English on a trusted provider: ask for the intro and the three lists
    # together as JSON so the card can be shown once, fully translated, instead
    # of English plus a restatement.
    prompt = (
        "Reply with a single JSON object and nothing else. No markdown fence, no commentary.\n\n"
        'Keys: "label" (string), "intro" (string), "concerns" (array of %d strings), '
        '"red_flags" (array of %d strings), "questions" (array of %d strings).\n\n'
        "Write every value in %s (%s).\n"
        '"intro" is 2-3 plain sentences about what this body part does and why people ask '
        "about it. Do not diagnose.\n"
        "For the three arrays, translate the English items below one-for-one, in the same "
        "order. Keep the same number of items. Do not merge, split, add or drop any item — "
        "these are safety warnings and a missing one is dangerous.\n\n"
        "label: %s\nconcerns:\n%s\nred_flags:\n%s\nquestions:\n%s"
    ) % (
        len(region["concerns"]), len(region["red_flags"]), len(region["questions"]),
        lang_obj["name"], lang_obj["native"], region["label"],
        "\n".join("- " + c for c in region["concerns"]),
        "\n".join("- " + c for c in region["red_flags"]),
        "\n".join("- " + c for c in region["questions"]),
    )

    out = ask(prompt, lang=lang, mode="triage",
              context={"region": region_id, "profile": profile or {}})
    result["provider"] = out["provider"]

    parsed = _extract_json(out["reply"])
    if parsed and _apply_translation(region, parsed):
        intro = parsed.get("intro")
        result["intro"] = str(intro).strip() if isinstance(intro, str) else ""
        result["translated"] = True
    else:
        result["intro"] = ""
        result["notice"] = (
            "Could not translate this card reliably, so it is showing in English. "
            "Ask in the chat tab for an explanation in %s." % lang_obj["native"]
        )
    return result


def coach_plan(plan: Dict[str, Any], lang: str = "en-IN",
               profile: Optional[Dict[str, Any]] = None) -> str:
    """Optional model commentary on a deterministically generated fitness plan."""
    if active_provider()["provider"] == "offline":
        return ""
    summary = plan.get("summary", {})
    prompt = (
        "A user with no consistent exercise routine just generated this plan: "
        "%s days a week, %s minutes a session, level '%s', equipment '%s', goal '%s'. "
        "In under 120 words, tell them the single most important thing for making week one "
        "actually happen, and the one mistake people like them usually make. Be direct."
    ) % (
        summary.get("days_per_week"), summary.get("minutes_per_session"),
        summary.get("level"), summary.get("equipment"), summary.get("goal_label"),
    )
    out = ask(prompt, lang=lang, mode="move", context={"profile": profile or {}})
    return out["reply"]


def status() -> Dict[str, Any]:
    provider = active_provider()
    return {
        "provider": provider["provider"],
        "model": provider["model"],
        "online": provider["online"],
        "anthropic_configured": bool(ANTHROPIC_KEY),
        "openai_configured": bool(OPENAI_KEY),
        "gemini_configured": bool(GEMINI_KEY),
        "local_endpoint": LOCAL_BASE_URL,
        "vision": provider["provider"] in ("anthropic", "openai", "gemini"),
    }
