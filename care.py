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
from pathlib import Path
from typing import Any, Dict, List, Optional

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
