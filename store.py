"""
Health storage layer.

SQLite, zero external dependencies. One connection per thread (the stdlib
HTTP server is threaded, and sqlite3 connections are not shareable).

Not a medical record system. This stores personal notes, self-reported
symptoms and appointment requests only.
"""

import hashlib
import hmac
import os
import secrets
import sqlite3
import threading
import time
import uuid
from pathlib import Path
from typing import Any, Dict, List, Optional

# PBKDF2-HMAC-SHA256, not scrypt: hashlib.scrypt needs OpenSSL 1.1+, and the
# macOS system Python is built against LibreSSL, where it does not exist. pbkdf2
# is unconditionally present in the stdlib, so this runs everywhere with no
# dependency. 600k iterations is the OWASP figure for SHA-256 and measures ~250ms
# here — slow enough to make a stolen database expensive, fast enough that a
# login does not feel broken. Stored alongside each hash so raising it later only
# affects new passwords and old ones keep verifying.
_PBKDF2_ALG = "sha256"
_PBKDF2_ITERS = int(os.getenv("HEALTH_PBKDF2_ITERS", "600000"))
_PBKDF2_DKLEN = 64
SESSION_TTL = float(os.getenv("HEALTH_SESSION_TTL", str(30 * 24 * 3600)))

DATA_DIR = Path(__file__).resolve().parent / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)
DB_PATH = Path(os.getenv("HEALTH_DB_PATH", str(DATA_DIR / "health.db")))

_local = threading.local()
_init_lock = threading.Lock()
_initialised = False


SCHEMA = """
CREATE TABLE IF NOT EXISTS profiles (
    id          TEXT PRIMARY KEY,
    name        TEXT NOT NULL,
    role        TEXT NOT NULL DEFAULT 'student',
    relation    TEXT NOT NULL DEFAULT 'self',
    age_band    TEXT NOT NULL DEFAULT 'adult',
    language    TEXT NOT NULL DEFAULT 'en-IN',
    city        TEXT NOT NULL DEFAULT '',
    created_at  REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS entries (
    id          TEXT PRIMARY KEY,
    profile_id  TEXT NOT NULL,
    kind        TEXT NOT NULL,           -- symptom | mood | routine | note
    region      TEXT NOT NULL DEFAULT '',
    summary     TEXT NOT NULL DEFAULT '',
    severity    TEXT NOT NULL DEFAULT '',
    detail      TEXT NOT NULL DEFAULT '',
    created_at  REAL NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_entries_profile ON entries(profile_id, created_at DESC);

CREATE TABLE IF NOT EXISTS appointments (
    id            TEXT PRIMARY KEY,
    profile_id    TEXT NOT NULL,
    provider_id   TEXT NOT NULL,
    provider_name TEXT NOT NULL DEFAULT '',
    specialty     TEXT NOT NULL DEFAULT '',
    slot          TEXT NOT NULL,
    reason        TEXT NOT NULL DEFAULT '',
    status        TEXT NOT NULL DEFAULT 'requested',
    created_at    REAL NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_appt_profile ON appointments(profile_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_appt_slot ON appointments(provider_id, slot)
    WHERE status != 'cancelled';

CREATE TABLE IF NOT EXISTS plans (
    id          TEXT PRIMARY KEY,
    profile_id  TEXT NOT NULL,
    kind        TEXT NOT NULL,           -- fitness | wellness
    payload     TEXT NOT NULL,
    created_at  REAL NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_plans_profile ON plans(profile_id, kind, created_at DESC);

-- Accounts. One identity owns many profiles (a family under one local session).
-- Email passwords are never stored: PBKDF2 output plus a per-user salt, both
-- stdlib, so this adds no dependency. Guest identities have no password.
CREATE TABLE IF NOT EXISTS users (
    id          TEXT PRIMARY KEY,
    kind        TEXT NOT NULL DEFAULT 'email', -- email | guest
    email       TEXT NOT NULL,
    pw_salt     BLOB NOT NULL,
    pw_hash     BLOB NOT NULL,
    pw_iters    INTEGER NOT NULL,
    created_at  REAL NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email ON users(lower(email));

-- Server-side sessions. The token is the only thing the browser holds, and it
-- is opaque: nothing about the user is derivable from it, and revoking is a
-- row delete rather than waiting for an expiry the client controls.
CREATE TABLE IF NOT EXISTS sessions (
    token       TEXT PRIMARY KEY,
    user_id     TEXT NOT NULL,
    created_at  REAL NOT NULL,
    expires_at  REAL NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
"""


def _conn() -> sqlite3.Connection:
    global _initialised
    conn = getattr(_local, "conn", None)
    if conn is None:
        conn = sqlite3.connect(str(DB_PATH), timeout=10.0)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA journal_mode=WAL")
        conn.execute("PRAGMA foreign_keys=ON")
        _local.conn = conn
    if not _initialised:
        with _init_lock:
            if not _initialised:
                conn.executescript(SCHEMA)
                conn.commit()
                _migrate(conn)
                _initialised = True
    return conn


def new_id(prefix: str) -> str:
    return "%s_%s" % (prefix, uuid.uuid4().hex[:12])


# ----- backup / recovery --------------------------------------------------
#
# sqlite3's online backup API, not shutil.copy: this database runs in WAL mode,
# so copying the file while a write is in flight can capture a torn state whose
# committed rows live in a -wal that the copy does not include. .backup() takes
# a consistent snapshot of a live database, which is the entire point.
#
# Backups are patient records. They are written 0600 and belong in .gitignore
# for exactly the same reasons health.db does.

BACKUP_DIR = Path(os.getenv("HEALTH_BACKUP_DIR", str(DATA_DIR / "backups")))
BACKUP_KEEP = int(os.getenv("HEALTH_BACKUP_KEEP", "7"))


def backup_db(stamp: Optional[str] = None) -> Optional[Path]:
    """Snapshot the live database. Returns the path, or None if it failed —
    a backup that cannot be written must never stop the app from starting."""
    try:
        BACKUP_DIR.mkdir(parents=True, exist_ok=True)
        os.chmod(BACKUP_DIR, 0o700)
        stamp = stamp or time.strftime("%Y%m%d-%H%M%S", time.localtime())
        dest = BACKUP_DIR / ("health-%s.db" % stamp)
        target = sqlite3.connect(str(dest))
        try:
            _conn().backup(target)
        finally:
            target.close()
        os.chmod(dest, 0o600)
        return dest
    except Exception:
        return None


def list_backups() -> List[Path]:
    if not BACKUP_DIR.is_dir():
        return []
    return sorted(BACKUP_DIR.glob("health-*.db"), reverse=True)


def prune_backups(keep: Optional[int] = None) -> int:
    """Keep the newest `keep` snapshots. Returns how many were removed."""
    keep = BACKUP_KEEP if keep is None else keep
    removed = 0
    for old in list_backups()[max(keep, 0):]:
        try:
            old.unlink()
            removed += 1
        except OSError:
            pass
    return removed


def integrity_ok() -> bool:
    try:
        return _conn().execute("PRAGMA integrity_check").fetchone()[0] == "ok"
    except Exception:
        return False


# ----- profiles -----------------------------------------------------------

def upsert_profile(profile: Dict[str, Any], user_id: str) -> Optional[Dict[str, Any]]:
    """Create or update a profile under `user_id`. Returns None if the caller
    passed an id they do not own — an update must never become a takeover."""
    conn = _conn()
    pid = (profile.get("id") or "").strip() or new_id("usr")
    if (profile.get("id") or "").strip() and not owns_profile(user_id, pid):
        return None
    row = {
        "id": pid,
        "user_id": user_id,
        "name": (profile.get("name") or "Guest").strip()[:60] or "Guest",
        "role": (profile.get("role") or "student").strip()[:20],
        "relation": (profile.get("relation") or DEFAULT_RELATION).strip().lower()[:12],
        "age_band": (profile.get("age_band") or "adult").strip()[:20],
        "language": (profile.get("language") or "en-IN").strip()[:12],
        "city": (profile.get("city") or "").strip()[:60],
        "created_at": time.time(),
    }
    # An unrecognised relation falls back rather than reaching the column, so a
    # typo in a client payload cannot store a value the UI has no label for.
    if row["relation"] not in RELATIONS:
        row["relation"] = DEFAULT_RELATION
    conn.execute(
        """
        INSERT INTO profiles (id, user_id, name, role, relation, age_band, language, city, created_at)
        VALUES (:id, :user_id, :name, :role, :relation, :age_band, :language, :city, :created_at)
        ON CONFLICT(id) DO UPDATE SET
            name=excluded.name, role=excluded.role, relation=excluded.relation,
            age_band=excluded.age_band, language=excluded.language, city=excluded.city
        WHERE profiles.user_id = excluded.user_id
        """,
        row,
    )
    conn.commit()
    return get_profile(pid, user_id) or dict(row, pin_set=False)


def get_profile(profile_id: str, user_id: str) -> Optional[Dict[str, Any]]:
    """Scoped read. A profile belonging to someone else is indistinguishable
    from one that does not exist — the caller gets None either way, so a 404
    cannot be used to probe which profile ids are real."""
    if not profile_id or not user_id:
        return None
    cur = _conn().execute(
        "SELECT * FROM profiles WHERE id = ? AND user_id = ? AND archived_at = 0",
        (profile_id, user_id))
    row = cur.fetchone()
    return _public_profile(row) if row else None


_PIN_COLUMNS = ("pin_salt", "pin_hash", "pin_iters")


def _public_profile(row: Any) -> Dict[str, Any]:
    """A profile as the browser is allowed to see it.

    Every read goes through here so the PIN material cannot leak by someone
    adding a `SELECT *` and forgetting. The browser gets one boolean — whether
    a PIN exists — and never the salt, the hash or the iteration count.
    """
    out = dict(row)
    out["pin_set"] = bool(out.get("pin_hash"))
    for col in _PIN_COLUMNS:
        out.pop(col, None)
    return out


RELATIONS = ("self", "parent", "child", "elder")
DEFAULT_RELATION = "self"


def _migrate(conn: sqlite3.Connection) -> None:
    """
    Apply additive schema changes to a database that already exists.

    `CREATE TABLE IF NOT EXISTS` is a no-op once the table is there, so it will
    never add a column to a database made by an earlier version. Existing rows
    backfill to DEFAULT_RELATION via the column default.
    """
    cols = set(row[1] for row in conn.execute("PRAGMA table_info(profiles)"))
    if "relation" not in cols:
        conn.execute(
            "ALTER TABLE profiles ADD COLUMN relation TEXT NOT NULL DEFAULT '%s'"
            % DEFAULT_RELATION
        )
        conn.commit()
    # Ownership. Profiles made before accounts existed have user_id '' — they are
    # unowned, not lost. The first account created adopts them (see
    # claim_unowned_profiles), so upgrading does not strand anyone's history.
    if "user_id" not in cols:
        conn.execute("ALTER TABLE profiles ADD COLUMN user_id TEXT NOT NULL DEFAULT ''")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_profiles_user ON profiles(user_id)")
        conn.commit()
    # Same reason as above, one table over: a database that first saw the users
    # table without pw_iters keeps it forever, and every signup then fails on
    # the missing column. Backfill to the constant that build actually used.
    ucols = set(row[1] for row in conn.execute("PRAGMA table_info(users)"))
    if ucols and "kind" not in ucols:
        conn.execute("ALTER TABLE users ADD COLUMN kind TEXT NOT NULL DEFAULT 'email'")
        conn.commit()
    # Soft delete. 0 means active, which is what every existing row backfills
    # to. One nullable-ish column instead of an archive table: the rows, their
    # ids and every foreign reference stay exactly where they were, so nothing
    # has to be moved back on restore and nothing can be orphaned by a partial
    # migration.
    if "archived_at" not in cols:
        conn.execute("ALTER TABLE profiles ADD COLUMN archived_at REAL NOT NULL DEFAULT 0")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_profiles_active"
                     " ON profiles(user_id, archived_at)")
        conn.commit()
    # Optional per-profile PIN. Empty blob and 0 iterations mean "no PIN", which
    # is what every existing row backfills to — adding the lock must never lock
    # anyone out of a profile they already had.
    if "pin_hash" not in cols:
        conn.execute("ALTER TABLE profiles ADD COLUMN pin_salt BLOB NOT NULL DEFAULT x''")
        conn.execute("ALTER TABLE profiles ADD COLUMN pin_hash BLOB NOT NULL DEFAULT x''")
        conn.execute("ALTER TABLE profiles ADD COLUMN pin_iters INTEGER NOT NULL DEFAULT 0")
        conn.commit()
    if ucols and "pw_iters" not in ucols:
        conn.execute(
            "ALTER TABLE users ADD COLUMN pw_iters INTEGER NOT NULL DEFAULT %d"
            % _PBKDF2_ITERS
        )
        conn.commit()


# ----- accounts -----------------------------------------------------------

def _hash_password(password: str, salt: bytes, iters: int) -> bytes:
    return hashlib.pbkdf2_hmac(
        _PBKDF2_ALG, password.encode("utf-8"), salt, iters, dklen=_PBKDF2_DKLEN)


def create_user(email: str, password: str) -> Optional[Dict[str, Any]]:
    """Create an account. Returns None if the email is already registered."""
    conn = _conn()
    email = (email or "").strip()[:254]
    salt = secrets.token_bytes(16)
    uid = new_id("acct")
    try:
        conn.execute(
            "INSERT INTO users (id, kind, email, pw_salt, pw_hash, pw_iters, created_at)"
            " VALUES (?, 'email', ?, ?, ?, ?, ?)",
            (uid, email, salt, _hash_password(password, salt, _PBKDF2_ITERS),
             _PBKDF2_ITERS, time.time()),
        )
        conn.commit()
    except sqlite3.IntegrityError:
        return None                      # email already taken
    return {"id": uid, "kind": "email", "email": email}


def create_guest_user() -> Dict[str, Any]:
    """Create a passwordless, local-only identity for a guest session.

    The existing users table deliberately keeps its password columns non-null.
    A guest has no credential to verify, so those columns receive random bytes,
    never a password or a reversible stand-in. The generated address is an
    internal uniqueness key and is never returned to the browser.
    """
    conn = _conn()
    uid = new_id("guest")
    email = "guest-%s@local.invalid" % secrets.token_hex(16)
    conn.execute(
        "INSERT INTO users (id, kind, email, pw_salt, pw_hash, pw_iters, created_at)"
        " VALUES (?, 'guest', ?, ?, ?, ?, ?)",
        (uid, email, secrets.token_bytes(16), secrets.token_bytes(_PBKDF2_DKLEN),
         _PBKDF2_ITERS, time.time()),
    )
    conn.commit()
    return {"id": uid, "kind": "guest", "email": ""}


def verify_user(email: str, password: str) -> Optional[Dict[str, Any]]:
    """Check a password. Constant-time compare; no distinction leaked between
    'no such account' and 'wrong password' — the caller must not either."""
    row = _conn().execute(
        "SELECT * FROM users WHERE kind = 'email' AND lower(email) = lower(?)",
        ((email or "").strip(),),
    ).fetchone()
    if row is None:
        # Spend roughly the same work as a real verification so response latency
        # does not tell an attacker which emails are registered.
        _hash_password(password, b"\x00" * 16, _PBKDF2_ITERS)
        return None
    if not hmac.compare_digest(
            _hash_password(password, row["pw_salt"], row["pw_iters"]), row["pw_hash"]):
        return None
    return {"id": row["id"], "kind": "email", "email": row["email"]}


def claim_unowned_profiles(user_id: str) -> int:
    """Adopt pre-accounts profiles. Only ever fires for the first account, so a
    second user cannot sweep up the first user's records."""
    conn = _conn()
    if conn.execute("SELECT COUNT(*) FROM users WHERE kind = 'email'").fetchone()[0] != 1:
        return 0
    cur = conn.execute("UPDATE profiles SET user_id = ? WHERE user_id = ''", (user_id,))
    conn.commit()
    return cur.rowcount


def claim_guest_profiles(guest_user_id: str, email_user_id: str) -> int:
    """Move a guest's local records to the email account created in this
    browser session. The server only calls this for the authenticated guest
    that submitted signup; checking the source kind here keeps the storage
    helper safe to reuse."""
    if not guest_user_id or not email_user_id or guest_user_id == email_user_id:
        return 0
    conn = _conn()
    source = conn.execute("SELECT kind FROM users WHERE id = ?", (guest_user_id,)).fetchone()
    if source is None or source["kind"] != "guest":
        return 0
    cur = conn.execute(
        "UPDATE profiles SET user_id = ? WHERE user_id = ?",
        (email_user_id, guest_user_id),
    )
    conn.commit()
    return cur.rowcount


# ----- sessions -----------------------------------------------------------

def create_session(user_id: str) -> str:
    conn = _conn()
    token = secrets.token_urlsafe(32)
    now = time.time()
    conn.execute(
        "INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
        (token, user_id, now, now + SESSION_TTL),
    )
    conn.execute("DELETE FROM sessions WHERE expires_at < ?", (now,))
    conn.commit()
    return token


def session_user(token: str) -> Optional[Dict[str, Any]]:
    if not token:
        return None
    row = _conn().execute(
        "SELECT u.id, u.kind, u.email, s.expires_at FROM sessions s"
        " JOIN users u ON u.id = s.user_id WHERE s.token = ?",
        (token,),
    ).fetchone()
    if row is None or row["expires_at"] < time.time():
        return None
    return {
        "id": row["id"],
        "kind": row["kind"],
        "email": row["email"] if row["kind"] == "email" else "",
    }


def delete_session(token: str) -> None:
    if not token:
        return
    conn = _conn()
    conn.execute("DELETE FROM sessions WHERE token = ?", (token,))
    conn.commit()


def owns_profile(user_id: str, profile_id: str) -> bool:
    """The single ownership gate. Every per-profile read and write goes through
    this, so there is one place to get row-level scoping right.

    An archived profile answers False: it is not usable, and treating it as
    absent here is what keeps every downstream endpoint — log, plans,
    appointments, rename, PIN — out of it without a check of their own. Restore
    deliberately does not come through here, or nothing could ever come back."""
    if not user_id or not profile_id:
        return False
    return _conn().execute(
        "SELECT 1 FROM profiles WHERE id = ? AND user_id = ? AND archived_at = 0",
        (profile_id, user_id)
    ).fetchone() is not None


def list_profiles(user_id: str, archived: bool = False) -> List[Dict[str, Any]]:
    # user_id is required, not optional-with-a-default: an unscoped overload is
    # exactly the mistake that let any caller enumerate every family's records.
    # `archived` defaults to False so every existing caller keeps getting only
    # the active family — the archive has to be asked for.
    if not user_id:
        return []
    cur = _conn().execute(
        "SELECT * FROM profiles WHERE user_id = ? AND archived_at %s 0"
        " ORDER BY created_at ASC, id ASC" % (">" if archived else "="),
        (user_id,),
    )
    return [_public_profile(row) for row in cur.fetchall()]


def count_active_profiles(user_id: str) -> int:
    return _conn().execute(
        "SELECT COUNT(*) FROM profiles WHERE user_id = ? AND archived_at = 0",
        (user_id,),
    ).fetchone()[0]


# ----- profile PIN --------------------------------------------------------
#
# Same PBKDF2 as account passwords, same per-row salt, same stored iteration
# count — one hashing style in this file, not two. The PIN is only ever
# verified, never returned, and never written anywhere in plaintext.
#
# ponytail: a 4-6 digit PIN is a 10k-1M keyspace, so PBKDF2 buys minutes to
# hours against someone holding a stolen copy of health.db, not years. That is
# the honest ceiling of a numeric PIN and it is the right trade for the actual
# threat here — a shared family phone, not a forensic attacker. Online guessing
# is the thing worth stopping, and that is capped by the rate limiter on
# /api/profile/unlock. If this ever needs to resist an offline attack, the
# upgrade is a passphrase, not more iterations.


def profile_pin_set(profile_id: str, user_id: str) -> bool:
    """Cheap column read — safe to call on every request, unlike verification."""
    if not profile_id or not user_id:
        return False
    row = _conn().execute(
        "SELECT pin_hash FROM profiles WHERE id = ? AND user_id = ?",
        (profile_id, user_id),
    ).fetchone()
    return bool(row and row["pin_hash"])


def set_profile_pin(profile_id: str, user_id: str, pin: str) -> bool:
    """Set a PIN, or remove it when `pin` is empty.

    Returns False if the caller does not own the profile, or if they tried to
    lock their own 'self' record: the person holding the device must never be
    able to lock themselves out of their own health log, and there is no cloud
    recovery to rescue them if they do.
    """
    conn = _conn()
    row = conn.execute(
        "SELECT relation FROM profiles WHERE id = ? AND user_id = ?",
        (profile_id, user_id),
    ).fetchone()
    if row is None:
        return False
    if not pin:
        conn.execute(
            "UPDATE profiles SET pin_salt = x'', pin_hash = x'', pin_iters = 0"
            " WHERE id = ? AND user_id = ?", (profile_id, user_id))
        conn.commit()
        return True
    if row["relation"] == DEFAULT_RELATION:
        return False
    salt = secrets.token_bytes(16)
    conn.execute(
        "UPDATE profiles SET pin_salt = ?, pin_hash = ?, pin_iters = ?"
        " WHERE id = ? AND user_id = ?",
        (salt, _hash_password(pin, salt, _PBKDF2_ITERS), _PBKDF2_ITERS,
         profile_id, user_id),
    )
    conn.commit()
    return True


def verify_profile_pin(profile_id: str, user_id: str, pin: str) -> bool:
    """Constant-time compare, like verify_user. A profile with no PIN verifies
    False rather than True — 'unlocked' is decided by profile_pin_set(), and an
    empty hash matching an empty guess here would be a hole, not a shortcut."""
    row = _conn().execute(
        "SELECT pin_salt, pin_hash, pin_iters FROM profiles WHERE id = ? AND user_id = ?",
        (profile_id, user_id),
    ).fetchone()
    if row is None or not row["pin_hash"]:
        return False
    return hmac.compare_digest(
        _hash_password(pin, row["pin_salt"], row["pin_iters"]), row["pin_hash"])


def archive_profile(profile_id: str, user_id: str) -> bool:
    """Remove a family member from the app without destroying their records.

    This replaced a hard DELETE that also dropped their entries, plans and
    appointments. On a family health app that delete was one mistap away from
    permanently losing a parent's symptom history, with no undo and no backup
    newer than the morning's snapshot. Archiving keeps every row exactly where
    it is — same profile id, so nothing dependent has to move and nothing can
    be orphaned — and simply stops the profile being an active one.

    Refuses the last active profile. That rule used to live only in the
    browser, which meant anything talking to the API directly could empty the
    family and leave every later request sending a blank profile_id.
    """
    profile_id = (profile_id or "").strip()
    if not profile_id or not user_id:
        return False
    conn = _conn()
    with conn:
        # Both conditions are part of the UPDATE rather than a read before it,
        # so two concurrent archives cannot each see two active profiles and
        # both proceed.
        cur = conn.execute(
            "UPDATE profiles SET archived_at = ?"
            " WHERE id = ? AND user_id = ? AND archived_at = 0"
            "   AND (SELECT COUNT(*) FROM profiles"
            "        WHERE user_id = ? AND archived_at = 0) > 1",
            (time.time(), profile_id, user_id, user_id),
        )
    return cur.rowcount > 0


def purge_profile(profile_id: str, user_id: str) -> bool:
    """Permanently delete an ARCHIVED profile and everything attached to it.

    The only path in this module that destroys a family's records, so the
    guard is part of the DELETE rather than a check a caller could forget:
    `archived_at > 0` means an active profile cannot be purged even if some
    future endpoint passes its id. Archiving stays the only thing "Remove
    Profile" does; this is a second, deliberate step taken from the archive.

    Dependent rows go explicitly — there is still no ON DELETE CASCADE on
    profile_id — inside one transaction, so a failure part-way cannot leave a
    person's entries orphaned under an id nothing points at any more.
    """
    profile_id = (profile_id or "").strip()
    if not profile_id or not user_id:
        return False
    conn = _conn()
    with conn:
        cur = conn.execute(
            "DELETE FROM profiles WHERE id = ? AND user_id = ? AND archived_at > 0",
            (profile_id, user_id),
        )
        if cur.rowcount == 0:
            return False
        conn.execute("DELETE FROM entries WHERE profile_id = ?", (profile_id,))
        conn.execute("DELETE FROM appointments WHERE profile_id = ?", (profile_id,))
        conn.execute("DELETE FROM plans WHERE profile_id = ?", (profile_id,))
    return True


def restore_profile(profile_id: str, user_id: str) -> bool:
    """Bring an archived member back. Their PIN, logs, plans and appointments
    are still attached — nothing was ever moved, so there is nothing to rebuild.
    Deliberately does not go through owns_profile(), which treats archived
    profiles as absent."""
    profile_id = (profile_id or "").strip()
    if not profile_id or not user_id:
        return False
    conn = _conn()
    with conn:
        cur = conn.execute(
            "UPDATE profiles SET archived_at = 0"
            " WHERE id = ? AND user_id = ? AND archived_at > 0",
            (profile_id, user_id),
        )
    return cur.rowcount > 0


# ----- health log ---------------------------------------------------------

def add_entry(profile_id: str, kind: str, **fields: Any) -> Dict[str, Any]:
    conn = _conn()
    row = {
        "id": new_id("ent"),
        "profile_id": profile_id,
        "kind": kind,
        "region": str(fields.get("region", ""))[:60],
        "summary": str(fields.get("summary", ""))[:400],
        "severity": str(fields.get("severity", ""))[:20],
        "detail": str(fields.get("detail", ""))[:4000],
        "created_at": time.time(),
    }
    conn.execute(
        """
        INSERT INTO entries (id, profile_id, kind, region, summary, severity, detail, created_at)
        VALUES (:id, :profile_id, :kind, :region, :summary, :severity, :detail, :created_at)
        """,
        row,
    )
    conn.commit()
    return row


def list_entries(profile_id: str, kind: str = "", limit: int = 50) -> List[Dict[str, Any]]:
    limit = max(1, min(int(limit or 50), 200))
    if kind:
        cur = _conn().execute(
            "SELECT * FROM entries WHERE profile_id=? AND kind=? ORDER BY created_at DESC LIMIT ?",
            (profile_id, kind, limit),
        )
    else:
        cur = _conn().execute(
            "SELECT * FROM entries WHERE profile_id=? ORDER BY created_at DESC LIMIT ?",
            (profile_id, limit),
        )
    return [dict(r) for r in cur.fetchall()]


def delete_entry(profile_id: str, entry_id: str) -> bool:
    conn = _conn()
    cur = conn.execute(
        "DELETE FROM entries WHERE id=? AND profile_id=?", (entry_id, profile_id)
    )
    conn.commit()
    return cur.rowcount > 0


# ----- appointments -------------------------------------------------------

class SlotTaken(Exception):
    pass


def book_appointment(
    profile_id: str,
    provider_id: str,
    provider_name: str,
    specialty: str,
    slot: str,
    reason: str = "",
) -> Dict[str, Any]:
    conn = _conn()
    row = {
        "id": new_id("apt"),
        "profile_id": profile_id,
        "provider_id": provider_id,
        "provider_name": provider_name[:120],
        "specialty": specialty[:60],
        "slot": slot[:40],
        "reason": reason[:500],
        "status": "requested",
        "created_at": time.time(),
    }
    try:
        conn.execute(
            """
            INSERT INTO appointments
                (id, profile_id, provider_id, provider_name, specialty, slot, reason, status, created_at)
            VALUES
                (:id, :profile_id, :provider_id, :provider_name, :specialty, :slot, :reason, :status, :created_at)
            """,
            row,
        )
        conn.commit()
    except sqlite3.IntegrityError:
        raise SlotTaken("That slot has already been requested.")
    return row


def list_appointments(profile_id: str) -> List[Dict[str, Any]]:
    cur = _conn().execute(
        "SELECT * FROM appointments WHERE profile_id=? ORDER BY created_at DESC LIMIT 100",
        (profile_id,),
    )
    return [dict(r) for r in cur.fetchall()]


def taken_slots(provider_id: str) -> List[str]:
    cur = _conn().execute(
        "SELECT slot FROM appointments WHERE provider_id=? AND status != 'cancelled'",
        (provider_id,),
    )
    return [r["slot"] for r in cur.fetchall()]


def cancel_appointment(profile_id: str, appointment_id: str) -> bool:
    conn = _conn()
    cur = conn.execute(
        "UPDATE appointments SET status='cancelled' WHERE id=? AND profile_id=?",
        (appointment_id, profile_id),
    )
    conn.commit()
    return cur.rowcount > 0


# ----- saved plans --------------------------------------------------------

def save_plan(profile_id: str, kind: str, payload: str) -> Dict[str, Any]:
    conn = _conn()
    row = {
        "id": new_id("pln"),
        "profile_id": profile_id,
        "kind": kind,
        "payload": payload,
        "created_at": time.time(),
    }
    conn.execute(
        "INSERT INTO plans (id, profile_id, kind, payload, created_at) "
        "VALUES (:id, :profile_id, :kind, :payload, :created_at)",
        row,
    )
    conn.commit()
    return row


def latest_plan(profile_id: str, kind: str) -> Optional[Dict[str, Any]]:
    cur = _conn().execute(
        "SELECT * FROM plans WHERE profile_id=? AND kind=? ORDER BY created_at DESC LIMIT 1",
        (profile_id, kind),
    )
    row = cur.fetchone()
    return dict(row) if row else None
