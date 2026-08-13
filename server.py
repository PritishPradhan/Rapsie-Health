#!/usr/bin/env python3
"""
Health server.

Standard library only — no Flask, no FastAPI, no build step. Runs on the
Python 3.9 that ships with macOS. `pip install anthropic` unlocks Claude;
without it the app still runs in offline mode.

    python3 server.py            # http://127.0.0.1:8770
    python3 server.py --port 9000 --host 0.0.0.0

Binds to localhost by default. Accounts are local: passwords are hashed with
PBKDF2 and every personal endpoint is scoped to the signed-in user. Emergency
numbers, triage and the crisis path stay public and unthrottled by design.
Do not expose this to a network you do not control.
"""

import argparse
import base64
import hashlib
import json
import logging
import mimetypes
import os
import posixpath
import secrets
import sys
import threading
import time
import traceback
import urllib.parse
from collections import defaultdict, deque
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from logging.handlers import RotatingFileHandler
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional, Tuple

BASE_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(BASE_DIR))

try:
    from dotenv import load_dotenv  # optional
    load_dotenv(BASE_DIR / ".env")
    load_dotenv(BASE_DIR.parent / ".env")
except ImportError:
    pass

import bodymap          # noqa: E402
import brain            # noqa: E402
import care             # noqa: E402
import fitness          # noqa: E402
import i18n             # noqa: E402
import safety           # noqa: E402
import store            # noqa: E402
import wellness         # noqa: E402

STATIC_DIR = BASE_DIR / "static"
MAX_BODY = 8 * 1024 * 1024  # 8 MB, enough for one base64 photo

# ---------------------------------------------------------------------------
# Observability
#
# What is logged: method, path, status, duration, and a short request id.
#
# What is deliberately NOT logged, on a health app, ever: query strings (they
# carry profile_id), request or response bodies (symptom text, names, emails),
# the Cookie header (a logged session token is a logged credential), and the
# client IP unless explicitly switched on. A log file that quietly accumulates
# "usr_ab12 reported crushing chest pain" is a second copy of the medical record
# with none of its protections — the path alone tells you what was used without
# telling you who or what about.
#
# The file is rotated and lives under logs/, which .gitignore excludes.
# ---------------------------------------------------------------------------

LOG_DIR = Path(os.getenv("HEALTH_LOG_DIR", str(BASE_DIR / "logs")))
LOG_FILE = LOG_DIR / "health.log"
LOG_MAX_BYTES = int(os.getenv("HEALTH_LOG_MAX_BYTES", str(2 * 1024 * 1024)))
LOG_BACKUPS = int(os.getenv("HEALTH_LOG_BACKUPS", "5"))
LOG_CLIENT_IP = os.getenv("HEALTH_LOG_CLIENT_IP", "").strip().lower() in ("1", "true", "yes")

log = logging.getLogger("health")


def _setup_logging() -> None:
    log.setLevel(getattr(logging, os.getenv("HEALTH_LOG_LEVEL", "INFO").upper(), logging.INFO))
    log.propagate = False
    if log.handlers:
        return
    fmt = logging.Formatter("%(asctime)s %(levelname)s %(message)s")
    try:
        LOG_DIR.mkdir(parents=True, exist_ok=True)
        os.chmod(LOG_DIR, 0o700)
        fh = RotatingFileHandler(
            str(LOG_FILE), maxBytes=LOG_MAX_BYTES, backupCount=LOG_BACKUPS,
            encoding="utf-8")
        fh.setFormatter(fmt)
        log.addHandler(fh)
        try:
            os.chmod(LOG_FILE, 0o600)
        except OSError:
            pass
    except Exception:
        pass                      # unwritable log directory must not stop boot
    if os.getenv("HEALTH_VERBOSE"):
        sh = logging.StreamHandler(sys.stderr)
        sh.setFormatter(fmt)
        log.addHandler(sh)

# Hostnames this server will answer to. Anything else is a rebinding attempt.
# main() adds the value of --host when it is not a loopback address, so a
# deliberate LAN bind still works; a hostile domain resolving to 127.0.0.1
# does not. Extend with HEALTH_ALLOWED_HOSTS=a.example,b.example if you front
# this with a reverse proxy.
ALLOWED_HOSTS = {"localhost", "127.0.0.1", "::1", "[::1]", ""}
ALLOWED_HOSTS.update(
    h.strip().lower()
    for h in os.getenv("HEALTH_ALLOWED_HOSTS", "").split(",")
    if h.strip()
)

# Same-origin everything, with the two exceptions this app actually needs:
# data: images (the camera/photo attachment is passed to the model as a data
# URI) and the Google Maps embed in the Care tab. script-src stays strict —
# there are no inline <script> blocks, so 'unsafe-inline' is not needed and
# leaving it out is what makes this policy worth having. style-src does keep
# 'unsafe-inline': there is an inline <style> block, style="" attributes, and
# app.js sets .style.* at runtime, so removing it would be a rewrite, and
# injected CSS is a far smaller prize than injected script.
CSP = (
    "default-src 'self'; "
    "script-src 'self'; "
    "style-src 'self' 'unsafe-inline'; "
    "img-src 'self' data:; "
    "font-src 'self'; "
    "connect-src 'self'; "
    "frame-src https://www.google.com; "
    "form-action 'self'; "
    "base-uri 'self'; "
    "object-src 'none'; "
    "frame-ancestors 'none'"
)


# ---------------------------------------------------------------------------
# Request body schemas
#
# Checked before a handler runs. The previous behaviour was to coerce: store.py
# does .strip()[:60], so a 5,000-character name became a silent 60-character one
# with an HTTP 200, and a name that arrived as a dict blew up on .strip() deep in
# the store and surfaced as a 500 with a traceback in the log. Both are now a 400
# naming the field.
#
# Length limits are set to store.py's existing truncation points exactly, so
# nothing that used to round-trip intact starts failing — only input that would
# have been silently altered. Free-text chat matches brain.MAX_MESSAGE_CHARS for
# the same reason. Fields not listed are passed through untouched; this rejects
# what it knows about rather than pretending to be a whitelist it is not.
# ---------------------------------------------------------------------------

_STR, _INT, _BOOL, _LIST, _DICT = "str", "int", "bool", "list", "dict"

BODY_SCHEMAS: Dict[Tuple[str, str], Dict[str, Tuple[str, Optional[int]]]] = {
    ("POST", "/api/auth/signup"): {"email": (_STR, 254), "password": (_STR, 200)},
    ("POST", "/api/auth/login"): {"email": (_STR, 254), "password": (_STR, 200)},
    ("POST", "/api/auth/oauth/start"): {"provider": (_STR, 20)},
    ("POST", "/api/profile"): {
        "id": (_STR, 40), "name": (_STR, 60), "role": (_STR, 20),
        "age_band": (_STR, 20), "language": (_STR, 12), "city": (_STR, 60),
        "relation": (_STR, 12),
    },
    ("POST", "/api/profile/delete"): {"profile_id": (_STR, 40)},
    ("POST", "/api/profile/restore"): {"profile_id": (_STR, 40)},
    ("POST", "/api/profile/purge"): {"profile_id": (_STR, 40)},
    ("POST", "/api/profile/pin"): {
        "profile_id": (_STR, 40), "pin": (_STR, 6), "current_pin": (_STR, 6),
    },
    ("POST", "/api/profile/unlock"): {"profile_id": (_STR, 40), "pin": (_STR, 6)},
    ("POST", "/api/chat"): {
        "message": (_STR, 4000), "lang": (_STR, 12), "mode": (_STR, 20),
        "profile_id": (_STR, 40), "region": (_STR, 60), "severity": (_STR, 20),
        "history": (_LIST, 100), "image": (_STR, 8_000_000),
        "duration_days": (_INT, None),
    },
    ("POST", "/api/region"): {
        "region": (_STR, 60), "lang": (_STR, 12),
        "profile_id": (_STR, 40), "translate": (_BOOL, None),
    },
    ("POST", "/api/triage"): {
        "text": (_STR, 4000), "severity": (_STR, 20), "duration_days": (_INT, None),
    },
    ("POST", "/api/wellness/suggest"): {
        "mood": (_STR, 60), "pressure": (_STR, 60), "lang": (_STR, 12),
        "profile_id": (_STR, 40),
    },
    ("POST", "/api/fitness/plan"): {
        "profile_id": (_STR, 40), "lang": (_STR, 12), "equipment": (_STR, 20),
        "limits": (_LIST, 40), "days": (_INT, None), "minutes": (_INT, None),
    },
    ("POST", "/api/care/book"): {
        "profile_id": (_STR, 40), "provider_id": (_STR, 60),
        "slot": (_STR, 40), "reason": (_STR, 500),
    },
    ("POST", "/api/care/cancel"): {"appointment_id": (_STR, 40)},
    ("POST", "/api/log"): {
        "profile_id": (_STR, 40), "kind": (_STR, 20), "region": (_STR, 60),
        "summary": (_STR, 400), "severity": (_STR, 20), "detail": (_STR, 4000),
    },
    ("POST", "/api/log/delete"): {"entry_id": (_STR, 40)},
}

_PY_TYPES = {
    _STR: str, _INT: int, _BOOL: bool, _LIST: list, _DICT: dict,
}


def validate_body(method: str, path: str, body: Dict[str, Any]) -> None:
    """Reject on type or length mismatch. Raises ApiError(400)."""
    schema = BODY_SCHEMAS.get((method, path))
    if not schema:
        return
    for field, (kind, limit) in schema.items():
        if field not in body or body[field] is None:
            continue
        value = body[field]
        expected = _PY_TYPES[kind]
        # bool is a subclass of int in Python; an int field must not accept True.
        if kind == _INT and isinstance(value, bool):
            raise ApiError("Field '%s' must be a number." % field, 400)
        if not isinstance(value, expected):
            raise ApiError(
                "Field '%s' must be a %s." % (field, kind), 400)
        if limit is not None and len(value) > limit:
            raise ApiError(
                "Field '%s' exceeds the maximum of %d." % (field, limit), 400)


# ---------------------------------------------------------------------------
# Rate limiting
#
# Sliding window per client IP, per endpoint class. Thresholds come from the
# environment so nothing is baked in.
#
# Two safety carve-outs, both deliberate: /api/emergency (the SOS number card)
# and /api/triage (the red-flag engine, pure Python, no model call) are never
# throttled. Someone hitting SOS repeatedly because they are panicking must not
# be met with a 429. /api/chat *is* limited because it spends money on a model
# call, but the ceiling is set far above what a distressed human types.
# ---------------------------------------------------------------------------

RL_ENABLED = os.getenv("HEALTH_RATE_LIMIT", "1").strip().lower() not in ("0", "false", "no")
RL_WINDOW = int(os.getenv("HEALTH_RL_WINDOW", "60"))
RL_LIMITS = {
    "auth": int(os.getenv("HEALTH_RL_AUTH", "10")),     # credential endpoints
    "model": int(os.getenv("HEALTH_RL_MODEL", "20")),   # calls a paid model
    "write": int(os.getenv("HEALTH_RL_WRITE", "60")),   # mutates the database
    "read": int(os.getenv("HEALTH_RL_READ", "240")),    # cheap local reads
}
# /api/health joins the exempt set: a monitor polling it must never be the
# reason the app looks unhealthy.
RL_EXEMPT = {"/api/emergency", "/api/triage", "/api/health"}
# /api/care/providers joins these not because it costs us money but because it
# can reach out to Overpass, a free community service — 20/min is the polite
# ceiling, and far more than a person tapping "Find care" will ever need.
RL_MODEL_PATHS = {"/api/chat", "/api/region", "/api/wellness/suggest",
                  "/api/care/providers"}
# Login and signup get their own, much tighter budget. A password guess costs
# the attacker one request and costs us a 250ms PBKDF2 verification, so the
# generic write limit would allow both a feasible brute force and a cheap CPU
# drain. Logout is not here: it is idempotent and locking someone out of
# signing out is worse than the traffic it saves.
# A 4-digit PIN is 10,000 guesses, which is minutes of unthrottled scripting.
# The unlock endpoint shares the credential budget for exactly that reason; it
# is the only thing standing between a guess and a family member's health log.
RL_AUTH_PATHS = {"/api/auth/guest", "/api/auth/login", "/api/auth/signup",
                 "/api/auth/oauth/start", "/api/auth/oauth/callback",
                 "/api/profile/unlock", "/api/profile/pin"}

_rl_hits: Dict[Tuple[str, str], deque] = defaultdict(deque)
_rl_lock = threading.Lock()


def _rate_class(method: str, path: str) -> Optional[str]:
    if not RL_ENABLED or path in RL_EXEMPT or not path.startswith("/api"):
        return None
    if path in RL_AUTH_PATHS:
        return "auth"
    if path in RL_MODEL_PATHS:
        return "model"
    return "write" if method == "POST" else "read"


def rate_limit_retry_after(client: str, method: str, path: str) -> Optional[int]:
    """Return seconds to wait if this request should be refused, else None."""
    cls = _rate_class(method, path)
    if cls is None:
        return None
    limit = RL_LIMITS[cls]
    now = time.monotonic()
    with _rl_lock:
        hits = _rl_hits[(client, cls)]
        while hits and now - hits[0] > RL_WINDOW:
            hits.popleft()
        if len(hits) >= limit:
            return max(1, int(RL_WINDOW - (now - hits[0])) + 1)
        hits.append(now)
    return None


class ApiError(Exception):
    def __init__(self, message: str, status: int = 400):
        super().__init__(message)
        self.message = message
        self.status = status


# ---------------------------------------------------------------------------
# Handlers
# ---------------------------------------------------------------------------

# ---------------------------------------------------------------------------
# Authentication and row-level scoping
#
# The signed-in user is held in a thread-local rather than threaded through all
# 21 handler signatures. ThreadingHTTPServer gives one thread per request, so
# the value cannot leak between callers; _dispatch sets it and always clears it.
#
# Everything personal goes through require_profile(), which is the only place
# row-level ownership is decided. It answers 404 rather than 403 on a profile
# owned by someone else, so the status code cannot be used to discover which
# profile ids exist.
# ---------------------------------------------------------------------------

SESSION_COOKIE = "health_session"
_CTX = threading.local()

# Reference data, safety endpoints and the auth routes themselves stay open.
# /api/chat is deliberately open: it is the crisis path, and a helpline must
# never sit behind a sign-in. Unauthenticated chat simply carries no profile.
PUBLIC_PATHS = {
    "/api/bootstrap", "/api/ui", "/api/emergency", "/api/triage", "/api/region",
    "/api/wellness", "/api/care/providers", "/api/chat",
    "/api/auth/guest", "/api/auth/signup", "/api/auth/login", "/api/auth/logout", "/api/auth/me",
    "/api/auth/oauth/start", "/api/auth/oauth/callback",
    "/api/health",
}


def current_user() -> Optional[Dict[str, Any]]:
    return getattr(_CTX, "user", None)


def require_user() -> Dict[str, Any]:
    user = current_user()
    if not user:
        raise ApiError("Sign in to continue.", 401)
    return user


def require_profile(profile_id: str) -> str:
    """The row-level gate. Returns the id only if the signed-in user owns it
    and — for a PIN-protected family member — has unlocked it this session."""
    user = require_user()
    pid = (profile_id or "").strip()
    if not pid or not store.owns_profile(user["id"], pid):
        raise ApiError("Profile not found.", 404)
    if not profile_unlocked(pid):
        raise ApiError("This profile is locked. Enter its PIN to open it.", 423)
    return pid


# ---------------------------------------------------------------------------
# Profile PIN unlocks
#
# Keyed by (session token, profile id) and held in memory only, which is what
# makes an unlock session-scoped: signing out drops the token's entries, and a
# restart drops all of them. Nothing about an unlock is written to disk, so a
# stolen database reveals which profiles have a PIN but never which were open.
#
# A locked profile is refused with 423, not 404: the family already knows the
# member exists — pretending otherwise would just make the app look broken.
# ---------------------------------------------------------------------------

_UNLOCKED: set = set()
_unlock_lock = threading.Lock()


def profile_unlocked(profile_id: str) -> bool:
    """True when the profile has no PIN, or this session has already entered it."""
    user = current_user()
    if not user or not profile_id:
        return False
    if not store.profile_pin_set(profile_id, user["id"]):
        return True
    with _unlock_lock:
        return (getattr(_CTX, "token", "") or "", profile_id) in _UNLOCKED


def _valid_email(value: str) -> bool:
    value = (value or "").strip()
    return 2 < len(value) <= 254 and value.count("@") == 1 and "." in value.split("@")[1]


def _auth_user(user: Dict[str, Any]) -> Dict[str, Any]:
    """The browser only needs an auth mode and an email for email accounts.
    Guest identities are deliberately opaque: exposing their generated local
    address would make it look like a real account identifier."""
    kind = user.get("kind", "email")
    return {
        "kind": kind,
        "email": user.get("email", "") if kind == "email" else "",
    }


# ---------------------------------------------------------------------------
# Third-party sign-in — scaffold only
#
# What exists: provider discovery, and a start endpoint that builds a real
# authorization URL with state + PKCE when credentials are configured.
#
# What does NOT exist, deliberately: the callback. It answers 501 and can never
# mint a session. A half-finished OAuth callback that trusts whatever comes back
# from the redirect is not a smaller feature than a finished one — it is an
# authentication bypass, and on this app it would hand over a family's health
# log. Until the code exchange and ID-token verification are written, there is
# no third-party path to a session at all.
#
# Environment variables, both required per provider before its button lights up.
# The secret is part of the test because a client id alone cannot complete a
# code exchange; enabling on the id alone lights a button that always dead-ends:
#
#   HEALTH_GOOGLE_CLIENT_ID / HEALTH_GOOGLE_CLIENT_SECRET
#   HEALTH_APPLE_CLIENT_ID  / HEALTH_APPLE_CLIENT_SECRET
#   HEALTH_RAPSIE_CLIENT_ID / HEALTH_RAPSIE_CLIENT_SECRET
#   HEALTH_RAPSIE_AUTH_URL  / HEALTH_RAPSIE_TOKEN_URL   (no public issuer yet)
#   HEALTH_OAUTH_REDIRECT_BASE  — public origin, e.g. https://health.example.com
#
# The redirect_uri is built here from REDIRECT_BASE plus a fixed path and is
# never read from the request. That is the whole open-redirect defence: there is
# no caller-supplied URL anywhere in this flow to poison.
# ---------------------------------------------------------------------------

OAUTH_REDIRECT_PATH = "/api/auth/oauth/callback"

_OAUTH_PROVIDERS: Dict[str, Dict[str, str]] = {
    "google": {
        "env": "HEALTH_GOOGLE",
        "label_key": "login_google",
        "authorize": "https://accounts.google.com/o/oauth2/v2/auth",
        "scope": "openid email",
    },
    "apple": {
        "env": "HEALTH_APPLE",
        "label_key": "login_apple",
        "authorize": "https://appleid.apple.com/auth/authorize",
        "scope": "openid email",
    },
    "rapsie": {
        "env": "HEALTH_RAPSIE",
        "label_key": "login_rapsie",
        "authorize": os.getenv("HEALTH_RAPSIE_AUTH_URL", "").strip(),
        "scope": "openid email",
    },
}


def _oauth_redirect_base() -> str:
    """The public origin, or "" if it is missing or not a plain http(s) origin.

    Validated rather than trusted: a stray value in the environment is the one
    way a redirect could still end up somewhere unintended, given that no
    caller-supplied URL is read anywhere in this flow. Resolved once at import,
    like every other env var in this file — and so a misconfiguration is one log
    line at boot rather than three on every bootstrap request."""
    base = os.getenv("HEALTH_OAUTH_REDIRECT_BASE", "").strip().rstrip("/")
    if not base:
        return ""
    parts = urllib.parse.urlsplit(base)
    if parts.scheme not in ("http", "https") or not parts.netloc:
        log.warning("HEALTH_OAUTH_REDIRECT_BASE is not a valid http(s) origin; "
                    "third-party sign-in stays disabled")
        return ""
    return base


OAUTH_REDIRECT_BASE = _oauth_redirect_base()


def _oauth_config(provider: str) -> Optional[Dict[str, str]]:
    """Credentials for `provider`, or None when it is not fully configured."""
    spec = _OAUTH_PROVIDERS.get(provider)
    if not spec:
        return None
    client_id = os.getenv(spec["env"] + "_CLIENT_ID", "").strip()
    secret = os.getenv(spec["env"] + "_CLIENT_SECRET", "").strip()
    base = OAUTH_REDIRECT_BASE
    if not (client_id and secret and base and spec["authorize"]):
        return None
    return {
        "client_id": client_id,
        "authorize": spec["authorize"],
        "scope": spec["scope"],
        "redirect_uri": base + OAUTH_REDIRECT_PATH,
    }


def auth_providers() -> List[Dict[str, Any]]:
    """What the login screen renders. Never leaks a client id or secret — only
    whether each button should be live."""
    return [
        {"id": pid, "label_key": spec["label_key"],
         "enabled": _oauth_config(pid) is not None}
        for pid, spec in _OAUTH_PROVIDERS.items()
    ]


# state -> (provider, pkce_verifier, created_at). In memory, like the PIN unlock
# set: a pending authorization is worth nothing after a restart, so there is no
# reason to put it in the database.
# ponytail: dict + prune on write; a table only if this ever runs multi-process.
_OAUTH_PENDING: Dict[str, Tuple[str, str, float]] = {}
_oauth_lock = threading.Lock()
OAUTH_STATE_TTL = 600.0


def _remember_oauth_state(provider: str, verifier: str) -> str:
    state = secrets.token_urlsafe(32)
    now = time.time()
    with _oauth_lock:
        for key in [k for k, v in _OAUTH_PENDING.items()
                    if now - v[2] > OAUTH_STATE_TTL]:
            _OAUTH_PENDING.pop(key, None)
        _OAUTH_PENDING[state] = (provider, verifier, now)
    return state


def h_auth_oauth_start(query: Dict[str, str], body: Dict[str, Any]) -> Dict[str, Any]:
    """Build the provider's authorization URL. Nothing here signs anyone in."""
    provider = (body.get("provider") or "").strip().lower()
    config = _oauth_config(provider)          # None for unknown AND unconfigured
    if config is None:
        # Same answer either way: an unconfigured provider and a made-up one are
        # equally "not a thing you can sign in with here".
        raise ApiError("That sign-in method is not available yet.", 404)

    # PKCE, so the eventual code exchange cannot be replayed by whoever else can
    # see the redirect. S256 only; the plain method exists and is worthless.
    verifier = secrets.token_urlsafe(64)
    challenge = base64.urlsafe_b64encode(
        hashlib.sha256(verifier.encode("ascii")).digest()).rstrip(b"=").decode("ascii")
    state = _remember_oauth_state(provider, verifier)

    return {
        "provider": provider,
        "authorize_url": config["authorize"] + "?" + urllib.parse.urlencode({
            "client_id": config["client_id"],
            "redirect_uri": config["redirect_uri"],   # server-built, never echoed
            "response_type": "code",
            "scope": config["scope"],
            "state": state,
            "code_challenge": challenge,
            "code_challenge_method": "S256",
        }),
    }


def h_auth_oauth_callback(query: Dict[str, str], body: Dict[str, Any]) -> Dict[str, Any]:
    """Deliberately unfinished, and it fails closed.

    Finishing this means: look `state` up in _OAUTH_PENDING and drop it, POST the
    code and PKCE verifier to the provider's token endpoint, verify the ID
    token's signature/issuer/audience/nonce against the provider's JWKS, and only
    then map the verified subject onto a store user. Until every one of those is
    written, answering anything other than 501 would be an auth bypass."""
    state = (query.get("state") or "").strip()
    if state:
        with _oauth_lock:
            _OAUTH_PENDING.pop(state, None)   # single-use, even unimplemented
    raise ApiError("Third-party sign-in is not finished yet.", 501)


def h_auth_guest(query: Dict[str, str], body: Dict[str, Any]) -> Dict[str, Any]:
    """Start a local guest session.

    A guest is a real, passwordless local identity so family profiles, plans,
    appointment requests and logs remain scoped to this browser's session. It
    is not an OAuth or cloud account, and the opaque token stays in the
    HttpOnly cookie just like an email session.
    """
    user = current_user()
    if user is None:
        user = store.create_guest_user()
        _CTX.set_cookie = store.create_session(user["id"])
    return {"user": _auth_user(user)}


def h_auth_signup(query: Dict[str, str], body: Dict[str, Any]) -> Dict[str, Any]:
    email = (body.get("email") or "").strip()
    password = body.get("password") or ""
    if not _valid_email(email):
        raise ApiError("Enter a valid email address.", 400)
    if len(password) < 8:
        raise ApiError("Password must be at least 8 characters.", 400)
    user = store.create_user(email, password)
    if user is None:
        raise ApiError("That email is already registered.", 409)
    # Profiles created before accounts existed belong to whoever sets up the
    # first account — otherwise upgrading would strand an existing family's
    # history behind a login nobody owns.
    adopted = store.claim_unowned_profiles(user["id"])
    previous = current_user()
    if previous and previous.get("kind") == "guest":
        adopted += store.claim_guest_profiles(previous["id"], user["id"])
    _CTX.set_cookie = store.create_session(user["id"])
    return {"user": _auth_user(user), "adopted_profiles": adopted}


def h_auth_login(query: Dict[str, str], body: Dict[str, Any]) -> Dict[str, Any]:
    user = store.verify_user(body.get("email") or "", body.get("password") or "")
    if user is None:
        # One message for both "no such account" and "wrong password".
        raise ApiError("Email or password is incorrect.", 401)
    _CTX.set_cookie = store.create_session(user["id"])
    return {"user": _auth_user(user)}


def h_auth_logout(query: Dict[str, str], body: Dict[str, Any]) -> Dict[str, Any]:
    token = getattr(_CTX, "token", "") or ""
    store.delete_session(token)
    # Every profile this session had open relocks. Signing out on a shared phone
    # must not leave a family member's log one tap away for whoever picks it up.
    with _unlock_lock:
        _UNLOCKED.difference_update(
            {pair for pair in _UNLOCKED if pair[0] == token})
    _CTX.clear_cookie = True
    return {"ok": True}


def h_auth_me(query: Dict[str, str], body: Dict[str, Any]) -> Dict[str, Any]:
    user = current_user()
    return {"user": _auth_user(user) if user else None}


_STARTED_AT = time.time()


def h_health(query: Dict[str, str], body: Dict[str, Any]) -> Dict[str, Any]:
    """Liveness/readiness. Deliberately thin: whether the process is up and the
    database answers. No versions, no paths, no model name, no counts — a health
    check is reachable by anything that can reach the port, so it should not be
    a free reconnaissance endpoint."""
    db_ok = store.integrity_ok()
    return {
        "status": "ok" if db_ok else "degraded",
        "database": "ok" if db_ok else "error",
        "uptime_seconds": int(time.time() - _STARTED_AT),
    }


def h_bootstrap(query: Dict[str, str], body: Dict[str, Any]) -> Dict[str, Any]:
    lang = query.get("lang", i18n.DEFAULT_LANG)
    region_code = query.get("region", "IN")
    return {
        "app": i18n.APP_NAME,
        "brand": i18n.brand_name(lang),
        "languages": i18n.catalog(),
        "ui": i18n.ui_strings(lang),
        "ui_translated": lang in i18n.TRANSLATED_UI,
        "regions": {
            "front": bodymap.list_regions("front"),
            "back": bodymap.list_regions("back"),
        },
        "wellness": wellness.list_protocols(),
        "fitness_options": fitness.options(lang),
        "care": care.directory_meta(),
        "emergency": safety.emergency_numbers(region_code),
        "model": brain.status(),
        "auth_providers": auth_providers(),
        "disclaimer": safety.DISCLAIMER,
    }


def h_ui(query: Dict[str, str], body: Dict[str, Any]) -> Dict[str, Any]:
    lang = query.get("lang", i18n.DEFAULT_LANG)
    return {
        "ui": i18n.ui_strings(lang),
        "translated": lang in i18n.TRANSLATED_UI,
        "language": i18n.get_language(lang),
        "brand": i18n.brand_name(lang),
    }


def h_profile(query: Dict[str, str], body: Dict[str, Any]) -> Dict[str, Any]:
    user = require_user()
    # Editing an existing member goes through the same gate as reading them, so
    # a locked profile cannot be renamed — or have its relation flipped to
    # 'self' — by someone who does not know the PIN. A new profile has no id and
    # nothing to unlock.
    if (body.get("id") or "").strip():
        require_profile(body["id"])
    profile = store.upsert_profile(body or {}, user["id"])
    if profile is None:                  # id supplied that the caller does not own
        raise ApiError("Profile not found.", 404)
    return {"profile": profile}

def h_profiles(query: Dict[str, str], body: Dict[str, Any]) -> Dict[str, Any]:
    user = require_user()
    # The switcher has to name every member, including the locked ones — hiding
    # them would make a family think a profile had been deleted. `locked` is the
    # only thing that leaks, and it is what the UI needs to know when to ask.
    profiles = store.list_profiles(user["id"])
    for p in profiles:
        p["locked"] = bool(p.get("pin_set")) and not profile_unlocked(p["id"])
    return {
        "profiles": profiles,
        # Archived members ride along on the call the app already makes, rather
        # than a second endpoint the switcher would have to wait for. They carry
        # no `locked` flag: an archived profile cannot be opened at all, so the
        # question does not arise until it is restored.
        "archived": store.list_profiles(user["id"], archived=True),
        "relations": list(store.RELATIONS),
    }


def h_profile_delete(query: Dict[str, str], body: Dict[str, Any]) -> Dict[str, Any]:
    """Archive, not delete — see store.archive_profile. The route keeps its name
    so nothing else has to change; what it does to the rows is what changed."""
    user = require_user()
    pid = require_profile(body.get("profile_id", ""))
    if store.count_active_profiles(user["id"]) <= 1:
        raise ApiError(
            "You cannot remove the only profile. Add another one first.", 400)
    if not store.archive_profile(pid, user["id"]):
        raise ApiError("Profile not found.", 404)
    # Archiving relocks, for every session, not just this one. Otherwise the
    # session that archived a PIN-protected member would get it back unlocked
    # on restore — and the phone may well have changed hands in between.
    with _unlock_lock:
        _UNLOCKED.difference_update({p for p in _UNLOCKED if p[1] == pid})
    return {"archived": True}


def h_profile_purge(query: Dict[str, str], body: Dict[str, Any]) -> Dict[str, Any]:
    """Permanently delete an archived member. The irreversible one.

    Not routed through require_profile() for the same reason restore is not:
    that gate treats an archived profile as absent. Ownership and the
    archived-only rule are both enforced inside store.purge_profile()'s DELETE,
    so an active profile id answers 404 here rather than being destroyed.
    """
    user = require_user()
    pid = (body.get("profile_id") or "").strip()
    if not pid or not store.purge_profile(pid, user["id"]):
        raise ApiError("Archived profile not found.", 404)
    # The id is gone; any session still holding an unlock for it is holding a
    # key to nothing. Drop them so the set cannot accumulate dead entries.
    with _unlock_lock:
        _UNLOCKED.difference_update({p for p in _UNLOCKED if p[1] == pid})
    return {"purged": True}


def h_profile_restore(query: Dict[str, str], body: Dict[str, Any]) -> Dict[str, Any]:
    """Bring an archived member back, with everything still attached.

    Not routed through require_profile(): that gate treats archived profiles as
    absent, which is the whole point everywhere else. Ownership is enforced
    inside restore_profile() by the UPDATE's own WHERE clause. A restored
    profile that had a PIN is still locked — restoring does not unlock."""
    user = require_user()
    pid = (body.get("profile_id") or "").strip()
    if not pid or not store.restore_profile(pid, user["id"]):
        raise ApiError("Archived profile not found.", 404)
    return {"restored": True}


def h_profile_pin(query: Dict[str, str], body: Dict[str, Any]) -> Dict[str, Any]:
    """Set, change or remove a family member's PIN.

    Changing or removing one always costs the current PIN, so an unlocked
    session is not a licence to strip the lock off and walk away with it.
    """
    user = require_user()
    pid = (body.get("profile_id") or "").strip()
    if not pid or not store.owns_profile(user["id"], pid):
        raise ApiError("Profile not found.", 404)

    pin = (body.get("pin") or "").strip()
    if pin and not (4 <= len(pin) <= 6 and pin.isdigit()):
        raise ApiError("PIN must be 4 to 6 digits.", 400)

    if store.profile_pin_set(pid, user["id"]):
        if not store.verify_profile_pin(pid, user["id"], (body.get("current_pin") or "").strip()):
            raise ApiError("That PIN is not correct.", 403)
    elif not pin:
        return {"pin_set": False}        # removing a PIN that was never there

    if not store.set_profile_pin(pid, user["id"], pin):
        raise ApiError("Your own profile cannot be locked.", 400)

    # A fresh PIN leaves the profile open for whoever just set it; removing one
    # makes the unlock record meaningless. Either way this session is current.
    _set_unlocked(pid, bool(pin))
    return {"pin_set": bool(pin)}


def h_profile_unlock(query: Dict[str, str], body: Dict[str, Any]) -> Dict[str, Any]:
    user = require_user()
    pid = (body.get("profile_id") or "").strip()
    if not pid or not store.owns_profile(user["id"], pid):
        raise ApiError("Profile not found.", 404)
    if not store.profile_pin_set(pid, user["id"]):
        return {"unlocked": True}        # nothing to unlock
    if not store.verify_profile_pin(pid, user["id"], (body.get("pin") or "").strip()):
        # No hint about how close they were, and no lockout counter: a wrong PIN
        # on a family phone is usually the wrong person, and the rate limiter
        # already caps guessing. Locking the profile harder would punish the
        # member who owns it.
        raise ApiError("That PIN is not correct.", 403)
    _set_unlocked(pid, True)
    return {"unlocked": True}


def _set_unlocked(profile_id: str, unlocked: bool) -> None:
    key = (getattr(_CTX, "token", "") or "", profile_id)
    with _unlock_lock:
        _UNLOCKED.add(key) if unlocked else _UNLOCKED.discard(key)

def h_chat(query: Dict[str, str], body: Dict[str, Any]) -> Dict[str, Any]:
    message = body.get("message", "")
    profile_id = body.get("profile_id", "")
    # Chat is open so the crisis path stays reachable without a login. A profile
    # only attaches when the caller is signed in, actually owns it, and has
    # unlocked it; otherwise the conversation proceeds with no personal context
    # rather than failing. A locked member drops to no-context here instead of
    # raising 423 on purpose — refusing to answer a health question because a
    # PIN was not entered is the one place this lock must not reach.
    user = current_user()
    profile = (store.get_profile(profile_id, user["id"])
               if profile_id and user and profile_unlocked(profile_id) else None)
    if not profile:
        profile_id = ""

    context = {
        "region": body.get("region", ""),
        "severity": body.get("severity", ""),
        "duration_days": body.get("duration_days"),
        "profile": profile or {},
    }
    result = brain.ask(
        message=message,
        lang=body.get("lang", i18n.DEFAULT_LANG),
        mode=body.get("mode", "general"),
        history=body.get("history") or [],
        context=context,
        image=body.get("image"),
        region_code=body.get("region_code", "IN"),
    )

    # Auto-log symptom conversations so the Log tab is useful without extra taps.
    if profile_id and message and body.get("mode") in ("triage", "general"):
        try:
            store.add_entry(
                profile_id, "symptom",
                region=body.get("region", ""),
                summary=message[:200],
                severity=result["triage"]["band"],
                detail="",
            )
        except Exception:
            pass

    if result.get("crisis"):
        result["crisis"]["numbers"] = safety.emergency_numbers(body.get("region_code", "IN"))
    return result


def h_region(query: Dict[str, str], body: Dict[str, Any]) -> Dict[str, Any]:
    region_id = body.get("region") or query.get("region", "")
    lang = body.get("lang") or query.get("lang", i18n.DEFAULT_LANG)
    translate = bool(body.get("translate", True))
    region = bodymap.get_region(region_id)
    if not region:
        raise ApiError("Unknown body region.", 404)
    if not translate:
        return {"region": region, "intro": "", "provider": "offline"}
    profile_id = body.get("profile_id", "")
    user = current_user()
    profile = (store.get_profile(profile_id, user["id"])
               if profile_id and user and profile_unlocked(profile_id) else None)
    return brain.explain_region(region_id, lang=lang, profile=profile)


def h_wellness_get(query: Dict[str, str], body: Dict[str, Any]) -> Dict[str, Any]:
    pid = query.get("id", "")
    if pid:
        proto = wellness.get_protocol(pid)
        if not proto:
            raise ApiError("Unknown protocol.", 404)
        return {"protocol": proto}
    return {"protocols": wellness.list_protocols(query.get("family", ""))}


def h_wellness_suggest(query: Dict[str, str], body: Dict[str, Any]) -> Dict[str, Any]:
    picks = wellness.suggest(
        mood=body.get("mood", ""),
        pressure=body.get("pressure", ""),
        role=body.get("role", "student"),
    )
    protocols = [wellness.get_protocol(p) for p in picks]
    out: Dict[str, Any] = {"protocols": [p for p in protocols if p]}

    if body.get("profile_id"):
        try:
            store.add_entry(
                require_profile(body["profile_id"]), "mood",
                summary=(body.get("mood", "") + " / " + body.get("pressure", ""))[:200],
            )
        except Exception:
            pass

    note = (body.get("mood", "") + " " + body.get("pressure", "")).strip()
    if safety.crisis_detected(note):
        out["crisis"] = safety.crisis_message(body.get("region_code", "IN"))
    return out


def h_fitness_plan(query: Dict[str, str], body: Dict[str, Any]) -> Dict[str, Any]:
    profile_id = require_profile(body.get("profile_id", "")) if body.get("profile_id") else ""
    user = current_user()
    stored = store.get_profile(profile_id, user["id"]) if profile_id and user else None
    spec = dict(body or {})
    if stored:
        spec.setdefault("role", stored.get("role", "student"))
        spec.setdefault("name", stored.get("name", ""))

    plan = fitness.build_plan(spec)
    coaching = ""
    if body.get("coach", True):
        try:
            coaching = brain.coach_plan(plan, lang=body.get("lang", i18n.DEFAULT_LANG),
                                        profile=stored)
        except Exception:
            coaching = ""
    plan["coaching"] = coaching

    if profile_id:
        try:
            store.save_plan(profile_id, "fitness", json.dumps(plan))
        except Exception:
            pass
    return {"plan": plan}


def h_fitness_latest(query: Dict[str, str], body: Dict[str, Any]) -> Dict[str, Any]:
    profile_id = require_profile(query.get("profile_id", "")) if query.get("profile_id") else ""
    row = store.latest_plan(profile_id, "fitness") if profile_id else None
    if not row:
        return {"plan": None}
    try:
        return {"plan": json.loads(row["payload"])}
    except Exception:
        return {"plan": None}


def _opt_float(raw: str, lo: float, hi: float) -> Optional[float]:
    """A coordinate, or None for anything that is not one. Out-of-range is None
    rather than clamped: a clamped latitude is a confident wrong answer about
    where somebody is."""
    try:
        value = float(raw)
    except (TypeError, ValueError):
        return None
    if not (lo <= value <= hi) or value != value:      # NaN fails both
        return None
    return value


def h_providers(query: Dict[str, str], body: Dict[str, Any]) -> Dict[str, Any]:
    """Live nearby facilities when the caller offers a location, the sample
    directory otherwise — and `source` always says which one came back.

    lat/lng arrive only after the browser has been granted geolocation
    permission; there is no IP or header sniffing fallback that would locate
    somebody who declined."""
    lat = _opt_float(query.get("lat", ""), -90.0, 90.0)
    lng = _opt_float(query.get("lng", ""), -180.0, 180.0)
    if lat is None or lng is None:
        lat = lng = None                    # half a coordinate is not a location
    city = query.get("city", "")
    limit = _opt_float(query.get("limit", ""), 1, 20)

    if lat is None and not city.strip():
        # Nothing to search near: the plain directory, exactly as before.
        return {
            "meta": care.directory_meta(),
            "source": "sample",
            "providers": care.find_providers(
                specialty=query.get("specialty", ""),
                city=query.get("city", ""),
                mode=query.get("mode", ""),
                language=query.get("language", ""),
            ),
        }

    # `specialty` is deliberately NOT forwarded to the live search. That dropdown
    # is built from the sample directory's own specialty list ("General
    # physician", …), which is not vocabulary OpenStreetMap uses — matching it
    # against OSM names emptied every live result and fell back to sample, so
    # picking a specialty silently turned live search off. `query` is the
    # explicit filter for live results: one of the four amenity kinds narrows by
    # type, anything else matches the place name.
    found = care.nearby_providers(
        lat=lat, lng=lng, city=city,
        query=query.get("query", ""),
        limit=int(limit) if limit else 10,
    )
    return {
        "meta": care.directory_meta(),
        "source": found["source"],
        "fallback_reason": found["fallback_reason"],
        "providers": found["providers"],
    }


def h_book(query: Dict[str, str], body: Dict[str, Any]) -> Dict[str, Any]:
    if not (body.get("profile_id") or "").strip():
        raise ApiError("Create a profile before booking.", 400)
    profile_id = require_profile(body.get("profile_id", ""))
    try:
        record = care.request_appointment(
            profile_id=profile_id,
            provider_id=body.get("provider_id", ""),
            slot=body.get("slot", ""),
            reason=body.get("reason", ""),
        )
    except store.SlotTaken as exc:
        raise ApiError(str(exc), 409)
    except ValueError as exc:
        raise ApiError(str(exc), 400)
    return {"appointment": record}


def h_appointments(query: Dict[str, str], body: Dict[str, Any]) -> Dict[str, Any]:
    if not query.get("profile_id"):
        return {"appointments": []}
    return {"appointments": care.my_appointments(require_profile(query["profile_id"]))}


def h_cancel(query: Dict[str, str], body: Dict[str, Any]) -> Dict[str, Any]:
    ok = care.cancel(require_profile(body.get("profile_id", "")),
                     body.get("appointment_id", ""))
    if not ok:
        raise ApiError("Appointment not found.", 404)
    return {"cancelled": True}


def h_log_add(query: Dict[str, str], body: Dict[str, Any]) -> Dict[str, Any]:
    if not (body.get("profile_id") or "").strip():
        raise ApiError("Create a profile first.", 400)
    profile_id = require_profile(body.get("profile_id", ""))
    entry = store.add_entry(
        profile_id,
        body.get("kind", "note"),
        region=body.get("region", ""),
        summary=body.get("summary", ""),
        severity=body.get("severity", ""),
        detail=body.get("detail", ""),
    )
    return {"entry": entry}


def h_log_list(query: Dict[str, str], body: Dict[str, Any]) -> Dict[str, Any]:
    if not query.get("profile_id"):
        return {"entries": []}
    profile_id = require_profile(query["profile_id"])
    return {"entries": store.list_entries(profile_id, query.get("kind", ""),
                                          int(query.get("limit", "50") or 50))}


def h_log_delete(query: Dict[str, str], body: Dict[str, Any]) -> Dict[str, Any]:
    ok = store.delete_entry(require_profile(body.get("profile_id", "")),
                            body.get("entry_id", ""))
    if not ok:
        raise ApiError("Entry not found.", 404)
    return {"deleted": True}


def h_emergency(query: Dict[str, str], body: Dict[str, Any]) -> Dict[str, Any]:
    return {"emergency": safety.emergency_numbers(query.get("region", "IN"))}


def h_triage(query: Dict[str, str], body: Dict[str, Any]) -> Dict[str, Any]:
    text = body.get("text", "")
    result = safety.triage(text, body.get("severity", ""), body.get("duration_days"))
    out: Dict[str, Any] = {"triage": result}
    if safety.crisis_detected(text):
        out["crisis"] = safety.crisis_message(body.get("region_code", "IN"))
    return out


ROUTES: Dict[Tuple[str, str], Callable[[Dict[str, str], Dict[str, Any]], Dict[str, Any]]] = {
    ("POST", "/api/auth/guest"): h_auth_guest,
    ("POST", "/api/auth/signup"): h_auth_signup,
    ("POST", "/api/auth/login"): h_auth_login,
    ("POST", "/api/auth/logout"): h_auth_logout,
    ("GET", "/api/auth/me"): h_auth_me,
    ("POST", "/api/auth/oauth/start"): h_auth_oauth_start,
    ("GET", "/api/auth/oauth/callback"): h_auth_oauth_callback,
    ("GET", "/api/health"): h_health,
    ("GET", "/api/bootstrap"): h_bootstrap,
    ("GET", "/api/ui"): h_ui,
    ("POST", "/api/profile"): h_profile,
("GET", "/api/profiles"): h_profiles,
("POST", "/api/profile/delete"): h_profile_delete,
    ("POST", "/api/profile/restore"): h_profile_restore,
    ("POST", "/api/profile/purge"): h_profile_purge,
    ("POST", "/api/profile/pin"): h_profile_pin,
    ("POST", "/api/profile/unlock"): h_profile_unlock,
    ("POST", "/api/chat"): h_chat,
    ("POST", "/api/region"): h_region,
    ("GET", "/api/region"): h_region,
    ("GET", "/api/wellness"): h_wellness_get,
    ("POST", "/api/wellness/suggest"): h_wellness_suggest,
    ("POST", "/api/fitness/plan"): h_fitness_plan,
    ("GET", "/api/fitness/plan"): h_fitness_latest,
    ("GET", "/api/care/providers"): h_providers,
    ("POST", "/api/care/book"): h_book,
    ("GET", "/api/care/appointments"): h_appointments,
    ("POST", "/api/care/cancel"): h_cancel,
    ("POST", "/api/log"): h_log_add,
    ("GET", "/api/log"): h_log_list,
    ("POST", "/api/log/delete"): h_log_delete,
    ("GET", "/api/emergency"): h_emergency,
    ("POST", "/api/triage"): h_triage,
}


# ---------------------------------------------------------------------------
# HTTP plumbing
# ---------------------------------------------------------------------------

class Handler(BaseHTTPRequestHandler):
    server_version = "Health"
    # BaseHTTPRequestHandler appends sys_version to server_version, so the
    # default Server header advertises the exact Python build ("Python/3.9.6").
    # That is free reconnaissance for anyone probing a known interpreter CVE.
    sys_version = ""
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt: str, *args: Any) -> None:
        if os.getenv("HEALTH_VERBOSE"):
            sys.stderr.write("%s - %s\n" % (self.address_string(), fmt % args))

    # -- helpers --

    def _cookie(self, name: str) -> str:
        raw = self.headers.get("Cookie") or ""
        for part in raw.split(";"):
            key, _, value = part.strip().partition("=")
            if key == name:
                return value.strip()
        return ""

    def _auth_cookie_header(self) -> Optional[Dict[str, str]]:
        """HttpOnly so script cannot read the token even through an XSS; SameSite
        =Strict so it is not attached to cross-site requests at all, which is a
        second lock on the CSRF door alongside the JSON content-type rule."""
        token = getattr(_CTX, "set_cookie", None)
        if token:
            return {"Set-Cookie":
                    "%s=%s; HttpOnly; SameSite=Strict; Path=/; Max-Age=%d"
                    % (SESSION_COOKIE, token, int(store.SESSION_TTL))}
        if getattr(_CTX, "clear_cookie", False):
            return {"Set-Cookie":
                    "%s=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0" % SESSION_COOKIE}
        return None

    def _send_security_headers(self) -> None:
        """One place for the headers every response needs, so the JSON and static
        paths cannot drift apart. No CSP here — this page uses inline handlers
        and an inline SVG body map, so a policy has to be written against that
        surface and tested, not guessed at."""
        self.send_header("X-Content-Type-Options", "nosniff")
        # Health answers and a symptom log are not something to render inside
        # someone else's frame. frame-ancestors in the CSP says the same thing
        # for modern browsers; this covers the ones that only know the header.
        self.send_header("X-Frame-Options", "DENY")
        # Nothing here should ever announce which body region the user tapped
        # to an outbound host.
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Content-Security-Policy", CSP)

    def _request_lang(self) -> str:
        """The language to answer errors in, most explicit source first.

        X-Health-Lang is what the app itself picked in its language menu, which
        is the only one that reflects a deliberate choice: a user on an English
        phone who set the app to Hindi wants Hindi. Accept-Language is the
        browser's guess and comes last, for clients that are not this app."""
        header = (self.headers.get("X-Health-Lang") or "").strip()
        if header:
            return header[:12]
        accept = (self.headers.get("Accept-Language") or "").strip()
        if accept:
            # "hi-IN,hi;q=0.9,en;q=0.8" -> "hi-IN". Quality ordering is ignored
            # on purpose; the first tag is the browser's own first choice.
            first = accept.split(",")[0].split(";")[0].strip()
            if first:
                return first[:12]
        return i18n.DEFAULT_LANG

    def _send_json(self, payload: Dict[str, Any], status: int = 200,
                   extra: Optional[Dict[str, str]] = None) -> None:
        # One choke point for every error the API can emit — the 34 ApiError
        # raise sites, the 429, the 500 and the routing 404/405 all land here.
        # Translating at the exit means no handler carries a locale and the
        # raise sites stay readable English sentences. Status is untouched.
        if isinstance(payload.get("error"), str):
            payload = dict(payload)
            payload["error"] = i18n.api_error(payload["error"], self._request_lang())
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        _CTX.status = status
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        # Quoted back to the user on an error so a support question can be
        # matched to one line in the log without them describing symptoms.
        if getattr(_CTX, "rid", None):
            self.send_header("X-Request-Id", _CTX.rid)
        for key, value in (extra or {}).items():
            self.send_header(key, value)
        self._send_security_headers()
        self.end_headers()
        self.wfile.write(data)

    def _read_body(self) -> Dict[str, Any]:
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            return {}
        if length <= 0:
            return {}
        if length > MAX_BODY:
            raise ApiError("Request too large.", 413)
        raw = self.rfile.read(length)
        try:
            parsed = json.loads(raw.decode("utf-8"))
        except Exception:
            raise ApiError("Invalid JSON body.", 400)
        return parsed if isinstance(parsed, dict) else {}

    def _serve_static(self, path: str) -> None:
        rel = path.lstrip("/") or "index.html"
        if rel.startswith("static/"):
            rel = rel[len("static/"):]
        # Normalise and refuse anything that escapes STATIC_DIR.
        rel = posixpath.normpath(rel).lstrip("/")
        target = (STATIC_DIR / rel).resolve()
        try:
            target.relative_to(STATIC_DIR.resolve())
        except ValueError:
            self._send_json({"error": "Not found"}, 404)
            return
        if not target.is_file():
            self._send_json({"error": "Not found"}, 404)
            return

        ctype, _ = mimetypes.guess_type(str(target))
        data = target.read_bytes()
        _CTX.status = 200
        self.send_response(200)
        self.send_header("Content-Type", ctype or "application/octet-stream")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-cache")
        self._send_security_headers()
        self.end_headers()
        self.wfile.write(data)

    def _guard_request(self, method: str) -> Optional[str]:
        """Reject requests a browser on another site could have forged.

        Three separate holes, all reachable from any page the user happens to
        have open while this server is running:

        1. DNS rebinding. A hostile domain with a 1-second TTL that re-resolves
           to 127.0.0.1 is *same-origin* as far as the browser is concerned, so
           CORS never applies and the attacker reads every profile and symptom
           entry. Pinning Host to the loopback names is the standard defence.

        2. CSRF via a "simple request". `Content-Type: text/plain` is exempt
           from CORS preflight, and _read_body() json.loads() the body whatever
           the content type says — so a plain HTML form on any site could
           create and delete profiles. Verified against this server before the
           fix: a cross-origin POST created a profile, and a second one deleted
           it along with its entries. Requiring application/json forces a
           preflight the browser will refuse to send cross-origin.

        3. No Origin check at all. Belt-and-braces for the two above.
        """
        host = (self.headers.get("Host") or "").split(":")[0].strip().lower()
        if host and host not in ALLOWED_HOSTS:
            return "Host not allowed."

        if method == "POST":
            ctype = (self.headers.get("Content-Type") or "").split(";")[0].strip().lower()
            if ctype != "application/json":
                return "Content-Type must be application/json."

        origin = (self.headers.get("Origin") or "").strip()
        if origin:
            try:
                oh = urllib.parse.urlparse(origin).hostname or ""
            except ValueError:
                return "Bad Origin."
            if oh.lower() not in ALLOWED_HOSTS:
                return "Cross-origin request refused."
        return None

    def _dispatch(self, method: str) -> None:
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path.rstrip("/") or "/"
        query = {k: v[0] for k, v in urllib.parse.parse_qs(parsed.query).items()}

        refusal = self._guard_request(method)
        if refusal is not None:
            self._send_json({"error": refusal}, 403)
            return

        if path.startswith("/api"):
            handler = ROUTES.get((method, path))
            if handler is None:
                self._send_json({"error": "No such endpoint: %s %s" % (method, path)}, 404)
                return
            try:
                body = self._read_body() if method == "POST" else {}
            except ApiError as exc:
                self._send_json({"error": exc.message}, exc.status)
                return

            # The body has to be read before the throttle decision because of
            # this: a message that trips the crisis detector short-circuits to
            # the helpline card in brain.ask() and never reaches a model, so it
            # costs nothing to serve — and refusing it with a 429 because the
            # user sent twenty messages first would withhold a suicide helpline
            # from someone asking for one. Crisis text is never rate limited.
            crisis = (
                path == "/api/chat"
                and isinstance(body.get("message"), str)
                and safety.crisis_detected(body["message"])
            )
            if not crisis:
                retry_after = rate_limit_retry_after(
                    self.client_address[0] if self.client_address else "?", method, path)
                if retry_after is not None:
                    self._send_json(
                        {"error": "Too many requests. Try again shortly."}, 429,
                        {"Retry-After": str(retry_after)})
                    return
            # Resolve the session once, here, so every handler sees the same
            # answer and no handler has to remember to look it up.
            _CTX.token = self._cookie(SESSION_COOKIE)
            _CTX.user = store.session_user(_CTX.token)
            _CTX.set_cookie = None
            _CTX.clear_cookie = False
            try:
                if path not in PUBLIC_PATHS and _CTX.user is None:
                    raise ApiError("Sign in to continue.", 401)
                validate_body(method, path, body)
                self._send_json(handler(query, body), 200, self._auth_cookie_header())
            except ApiError as exc:
                self._send_json({"error": exc.message}, exc.status,
                                self._auth_cookie_header())
            except Exception:
                log.exception("rid=%s unhandled error on %s %s",
                              getattr(_CTX, "rid", "-"), method, path)
                self._send_json({"error": "Something broke on the server."}, 500)
            finally:
                _CTX.user = None
                _CTX.token = ""
                _CTX.set_cookie = None
                _CTX.clear_cookie = False
            return

        if method != "GET":
            self._send_json({"error": "Method not allowed"}, 405)
            return

        if path == "/":
            self._serve_static("index.html")
        else:
            self._serve_static(path)

    def _timed(self, method: str) -> None:
        """One access-log line per request. The path is logged without its query
        string on purpose — `/api/log?profile_id=usr_ab12` would put a patient
        identifier in a file with weaker protections than the database it came
        from. Method + path + status is enough to debug a route; it is not
        enough to reconstruct anyone's medical history."""
        _CTX.rid = secrets.token_hex(4)
        _CTX.status = 0
        started = time.perf_counter()
        try:
            self._dispatch(method)
        finally:
            ms = (time.perf_counter() - started) * 1000
            path = urllib.parse.urlparse(self.path).path
            who = (" ip=%s" % self.client_address[0]) if (
                LOG_CLIENT_IP and self.client_address) else ""
            log.info("rid=%s %s %s -> %s %.1fms%s",
                     getattr(_CTX, "rid", "-"), method, path,
                     getattr(_CTX, "status", 0) or "-", ms, who)
            _CTX.rid = None
            _CTX.status = 0

    def do_GET(self) -> None:      # noqa: N802
        self._timed("GET")

    def do_POST(self) -> None:     # noqa: N802
        self._timed("POST")


def main() -> None:
    parser = argparse.ArgumentParser(description="Health server")
    parser.add_argument("--host", default=os.getenv("HEALTH_HOST", "127.0.0.1"))
    parser.add_argument("--port", type=int, default=int(os.getenv("HEALTH_PORT", "8770")))
    parser.add_argument("--no-browser", action="store_true")
    parser.add_argument("--no-backup", action="store_true",
                        help="skip the startup snapshot of the database")
    args = parser.parse_args()

    _setup_logging()

    # A deliberate non-loopback bind has to be answerable under that name, or
    # the rebinding guard would reject the operator's own requests. 0.0.0.0 is
    # a bind address, never a Host header, so it adds nothing.
    if args.host not in ("127.0.0.1", "0.0.0.0", "localhost", "::1"):
        ALLOWED_HOSTS.add(args.host.strip().lower())

    # Snapshot before serving. This is the whole recovery story for a
    # single-file database: the failure modes that matter here are a bad
    # migration and an accidental delete, and both are recoverable from
    # yesterday's copy. Never fatal — a machine that cannot write a backup
    # should still be able to show someone an emergency number.
    backup_note = ""
    if not args.no_backup:
        made = store.backup_db()
        if made:
            store.prune_backups()
            backup_note = "%s (keeping %d)" % (made.name, store.BACKUP_KEEP)
            log.info("startup backup %s", made.name)
        else:
            backup_note = "failed — check permissions on %s" % store.BACKUP_DIR
            log.warning("startup backup failed")

    status = brain.status()
    url = "http://%s:%d/" % ("localhost" if args.host in ("127.0.0.1", "0.0.0.0") else args.host,
                             args.port)

    print("")
    print("  Health")
    print("  " + "-" * 46)
    print("  Model     : %s (%s)" % (status["model"], status["provider"]))
    if status["vision"]:
        vision_note = "enabled"
    elif status["provider"] == "offline":
        vision_note = "unavailable (no model configured)"
    else:
        vision_note = "unavailable on %s" % status["model"]
    print("  Vision    : %s" % vision_note)
    print("  Languages : 17 for answers, 3 with translated menus")
    print("  Directory : %s data" % care.data_source())
    print("  Backup    : %s" % (backup_note or "skipped"))
    print("  Logs      : %s" % LOG_FILE)
    print("  Serving   : %s" % url)
    if status["provider"] == "offline":
        print("")
        print("  No model configured. Structured guidance still works.")
        print("  For full conversation: export ANTHROPIC_API_KEY=... (pip install anthropic)")
        print("  or run Ollama locally at %s" % status["local_endpoint"])
    if args.host == "0.0.0.0":
        print("")
        print("  WARNING: bound to all interfaces with no authentication.")
    print("")
    sys.stdout.flush()

    if not args.no_browser and args.host in ("127.0.0.1", "localhost"):
        try:
            import webbrowser
            webbrowser.open(url)
        except Exception:
            pass

    server = ThreadingHTTPServer((args.host, args.port), Handler)
    server.daemon_threads = True
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        log.info("shutdown")
        print("\n  Stopped.\n")
        server.server_close()


if __name__ == "__main__":
    main()
