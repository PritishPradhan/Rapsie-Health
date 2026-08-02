"""
Health body map knowledge base.

Each region carries four things, and only four:

  concerns   — what people commonly report in this area (plain language,
               never presented as a diagnosis)
  red_flags  — specific signs that should send someone to a doctor now
  questions  — what a clinician would ask, so the user arrives prepared
  specialty  — who normally sees this, used to filter the provider directory

The region ids here are the contract between the SVG in the browser and the
API. Changing an id means changing `static/index.html` too.
"""

from typing import Any, Dict, List, Optional

FRONT = "front"
BACK = "back"

REGIONS: Dict[str, Dict[str, Any]] = {
    # ---------------- head & neck ----------------
    "head": {
        "label": "Head",
        "side": FRONT,
        "specialty": "General physician",
        "concerns": [
            "Tension-type headache across the forehead or temples",
            "Migraine-type headache, often one-sided, with light sensitivity",
            "Sinus pressure behind the cheeks and forehead",
            "Dizziness or light-headedness",
        ],
        "red_flags": [
            "The worst headache of your life, starting suddenly",
            "Headache with fever and a stiff neck",
            "Headache after a head injury, with vomiting or drowsiness",
            "New confusion, weakness on one side, or slurred speech",
            "Headache that wakes you from sleep or is worse when lying flat",
        ],
        "questions": [
            "Did it start suddenly or build up gradually?",
            "Where exactly is it, and does it move?",
            "Anything that reliably triggers it — screens, skipped meals, poor sleep?",
            "Does light, sound or bending forward make it worse?",
        ],
    },
    "eyes": {
        "label": "Eyes",
        "side": FRONT,
        "specialty": "Ophthalmologist",
        "concerns": [
            "Digital eye strain from long screen sessions",
            "Redness, itching or watering",
            "Blurred vision when reading or looking at distance",
        ],
        "red_flags": [
            "Sudden loss of vision in one or both eyes",
            "Severe eye pain with redness and halos around lights",
            "Double vision that appears suddenly",
            "A curtain or shadow moving across your vision, or a shower of new floaters",
            "Chemical splash or a penetrating injury to the eye",
        ],
        "questions": [
            "One eye or both?",
            "Is your vision itself affected, or is it discomfort only?",
            "How many hours a day are you on a screen?",
            "Any discharge, and is it sticky in the morning?",
        ],
    },
    "ears": {
        "label": "Ears",
        "side": FRONT,
        "specialty": "ENT specialist",
        "concerns": [
            "Ear pain, often after a cold",
            "Blocked or muffled hearing",
            "Ringing in the ears (tinnitus), sometimes after loud headphone use",
        ],
        "red_flags": [
            "Sudden hearing loss in one ear",
            "Severe pain with fever and swelling behind the ear",
            "Discharge of blood or clear fluid after a head injury",
            "Severe spinning dizziness with vomiting that will not settle",
        ],
        "questions": [
            "One ear or both?",
            "Any recent cold, flight, swimming or very loud noise?",
            "Is hearing reduced, or is it pain only?",
        ],
    },
    "nose": {
        "label": "Nose & sinuses",
        "side": FRONT,
        "specialty": "ENT specialist",
        "concerns": [
            "Blocked or runny nose",
            "Sneezing and itching that comes and goes with seasons or dust",
            "Facial pressure over the cheeks or forehead",
            "Occasional nosebleeds in dry or hot weather",
        ],
        "red_flags": [
            "A nosebleed that will not stop after 20 minutes of firm pinching",
            "Facial swelling with fever and severe pain",
            "Clear fluid running from the nose after a head injury",
        ],
        "questions": [
            "How long has it lasted, and is it worse at a particular time of day?",
            "Any known dust, pollen or pet triggers?",
            "Is the discharge clear, or thick and coloured?",
        ],
    },
    "mouth": {
        "label": "Mouth, teeth & throat",
        "side": FRONT,
        "specialty": "Dentist",
        "concerns": [
            "Sore throat, often with a cold",
            "Toothache or sensitivity to hot and cold",
            "Bleeding gums when brushing",
            "Mouth ulcers",
        ],
        "red_flags": [
            "Difficulty breathing or swallowing your own saliva",
            "Swelling of the tongue, lips or throat",
            "Facial swelling with a toothache and fever",
            "A mouth ulcer or patch that has not healed in three weeks",
        ],
        "questions": [
            "Can you swallow normally?",
            "Is one side worse than the other?",
            "Any fever, or swollen glands in the neck?",
        ],
    },
    "neck": {
        "label": "Neck & throat",
        "side": FRONT,
        "specialty": "General physician",
        "concerns": [
            "Neck stiffness from posture, phone use or sleeping position",
            "Swollen glands during an infection",
            "Muscle strain that eases with movement and heat",
        ],
        "red_flags": [
            "Stiff neck with fever, headache and a rash",
            "Neck pain after a fall or road accident",
            "Neck pain with arm weakness, numbness or loss of grip",
            "A hard, fixed lump that keeps growing",
        ],
        "questions": [
            "Can you turn your head fully in both directions?",
            "Does it travel into your shoulder or arm?",
            "How is your workstation and pillow set up?",
        ],
    },

    # ---------------- torso, front ----------------
    "chest": {
        "label": "Chest",
        "side": FRONT,
        "specialty": "Cardiologist",
        "concerns": [
            "Tightness during anxiety or a panic episode",
            "Burning behind the breastbone after meals (acid reflux)",
            "Muscle or rib soreness that hurts on pressing or twisting",
            "Cough-related soreness",
        ],
        "red_flags": [
            "Crushing or heavy chest pain, especially with sweating or nausea",
            "Chest pain spreading to the jaw, neck, back or left arm",
            "Chest pain with breathlessness or fainting",
            "Coughing up blood",
            "Sudden sharp chest pain with sudden breathlessness",
        ],
        "questions": [
            "Does it change with breathing, movement, or pressing the spot?",
            "Does it come on with exertion and settle with rest?",
            "How long does an episode last?",
            "Any history of heart disease, diabetes, high blood pressure or smoking?",
        ],
    },
    "lungs": {
        "label": "Breathing",
        "side": FRONT,
        "specialty": "Pulmonologist",
        "concerns": [
            "Cough after a viral infection",
            "Wheezing or breathlessness on exertion",
            "Chest congestion",
        ],
        "red_flags": [
            "Struggling to speak a full sentence because of breathlessness",
            "Blue lips or fingertips",
            "Coughing up blood",
            "Breathlessness that starts suddenly, especially with calf pain or swelling",
            "A cough lasting more than three weeks with weight loss or night sweats",
        ],
        "questions": [
            "Is it worse at night, in the morning, or on exertion?",
            "Dry cough or productive, and what colour?",
            "Any known asthma, allergies, or exposure to smoke or dust?",
        ],
    },
    "upper_abdomen": {
        "label": "Upper abdomen",
        "side": FRONT,
        "specialty": "Gastroenterologist",
        "concerns": [
            "Acidity, bloating or burning after meals",
            "Nausea",
            "Discomfort after oily or spicy food",
            "Pain that eases after eating, or worsens on an empty stomach",
        ],
        "red_flags": [
            "Vomiting blood, or vomit that looks like coffee grounds",
            "Black, tarry stools",
            "Severe pain that spreads to the back and will not ease",
            "Yellowing of the eyes or skin",
            "Pain with fever and a rigid, board-like abdomen",
        ],
        "questions": [
            "Does eating make it better or worse?",
            "Any pattern with specific foods, alcohol or painkillers?",
            "Any weight loss you did not intend?",
        ],
    },
    "lower_abdomen": {
        "label": "Lower abdomen",
        "side": FRONT,
        "specialty": "General physician",
        "concerns": [
            "Cramping with bowel changes",
            "Constipation or loose stools",
            "Burning or urgency when passing urine",
            "Period-related cramps",
        ],
        "red_flags": [
            "Severe pain that started suddenly and is getting worse",
            "Pain in the lower right side with fever and vomiting",
            "Blood in stool or urine",
            "Not passing urine at all",
            "Any severe abdominal pain during pregnancy",
        ],
        "questions": [
            "Where exactly, and does it stay in one place?",
            "Any change in bowel or bladder habits?",
            "For periods — is this different from your usual pattern?",
        ],
    },
    "pelvis": {
        "label": "Pelvis & groin",
        "side": FRONT,
        "specialty": "General physician",
        "concerns": [
            "Groin strain after sport or lifting",
            "Urinary discomfort",
            "Menstrual or reproductive-health questions",
        ],
        "red_flags": [
            "Sudden severe testicular pain, with or without swelling",
            "Inability to pass urine with a painful, full bladder",
            "Heavy vaginal bleeding with dizziness or fainting",
            "Groin pain with fever and a spreading red area",
        ],
        "questions": [
            "Did it start with a specific movement or injury?",
            "Any fever, discharge or urinary symptoms?",
            "Is there a visible lump or swelling?",
        ],
    },

    # ---------------- limbs ----------------
    "shoulder": {
        "label": "Shoulders",
        "side": FRONT,
        "specialty": "Orthopaedic surgeon",
        "concerns": [
            "Aching from desk posture or carrying a heavy bag",
            "Pain when lifting the arm overhead",
            "Stiffness that is worst in the morning",
        ],
        "red_flags": [
            "Shoulder deformity or inability to move the arm after an injury",
            "Left shoulder or arm pain with chest tightness or sweating",
            "Sudden severe weakness in the arm",
        ],
        "questions": [
            "Which movements hurt most?",
            "Can you sleep on that side?",
            "Any fall, or a recent change in training or workload?",
        ],
    },
    "arm": {
        "label": "Arms & elbows",
        "side": FRONT,
        "specialty": "Orthopaedic surgeon",
        "concerns": [
            "Elbow pain from repetitive gripping or typing",
            "Muscle soreness after unfamiliar exercise",
            "Tingling running down the arm",
        ],
        "red_flags": [
            "Arm pain with chest discomfort, sweating or breathlessness",
            "Obvious deformity after a fall",
            "A limb that is cold, pale or numb",
            "Rapidly spreading redness and swelling with fever",
        ],
        "questions": [
            "Does it follow a particular activity?",
            "Any numbness, and if so, which fingers?",
            "Is grip strength affected?",
        ],
    },
    "hand": {
        "label": "Wrists & hands",
        "side": FRONT,
        "specialty": "Orthopaedic surgeon",
        "concerns": [
            "Wrist ache from mouse, keyboard or phone use",
            "Tingling in the thumb and first fingers, worse at night",
            "Joint stiffness in the morning",
        ],
        "red_flags": [
            "Sudden inability to move fingers after an injury",
            "A hand that is cold, white or blue",
            "Deep spreading infection after a cut or bite",
        ],
        "questions": [
            "Which fingers exactly?",
            "Does shaking the hand relieve it?",
            "How many hours a day are you typing or on a phone?",
        ],
    },
    "hip": {
        "label": "Hips",
        "side": FRONT,
        "specialty": "Orthopaedic surgeon",
        "concerns": [
            "Hip stiffness from long sitting",
            "Pain on the outer hip when lying on that side",
            "Groin ache when walking or climbing stairs",
        ],
        "red_flags": [
            "Unable to bear weight after a fall",
            "Hip pain with fever",
            "The leg looks shorter or turned outward after an injury",
        ],
        "questions": [
            "Front, side or back of the hip?",
            "How long can you walk before it starts?",
            "How many hours do you sit each day?",
        ],
    },
    "knee": {
        "label": "Knees",
        "side": FRONT,
        "specialty": "Orthopaedic surgeon",
        "concerns": [
            "Pain around the kneecap when climbing stairs or squatting",
            "Stiffness after sitting for a long time",
            "Swelling after activity",
        ],
        "red_flags": [
            "The knee gave way or locked and will not straighten",
            "A hot, red, very swollen knee with fever",
            "Unable to bear weight after a twist or fall",
        ],
        "questions": [
            "Was there a specific twist, pop or fall?",
            "Does it swell, and how soon after activity?",
            "Which movements set it off?",
        ],
    },
    "leg": {
        "label": "Legs & calves",
        "side": FRONT,
        "specialty": "General physician",
        "concerns": [
            "Muscle cramps, often at night",
            "Heaviness after standing all day",
            "Shin soreness after running",
        ],
        "red_flags": [
            "One calf that is swollen, warm and painful",
            "Leg pain with sudden breathlessness or chest pain",
            "A leg that is cold, pale and numb",
            "Spreading redness with fever",
        ],
        "questions": [
            "One leg or both?",
            "Any long travel, surgery or bed rest recently?",
            "Does it ease with walking or with rest?",
        ],
    },
    "foot": {
        "label": "Ankles & feet",
        "side": FRONT,
        "specialty": "Orthopaedic surgeon",
        "concerns": [
            "Heel pain that is worst on the first steps of the day",
            "Ankle sprain after a twist",
            "Swelling after long standing or travel",
        ],
        "red_flags": [
            "Unable to take four steps after an injury",
            "A foot wound that is not healing, especially with diabetes",
            "Sudden numbness or a cold, pale foot",
        ],
        "questions": [
            "Was there a twist or a fall?",
            "Worse on first steps in the morning, or after activity?",
            "What footwear do you use most?",
        ],
    },

    # ---------------- whole body / systemic ----------------
    "skin": {
        "label": "Skin",
        "side": FRONT,
        "specialty": "Dermatologist",
        "concerns": [
            "Rash, itching or dryness",
            "Acne",
            "Fungal patches in warm, damp areas",
            "Hair or scalp changes",
        ],
        "red_flags": [
            "A rash that does not fade when pressed with a glass, with fever",
            "Blistering or peeling of the skin, especially around the mouth or eyes",
            "A mole that is changing shape, colour or size, or bleeding",
            "Rapidly spreading redness with severe pain and fever",
        ],
        "questions": [
            "Where did it start and how has it spread?",
            "Any new soap, medicine, food or fabric?",
            "Is it itchy, painful, or neither?",
        ],
    },
    "mind": {
        "label": "Mind & mood",
        "side": FRONT,
        "specialty": "Mental health professional",
        "concerns": [
            "Exam or deadline stress that will not switch off",
            "Poor sleep, racing thoughts at night",
            "Low mood, loss of interest, or exhaustion that rest does not fix",
            "Panic episodes with a racing heart",
        ],
        "red_flags": [
            "Thoughts of ending your life or hurting yourself",
            "Feeling unsafe, or unable to keep yourself safe",
            "Hearing or seeing things others do not",
            "Not eating or drinking for more than a day",
        ],
        "questions": [
            "How long has this been going on?",
            "What has changed recently — study load, work, sleep, relationships?",
            "Is it affecting eating, sleeping, or getting through the day?",
            "Is there anyone you can tell today?",
        ],
    },
    "general": {
        "label": "Whole body / fever",
        "side": FRONT,
        "specialty": "General physician",
        "concerns": [
            "Fever with body aches",
            "Fatigue that rest does not clear",
            "Loss of appetite",
            "Dehydration in hot weather",
        ],
        "red_flags": [
            "Fever with a stiff neck, confusion or a non-fading rash",
            "Fever lasting more than five days",
            "Unable to keep fluids down, or not passing urine",
            "Unexplained weight loss with night sweats",
        ],
        "questions": [
            "How high is the fever and how have you measured it?",
            "Any travel, mosquito exposure, or sick contacts?",
            "Are you able to eat and drink normally?",
        ],
    },

    # ---------------- back view ----------------
    "back_head": {
        "label": "Back of head",
        "side": BACK,
        "specialty": "General physician",
        "concerns": [
            "Tightness at the base of the skull from posture",
            "Headache that starts in the neck and spreads upward",
        ],
        "red_flags": [
            "Sudden severe pain at the back of the head",
            "Pain with fever and neck stiffness",
            "New pain after a head or neck injury",
        ],
        "questions": [
            "Does it start after long screen time?",
            "Is neck movement restricted?",
        ],
    },
    "upper_back": {
        "label": "Upper back & shoulder blades",
        "side": BACK,
        "specialty": "Physiotherapist",
        "concerns": [
            "Aching between the shoulder blades from desk posture",
            "Muscle knots that are tender to press",
            "Stiffness after long study or driving sessions",
        ],
        "red_flags": [
            "Upper back pain with chest tightness, sweating or breathlessness",
            "Pain after a significant fall",
            "Pain with fever and weight loss",
        ],
        "questions": [
            "How long do you sit in one position?",
            "Is it worse at the end of the day?",
            "Does it change with breathing?",
        ],
    },
    "mid_back": {
        "label": "Mid back",
        "side": BACK,
        "specialty": "Physiotherapist",
        "concerns": [
            "Postural ache",
            "Stiffness on twisting",
            "Rib-related soreness after coughing",
        ],
        "red_flags": [
            "Band-like pain around the chest with leg weakness",
            "Pain with loss of bladder or bowel control",
            "Night pain that wakes you, with weight loss",
        ],
        "questions": [
            "Does it wrap around toward the front?",
            "Any numbness or weakness in the legs?",
        ],
    },
    "lower_back": {
        "label": "Lower back",
        "side": BACK,
        "specialty": "Orthopaedic surgeon",
        "concerns": [
            "Mechanical low back pain from lifting or long sitting",
            "Stiffness that eases with gentle movement",
            "Pain that travels into the buttock",
        ],
        "red_flags": [
            "Numbness around the groin or inner thighs (saddle area)",
            "New loss of bladder or bowel control",
            "Progressive leg weakness",
            "Back pain with fever, or after a significant fall",
            "Night pain with unexplained weight loss",
        ],
        "questions": [
            "Does it travel below the knee?",
            "Any numbness, tingling or weakness in the legs?",
            "What position makes it best and worst?",
        ],
    },
    "glutes": {
        "label": "Hips & glutes (back)",
        "side": BACK,
        "specialty": "Physiotherapist",
        "concerns": [
            "Deep buttock ache from prolonged sitting",
            "Pain radiating down the back of the leg",
        ],
        "red_flags": [
            "Numbness in the saddle area",
            "Leg weakness that is getting worse",
            "Fever with a swollen, red, painful area",
        ],
        "questions": [
            "Does sitting make it worse?",
            "How far down the leg does it travel?",
        ],
    },
    "hamstring": {
        "label": "Back of thighs",
        "side": BACK,
        "specialty": "Physiotherapist",
        "concerns": [
            "Hamstring tightness or strain after sprinting",
            "Pulling sensation when bending forward",
        ],
        "red_flags": [
            "A sudden pop with immediate inability to walk",
            "Large bruising with severe swelling",
            "Numbness in the leg",
        ],
        "questions": [
            "Was there a sudden pop, or did it build gradually?",
            "Can you walk normally?",
        ],
    },
    "calf": {
        "label": "Calves & heels (back)",
        "side": BACK,
        "specialty": "Orthopaedic surgeon",
        "concerns": [
            "Calf tightness after running or long standing",
            "Achilles tendon soreness above the heel",
            "Night cramps",
        ],
        "red_flags": [
            "One calf swollen, warm, red and painful",
            "A sudden snap at the back of the ankle with inability to push off",
            "Calf pain with sudden breathlessness",
        ],
        "questions": [
            "One leg or both?",
            "Any recent long travel or immobility?",
            "Did a specific movement trigger it?",
        ],
    },
}

# Sub-areas offered when a broad region is selected, so the head does not need
# five overlapping SVG shapes.
SUBREGIONS: Dict[str, List[str]] = {
    "head": ["eyes", "ears", "nose", "mouth", "mind"],
    "chest": ["lungs"],
    "neck": ["mouth"],
}


def get_region(region_id: str) -> Optional[Dict[str, Any]]:
    region = REGIONS.get(region_id)
    if not region:
        return None
    out = dict(region)
    out["id"] = region_id
    out["subregions"] = [
        {"id": sid, "label": REGIONS[sid]["label"]}
        for sid in SUBREGIONS.get(region_id, [])
        if sid in REGIONS
    ]
    return out


def list_regions(side: str = "") -> List[Dict[str, Any]]:
    items = []
    for rid, region in REGIONS.items():
        if side and region["side"] != side:
            continue
        items.append({"id": rid, "label": region["label"], "side": region["side"],
                      "specialty": region["specialty"]})
    return sorted(items, key=lambda r: r["label"])


def specialties() -> List[str]:
    return sorted(set(r["specialty"] for r in REGIONS.values()))
