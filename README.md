# Health

A multilingual health-guidance app for students and working people: an interactive
human-body map, symptom triage, stress-relief protocols, a routine builder, and
appointment requests — with Claude (or any OpenAI-compatible model) behind it.

Runs on the Python standard library. No Flask, no npm, no build step.

```bash
cd health_app
python3 server.py            # http://127.0.0.1:8770
```

Double-click **Start Health.command** on macOS for the same thing.

It starts with no configuration and no API key. Adding a key upgrades the
experience; it is not required to run the app.

---

## What it does

| Tab | What it is |
|---|---|
| **Body map** | Tap a region on a front/back figure. Get what's commonly reported there, the specific signs that mean *go now*, the questions a clinician will ask, and which specialist handles it. |
| **Ask** | Conversation in 17 languages. Text, voice input, spoken replies, and photo attachment (skin, swelling, a rash) when the model supports vision. |
| **Calm** | Eight guided protocols with a live breathing timer — box breathing, the double-inhale reset, 5-4-3-2-1 grounding, an exam-day reset, a desk reset, a sleep wind-down. |
| **Move** | A weekly routine generated for someone with *no* existing routine: their days, minutes, equipment and joint limits. Generated locally, so it works offline. |
| **Care** | Filter a provider directory by specialty, city and consult mode; request a slot. |
| **Log** | A local history of symptoms, moods and routines, with a profile stored only on this machine. |

---

## Safety design

This is the part worth reading before changing anything.

**1. Urgency is decided in Python, never by the model.** Every message goes
through `safety.triage()` — an explicit red-flag rule engine — *before* the model
is called, and the resulting level is injected into the system prompt as a floor
the model is told not to talk the user down from. A model that soft-pedals
crushing chest pain cannot lower the banner the user sees.

**2. Crisis text never reaches a model at all.** If `safety.crisis_detected()`
fires, the request short-circuits to a helpline card with tappable numbers.
The response is `provider: "safety"` and the model is not invoked. The detector
normalises contractions first, because *"I do not want to live"* and *"I don't
want to live"* must both match — the version of this that only matched the
contraction was a real bug caught in testing.

**3. Red flags render before the model responds.** Tapping a body region shows
the structured card in ~50 ms from local data, then streams the model's
plain-language introduction in afterwards. The safety-critical list is never
behind a network call.

**4. Safety warnings are not translated by models we cannot verify.** Asking a
small local model to translate red flags into Bengali produced fluent output
that turned *"loss of bladder or bowel control"* into something about breathing,
and duplicated two entries. It passed a naive length check. So:

- translated lists must match the original **count**, contain **no duplicates**,
  and have **no stub entries**, or the whole translation is rejected;
- list translation is allowed only for frontier providers (`anthropic`). On any
  other model the user gets a translated *introduction* with the warning list
  left in English and a notice saying why.

Override with `HEALTH_TRUST_LOCAL_TRANSLATION=1` only if you have validated your
model for the languages you serve.

**5. It does not diagnose.** The system prompt forbids naming a condition,
prescribing, or offering reassurance it cannot support ("it's probably nothing"
is explicitly banned).

---

## Model back ends

The router tries, in order, whatever is configured:

| Provider | How | Notes |
|---|---|---|
| **Claude** | `pip install anthropic`, set `ANTHROPIC_API_KEY` | Default `claude-opus-5`, adaptive thinking, vision, and the only provider cleared to translate safety warnings |
| **OpenAI-compatible** | `pip install openai`, set `OPENAI_API_KEY` (+ `OPENAI_BASE_URL` for Groq / OpenRouter / vLLM) | Vision supported where the model supports it |
| **Ollama (local)** | Just run Ollama | Auto-detected at `http://localhost:11434/v1`; probed with a 1.5 s timeout so a dead daemon never hangs a request |
| **Offline** | Nothing configured | Body map, triage, protocols, routine builder and booking all still work |

Optional parameters (`thinking`, `output_config.effort`) are attempted first and
dropped on rejection, so an older SDK or a non-Opus model still works.

```bash
cp .env.example .env      # then fill in whichever back end you want
pip install -r requirements.txt
```

---

## Languages

Seventeen: English, Hindi, Bengali, Tamil, Telugu, Marathi, Gujarati, Kannada,
Malayalam, Punjabi, Odia, Assamese, Urdu, Nepali, Arabic, Spanish, French.
Urdu and Arabic render right-to-left.

**Interface chrome is hand-translated for English, Hindi and Bengali only.** For
the other fourteen the menus stay in English while all AI content, body-region
guidance and explanations come back in the selected language — the app says so
when you pick one. Machine-guessing interface copy for a health app is not a
trade worth making; add verified strings to `UI_STRINGS` in `i18n.py` to extend
coverage.

Voice input uses the browser's `SpeechRecognition` (Chrome, Edge, Safari) and
replies are spoken with `speechSynthesis`, both in the selected language.

---

## Provider directory — read this before demoing

`care.py` ships **sample data with deliberately fictional provider names**
("Dr. A. Sample"). It exists so the booking flow is demonstrable end to end. The
UI displays a standing notice saying so.

To use real partners, drop a `data/providers.json` with the same shape as
`SAMPLE_PROVIDERS`. The loader picks it up and flips the notice to "partner
directory".

A booking is a **local request record**, not a confirmed hospital appointment —
nothing here integrates with a real hospital system. The confirmation dialog
says this explicitly. Slots are held against double-booking by a unique index.

---

## Layout

```
server.py     stdlib HTTP server, routing, static files
brain.py      model router (Anthropic / OpenAI-compatible / offline) + prompts
safety.py     red-flag triage, crisis detection, emergency numbers
bodymap.py    body regions: concerns, red flags, questions, specialty
wellness.py   stress protocols with timed steps
fitness.py    deterministic weekly routine generator
care.py       provider directory + appointment requests
i18n.py       language registry + interface strings
store.py      SQLite (profiles, log, appointments, plans)
static/       index.html (incl. the body SVG), app.js, styles.css
data/         health.db, optional providers.json
```

The region ids in `bodymap.REGIONS` are the contract between the SVG in
`static/index.html` and the API. Renaming one means editing both.

---

## Logs, backups and recovery

**Logs.** `logs/health.log`, rotated at 2 MB, five kept, mode `0600`. One line
per request: request id, method, path, status, duration.

Deliberately absent from that line: the query string (it carries `profile_id`),
request and response bodies, the `Cookie` header, and the client IP. A log that
accumulates *"usr_ab12 reported crushing chest pain"* is a second copy of the
medical record with weaker protections than the first. `HEALTH_LOG_CLIENT_IP=1`
adds the IP if you need it; nothing turns on body logging.

An unhandled error logs its full traceback against the request id, and the
client gets that id back in `X-Request-Id`. Someone reporting a fault can quote
eight hex characters instead of describing their symptoms again.

| Variable | Default | |
|---|---|---|
| `HEALTH_LOG_DIR` | `logs/` | |
| `HEALTH_LOG_LEVEL` | `INFO` | |
| `HEALTH_LOG_MAX_BYTES` | `2097152` | rotate at |
| `HEALTH_LOG_BACKUPS` | `5` | files kept |
| `HEALTH_LOG_CLIENT_IP` | off | opt in |

**Backups.** Every start snapshots the database to `data/backups/health-<stamp>.db`
via SQLite's online backup API — not a file copy, which under WAL can capture a
torn state whose committed rows live in a `-wal` the copy misses. Files are
`0600` in a `0700` directory, and both are gitignored. The newest
`HEALTH_BACKUP_KEEP` (default 7) are kept. `--no-backup` skips it; a failed
backup logs a warning and never blocks startup.

**Restore.** Stop the server, then:

```bash
cd health_app
ls -lt data/backups/                      # pick one
rm -f data/health.db data/health.db-wal data/health.db-shm
cp data/backups/health-20260731-212052.db data/health.db
python3 server.py
```

Removing the `-wal`/`-shm` sidecars matters: leaving a stale WAL beside a
restored database can replay writes that postdate the snapshot. Verified
end-to-end — snapshot, delete every entry, restore, and the profiles, entries
and password login all come back with `integrity_check` clean.

**Health check.** `GET /api/health` returns `status`, `database` and
`uptime_seconds`. Public and rate-limit exempt so a monitor cannot be the reason
the app looks unhealthy, and deliberately thin: no versions, no paths, no model
name, no row counts. A health endpoint is reachable by anything that can reach
the port and should not double as reconnaissance.

## Limitations

- **Accounts are local.** Sign-up creates a real account in the local database:
  PBKDF2-HMAC-SHA256 password hashing (600k iterations, per-user salt, stdlib
  only), server-side sessions, and an `HttpOnly; SameSite=Strict` cookie. Every
  personal endpoint is scoped to the signed-in user, so one account cannot read
  or delete another's profiles, log entries or appointments — a profile owned by
  someone else answers 404, not 403, so the status code cannot be used to probe
  which ids exist. There is still no password reset and no email verification.
  The server binds to `127.0.0.1` by default; `--host 0.0.0.0` prints a warning.
- **Safety is never behind the login.** Emergency numbers, the red-flag triage
  engine and the crisis helpline path are public endpoints and are exempt from
  rate limiting. Someone in crisis must never meet a sign-in wall or a 429.
  Guest browsing keeps the body map, Calm and Move; only saved records need an
  account.
- **Data is local.** One SQLite file. No sync, no encryption at rest, no
  multi-device support.
- **Triage is keyword-driven.** It errs toward escalation by design, and it will
  miss phrasings nobody anticipated. It is a safety net, not a clinician.
- The `Start Health.command` launcher assumes `python3` is on `PATH`.
