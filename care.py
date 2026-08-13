"""
Health care directory and appointment requests.

The bundled directory is SAMPLE data with clearly fictional provider names.
It exists so the booking flow is demonstrable end to end. Replace it with your
real partner list by dropping a `data/providers.json` file next to this module
(same shape as SAMPLE_PROVIDERS below) — the loader picks it up automatically
and flips `data_source` to "partner", which the UI surfaces to the user.

Nothing here talks to a real hospital system. A booking is a *request* record
held locally; the UI says so, and `status` starts at "requested".
"""

import datetime
import json
import math
import os
import re
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import store

DATA_DIR = Path(__file__).resolve().parent / "data"
PROVIDERS_FILE = DATA_DIR / "providers.json"

SAMPLE_PROVIDERS: List[Dict[str, Any]] = [
    {
        "id": "prov_campus_clinic",
        "name": "Campus Health Centre (sample)",
        "type": "clinic",
        "specialty": "General physician",
        "city": "Kolkata",
        "area": "Salt Lake",
        "languages": ["English", "Bengali", "Hindi"],
        "modes": ["in_person", "video"],
        "hours": ["09:30", "11:00", "14:30", "16:00"],
        "days": [0, 1, 2, 3, 4],
        "fee": "Free for enrolled students",
        "note": "First stop for fever, minor injuries and sick notes.",
    },
    {
        "id": "prov_general_a",
        "name": "Dr. A. Sample, MBBS — General Medicine",
        "type": "doctor",
        "specialty": "General physician",
        "city": "Kolkata",
        "area": "Sector V",
        "languages": ["English", "Bengali", "Hindi"],
        "modes": ["in_person", "video"],
        "hours": ["10:00", "10:30", "18:00", "18:30", "19:00"],
        "days": [0, 1, 2, 3, 4, 5],
        "fee": "₹500",
        "note": "",
    },
    {
        "id": "prov_counsel_a",
        "name": "Campus Counselling Service (sample)",
        "type": "clinic",
        "specialty": "Mental health professional",
        "city": "Kolkata",
        "area": "Salt Lake",
        "languages": ["English", "Bengali", "Hindi"],
        "modes": ["in_person", "video"],
        "hours": ["11:00", "12:00", "15:00", "16:00", "17:00"],
        "days": [0, 1, 2, 3, 4],
        "fee": "Free, confidential",
        "note": "Walk-in slot held daily for urgent distress.",
    },
    {
        "id": "prov_psych_b",
        "name": "Dr. B. Sample — Clinical Psychologist",
        "type": "doctor",
        "specialty": "Mental health professional",
        "city": "Kolkata",
        "area": "Ballygunge",
        "languages": ["English", "Bengali"],
        "modes": ["video"],
        "hours": ["17:00", "18:00", "19:00"],
        "days": [1, 3, 5],
        "fee": "₹1200",
        "note": "",
    },
    {
        "id": "prov_ortho_c",
        "name": "Dr. C. Sample — Orthopaedics",
        "type": "doctor",
        "specialty": "Orthopaedic surgeon",
        "city": "Kolkata",
        "area": "New Town",
        "languages": ["English", "Hindi"],
        "modes": ["in_person"],
        "hours": ["09:00", "09:30", "17:30", "18:00"],
        "days": [0, 2, 4],
        "fee": "₹800",
        "note": "",
    },
    {
        "id": "prov_physio_d",
        "name": "MoveWell Physiotherapy (sample)",
        "type": "clinic",
        "specialty": "Physiotherapist",
        "city": "Kolkata",
        "area": "Sector V",
        "languages": ["English", "Bengali", "Hindi"],
        "modes": ["in_person"],
        "hours": ["08:00", "08:45", "16:00", "16:45", "17:30"],
        "days": [0, 1, 2, 3, 4, 5],
        "fee": "₹600 per session",
        "note": "Desk-posture and sports-injury programmes.",
    },
    {
        "id": "prov_derm_e",
        "name": "Dr. E. Sample — Dermatology",
        "type": "doctor",
        "specialty": "Dermatologist",
        "city": "Kolkata",
        "area": "Park Street",
        "languages": ["English", "Bengali"],
        "modes": ["in_person", "video"],
        "hours": ["11:00", "11:30", "12:00"],
        "days": [1, 2, 4],
        "fee": "₹700",
        "note": "",
    },
    {
        "id": "prov_ent_f",
        "name": "Dr. F. Sample — ENT",
        "type": "doctor",
        "specialty": "ENT specialist",
        "city": "Kolkata",
        "area": "Salt Lake",
        "languages": ["English", "Bengali", "Hindi"],
        "modes": ["in_person"],
        "hours": ["10:00", "10:30", "18:30"],
        "days": [0, 2, 4],
        "fee": "₹700",
        "note": "",
    },
    {
        "id": "prov_eye_g",
        "name": "ClearSight Eye Care (sample)",
        "type": "clinic",
        "specialty": "Ophthalmologist",
        "city": "Kolkata",
        "area": "New Town",
        "languages": ["English", "Bengali", "Hindi"],
        "modes": ["in_person"],
        "hours": ["10:00", "11:00", "15:00", "16:00"],
        "days": [0, 1, 2, 3, 4, 5],
        "fee": "₹400 screening",
        "note": "",
    },
    {
        "id": "prov_dental_h",
        "name": "Dr. H. Sample — Dental Surgery",
        "type": "doctor",
        "specialty": "Dentist",
        "city": "Kolkata",
        "area": "Sector V",
        "languages": ["English", "Hindi"],
        "modes": ["in_person"],
        "hours": ["10:30", "11:30", "17:00", "18:00"],
        "days": [0, 1, 3, 4, 5],
        "fee": "₹500 consultation",
        "note": "",
    },
    {
        "id": "prov_gastro_i",
        "name": "Dr. I. Sample — Gastroenterology",
        "type": "doctor",
        "specialty": "Gastroenterologist",
        "city": "Kolkata",
        "area": "Ballygunge",
        "languages": ["English", "Bengali"],
        "modes": ["in_person", "video"],
        "hours": ["12:00", "12:30", "19:00"],
        "days": [1, 3],
        "fee": "₹1000",
        "note": "",
    },
    {
        "id": "prov_cardio_j",
        "name": "Dr. J. Sample — Cardiology",
        "type": "doctor",
        "specialty": "Cardiologist",
        "city": "Kolkata",
        "area": "Park Street",
        "languages": ["English", "Hindi"],
        "modes": ["in_person"],
        "hours": ["09:00", "09:30", "10:00"],
        "days": [0, 2, 4],
        "fee": "₹1500",
        "note": "Referral usually needed. Chest pain now is an emergency, not an appointment.",
    },
    {
        "id": "prov_pulmo_k",
        "name": "Dr. K. Sample — Pulmonology",
        "type": "doctor",
        "specialty": "Pulmonologist",
        "city": "Kolkata",
        "area": "New Town",
        "languages": ["English", "Bengali", "Hindi"],
        "modes": ["in_person", "video"],
        "hours": ["11:00", "11:30", "16:30"],
        "days": [1, 3, 5],
        "fee": "₹900",
        "note": "",
    },
]

_cache: Optional[Dict[str, Any]] = None


def _load() -> Dict[str, Any]:
    global _cache
    if _cache is not None:
        return _cache
    providers = SAMPLE_PROVIDERS
    source = "sample"
    if PROVIDERS_FILE.exists():
        try:
            with open(PROVIDERS_FILE, encoding="utf-8") as f:
                loaded = json.load(f)
            if isinstance(loaded, list) and loaded:
                providers = loaded
                source = "partner"
        except Exception:
            providers = SAMPLE_PROVIDERS
            source = "sample"
    _cache = {"providers": providers, "data_source": source}
    return _cache


def data_source() -> str:
    return _load()["data_source"]


def all_providers() -> List[Dict[str, Any]]:
    return _load()["providers"]


def cities() -> List[str]:
    return sorted(set(p.get("city", "") for p in all_providers() if p.get("city")))


def find_providers(specialty: str = "", city: str = "", mode: str = "",
                   language: str = "") -> List[Dict[str, Any]]:
    results = []
    for p in all_providers():
        if specialty and p.get("specialty") != specialty:
            continue
        if city and p.get("city", "").lower() != city.lower():
            continue
        if mode and mode not in p.get("modes", []):
            continue
        if language and language not in p.get("languages", []):
            continue
        item = dict(p)
        item["next_slots"] = available_slots(p, limit=6)
        results.append(item)
    return results


def get_provider(provider_id: str) -> Optional[Dict[str, Any]]:
    for p in all_providers():
        if p["id"] == provider_id:
            return p
    return None


def available_slots(provider: Dict[str, Any], days_ahead: int = 14,
                    limit: int = 20) -> List[str]:
    """
    Next open slots as 'YYYY-MM-DD HH:MM' strings, skipping anything already
    requested. Today's remaining slots are included; past times are not.
    """
    taken = set(store.taken_slots(provider["id"]))
    now = datetime.datetime.now()
    open_days = set(provider.get("days", [0, 1, 2, 3, 4]))
    hours = provider.get("hours", [])
    slots: List[str] = []

    for offset in range(days_ahead):
        day = now.date() + datetime.timedelta(days=offset)
        if day.weekday() not in open_days:
            continue
        for hhmm in hours:
            try:
                hour, minute = (int(x) for x in hhmm.split(":"))
            except ValueError:
                continue
            when = datetime.datetime.combine(day, datetime.time(hour, minute))
            if when <= now + datetime.timedelta(minutes=30):
                continue
            key = when.strftime("%Y-%m-%d %H:%M")
            if key in taken:
                continue
            slots.append(key)
            if len(slots) >= limit:
                return slots
    return slots


def request_appointment(profile_id: str, provider_id: str, slot: str,
                        reason: str = "") -> Dict[str, Any]:
    provider = get_provider(provider_id)
    if not provider:
        raise ValueError("Unknown provider.")
    if slot not in available_slots(provider, limit=200):
        raise store.SlotTaken("That slot is no longer available.")
    record = store.book_appointment(
        profile_id=profile_id,
        provider_id=provider_id,
        provider_name=provider["name"],
        specialty=provider.get("specialty", ""),
        slot=slot,
        reason=reason,
    )
    record["provider"] = provider
    record["confirmation_note"] = (
        "This is a request held in the Health app, not a confirmed hospital booking. "
        "The clinic confirms separately. If your symptoms worsen before then, "
        "do not wait for this appointment."
    )
    return record


def my_appointments(profile_id: str) -> List[Dict[str, Any]]:
    items = store.list_appointments(profile_id)
    for item in items:
        provider = get_provider(item["provider_id"])
        item["provider"] = provider or {}
    return items


def cancel(profile_id: str, appointment_id: str) -> bool:
    return store.cancel_appointment(profile_id, appointment_id)


# ---------------------------------------------------------------------------
# Live nearby facilities, from OpenStreetMap via Overpass
#
# OSM is a public map, not a medical register. It records that a building is
# tagged amenity=hospital; it says nothing about whether anyone there is any
# good, open today, or taking patients. So this returns places to look at on a
# map and nothing else: no ratings (there are none to have, and inventing them
# would be worse than useless on a health app), no booking, no phone-dialling.
# The UI carries that caveat as fineprint rather than burying it here.
#
# Nothing is scraped. Overpass is a documented public API with an open data
# licence; commercial directories are neither, and are not touched.
#
# The SERVER makes this call, not the browser — which means Overpass sees this
# machine's IP and a coordinate, never the user's IP, and connect-src can stay
# 'self'. The coordinate still leaves the device, which is why the client asks
# for geolocation permission explicitly before any of this runs.
#
#   HEALTH_OVERPASS_URL   override the endpoint (default: overpass-api.de)
#   HEALTH_OVERPASS_OFF   set to 1/true to disable live lookups entirely
# ---------------------------------------------------------------------------

OVERPASS_URL = os.getenv("HEALTH_OVERPASS_URL",
                         "https://overpass-api.de/api/interpreter").strip()
OVERPASS_OFF = os.getenv("HEALTH_OVERPASS_OFF", "").strip().lower() in ("1", "true", "yes")
OVERPASS_TIMEOUT = float(os.getenv("HEALTH_OVERPASS_TIMEOUT", "10"))
OVERPASS_RADIUS_M = int(os.getenv("HEALTH_OVERPASS_RADIUS_M", "8000"))
USER_AGENT = "HealthApp/1.0 (local-first family health app; OSM Overpass client)"

# The four amenity values that mean "somewhere a person can be seen". Kept as a
# fixed set rather than anything caller-supplied — it is interpolated into an
# Overpass QL regex, so it must never be able to carry user input.
AMENITIES = ("hospital", "clinic", "doctors", "dentist")
_AMENITY_RE = "^(" + "|".join(AMENITIES) + ")$"

# Overpass QL has no parameter binding, so a place name is interpolated into a
# quoted string literal. Anything outside this set is dropped rather than
# escaped: a city name has no use for quotes, braces, semicolons or newlines,
# and dropping is one rule to reason about instead of an escaping table.
_CITY_SAFE = re.compile(r"[^\w\s\-.'()]", re.UNICODE)

_overpass_cache: Dict[str, Tuple[float, List[Dict[str, Any]]]] = {}
_overpass_lock = threading.Lock()
OVERPASS_CACHE_TTL = 600.0


def _clean_place(name: str, limit: int = 60) -> str:
    return _CITY_SAFE.sub(" ", (name or "").strip())[:limit].strip()


def _haversine_m(lat1: float, lng1: float, lat2: float, lng2: float) -> int:
    r = 6371000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return int(round(2 * r * math.asin(math.sqrt(a))))


def maps_urls(name: str, lat: float, lng: float) -> Dict[str, str]:
    """Deep links only. Opening a map is the user's tap, and neither of these is
    a tel: URL — nothing here can start a phone call."""
    point = "%.6f,%.6f" % (lat, lng)
    label = urllib.parse.quote(name or "Clinic")
    return {
        "maps_url_google": "https://www.google.com/maps/search/?api=1&query=" + point,
        "maps_url_apple": "https://maps.apple.com/?ll=" + point + "&q=" + label,
    }


def _overpass_query(lat: Optional[float], lng: Optional[float],
                    city: str, limit: int, amenity: str = "") -> str:
    """Point search when we have coordinates, administrative-area search when we
    only have a city name. The area form keeps this to one service: geocoding
    the city through a second API would mean a second dependency, a second
    timeout and a second place for a lookup to leak.

    `amenity`, when given, must already be one of AMENITIES — it narrows the
    query at the source. Filtering afterwards instead loses the long tail: a
    dentist search would fetch the nearest N of everything, find no dentist
    among them, and fall back to sample data while real dentists sat just
    outside the window."""
    head = "[out:json][timeout:%d];" % int(OVERPASS_TIMEOUT)
    kinds = "^(%s)$" % amenity if amenity in AMENITIES else _AMENITY_RE
    if lat is not None and lng is not None:
        scope = "(around:%d,%.6f,%.6f)" % (OVERPASS_RADIUS_M, lat, lng)
        return (head +
                '(node["amenity"~"%s"]%s;way["amenity"~"%s"]%s;);'
                'out center %d;' % (kinds, scope, kinds, scope, limit * 3))
    safe_city = _clean_place(city)
    if not safe_city:
        return ""
    return (head +
            'area["name"="%s"]["boundary"="administrative"]->.a;'
            '(node["amenity"~"%s"](area.a);way["amenity"~"%s"](area.a););'
            'out center %d;' % (safe_city, kinds, kinds, limit * 3))


def _osm_card(element: Dict[str, Any], lat: Optional[float],
              lng: Optional[float]) -> Optional[Dict[str, Any]]:
    tags = element.get("tags") or {}
    name = (tags.get("name") or "").strip()
    if not name:
        return None          # an unnamed polygon is not something to send someone to
    center = element.get("center") or {}
    plat = element.get("lat", center.get("lat"))
    plng = element.get("lon", center.get("lon"))
    if plat is None or plng is None:
        return None
    plat, plng = float(plat), float(plng)
    card: Dict[str, Any] = {
        "id": "osm:%s/%s" % (element.get("type", "node"), element.get("id", "")),
        "name": name,
        "type": tags.get("amenity", "clinic"),
        "lat": plat,
        "lng": plng,
        "distance_m": None,
        "source": "osm",
        # Deliberately absent: rating, fee, next_slots. There is no honest value
        # for any of them here, and a card that looks bookable would lie.
        "area": (tags.get("addr:suburb") or tags.get("addr:neighbourhood") or "").strip(),
        "city": (tags.get("addr:city") or "").strip(),
    }
    card.update(maps_urls(name, plat, plng))
    if lat is not None and lng is not None:
        card["distance_m"] = _haversine_m(lat, lng, plat, plng)
    return card


def _fetch_overpass(query: str) -> List[Dict[str, Any]]:
    request = urllib.request.Request(
        OVERPASS_URL,
        data=urllib.parse.urlencode({"data": query}).encode("utf-8"),
        headers={"User-Agent": USER_AGENT,
                 "Content-Type": "application/x-www-form-urlencoded"},
    )
    with urllib.request.urlopen(request, timeout=OVERPASS_TIMEOUT) as response:
        payload = json.loads(response.read().decode("utf-8", "replace"))
    return payload.get("elements") or []


def nearby_providers(lat: Optional[float] = None, lng: Optional[float] = None,
                     city: str = "", query: str = "",
                     limit: int = 10) -> Dict[str, Any]:
    """Live facilities near a point (or in a city), falling back to the sample
    directory. Always returns a dict with `providers` and a `source` naming
    exactly where the list came from — the caller never has to guess, and the UI
    labels it for the user."""
    limit = max(1, min(int(limit or 10), 20))
    wanted = _clean_place(query, 40).lower()

    # A query naming one of the four amenity kinds narrows the search; anything
    # else is matched against the name after the fact. OSM's speciality tagging
    # is too patchy to filter on server-side without silently losing places.
    results: List[Dict[str, Any]] = []
    reason = ""
    if OVERPASS_OFF:
        reason = "disabled"
    elif lat is None and not _clean_place(city):
        reason = "no-location"
    else:
        overpass_query = _overpass_query(
            lat, lng, city, limit, amenity=wanted if wanted in AMENITIES else "")
        if not overpass_query:
            reason = "no-location"
        else:
            cache_key = overpass_query
            now = time.time()
            with _overpass_lock:
                hit = _overpass_cache.get(cache_key)
                if hit and now - hit[0] < OVERPASS_CACHE_TTL:
                    results = list(hit[1])
            if not results:
                try:
                    # Overpass is a free community service. One request per
                    # search, cached for ten minutes, is the polite shape.
                    elements = _fetch_overpass(overpass_query)
                    results = [c for c in (_osm_card(e, lat, lng) for e in elements) if c]
                    with _overpass_lock:
                        _overpass_cache[cache_key] = (now, list(results))
                        for key in [k for k, v in _overpass_cache.items()
                                    if now - v[0] > OVERPASS_CACHE_TTL]:
                            _overpass_cache.pop(key, None)
                except (urllib.error.URLError, urllib.error.HTTPError, OSError,
                        ValueError, json.JSONDecodeError) as exc:
                    # Timeout, rate limit, malformed JSON, no DNS — all the same
                    # answer to the user: no live data, here is the sample list.
                    reason = type(exc).__name__
                    results = []

    if wanted:
        if wanted in AMENITIES:
            results = [c for c in results if c["type"] == wanted]
        else:
            results = [c for c in results if wanted in c["name"].lower()]

    if results:
        results.sort(key=lambda c: (c["distance_m"] is None, c["distance_m"] or 0, c["name"]))
        return {"providers": results[:limit], "source": "osm", "fallback_reason": ""}

    # Requirement and safety both: never an empty screen where a sample list
    # would do, and never a sample list that pretends to be live.
    return {
        "providers": find_providers(city=city)[:limit],
        "source": "sample",
        "fallback_reason": reason or "no-results",
    }


def directory_meta() -> Dict[str, Any]:
    specs = sorted(set(p.get("specialty", "") for p in all_providers() if p.get("specialty")))
    return {
        "data_source": data_source(),
        "specialties": specs,
        "cities": cities(),
        "modes": [
            {"id": "in_person", "label": "In person"},
            {"id": "video", "label": "Video consult"},
        ],
        "notice": (
            "Sample directory — provider names are placeholders for demonstration. "
            "Drop a real partner list at data/providers.json to replace it."
            if data_source() == "sample" else
            "Partner directory loaded from data/providers.json."
        ),
    }
