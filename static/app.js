/* Health front end. No framework, no build step. */
(function () {
  "use strict";

  const $  = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  /* The logo-image error handler that used to live here is gone with the image.
     The brand mark is an inline <svg><use> in index.html now, so there is no
     request to fail and nothing to remove when it does. */

  /* =========================================================   MOVE SECTION – Demo-ready planned routines   Goal: Busy students & office workers
     =========================================================
     Three hand-authored plans, one tap each, no form to fill. Steps are
     written in everyday language with the cue inside the step itself, so a
     person never has to wonder how to do a move.

     This array is the English source AND the structure: ids, durations and the
     number of steps in each phase live here only. Translations sit in
     DEMO_MOVE_TEXT below and supply display strings only, so a language can
     never add, drop or reorder a movement. */
  const DEMO_MOVE_PLANS = [
    {
      id: "desk_reset",
      title: "Desk / Office Reset",
      duration: 12,
      tag: "Office",
      goal: "Undo hours of sitting — shoulders, hips and eyes",
      steps: {
        warm_up: [
          "Neck rolls – 30 seconds each side (slow; chin to the collar bone, no clicking)",
          "Shoulder rolls – 20 times (up, back and down — the direction that undoes slouching)",
          "Seated spinal twist – 20 seconds each side (feet flat, turn and look over your shoulder)"
        ],
        main: [
          "Chair sit-to-stands – 12 reps (touch the seat lightly, stand tall between reps)",
          "Wall push-ups – 12 reps (hands on the wall, body in one straight line)",
          "Standing hip circles – 30 seconds each side (hands on hips, big easy circles)",
          "Calf raises – 20 reps (rise tall, lower slowly — free leg work after sitting)"
        ],
        cool_down: [
          "Forward fold – 30 seconds (soft knees, let the head hang heavy)",
          "Deep breathing – 5 slow breaths (in through the nose, out slowly)"
        ]
      },
      tip: "Too easy? Do a second round of the main moves. Too tired today? Just do the warm-up — three minutes of neck and shoulder work is still a win."
    },
    {
      id: "hostel_quick",
      title: "Student Hostel Quick Move",
      duration: 15,
      tag: "Student",
      goal: "Energy and posture in a small room",
      steps: {
        warm_up: [
          "March in place – 45 seconds (swing the arms, lift knees to hip height)",
          "Arm swings – 20 seconds (cross in front, open wide)",
          "Easy squats – 10 reps (slow pace, just waking the legs up)"
        ],
        main: [
          "Squats – 15 reps (feet shoulder-width, sit back like a chair)",
          "Push-ups – 10–12 reps (knees down is fine; hands under the shoulders)",
          "Glute bridge – 15 reps (heels close to you, squeeze at the top)",
          "Plank – 20–30 seconds (one straight line; stop if the hips sag)",
          "Reverse lunges – 8 each leg (step back, back knee drops; hold the bed for balance)"
        ],
        cool_down: [
          "Child's pose – 40 seconds (sit back on the heels, reach the arms forward, breathe)",
          "Slow breathing – 5 breaths"
        ]
      },
      tip: "No space or no noise? March instead of jumping, and do push-ups with hands on the bed — a higher surface is easier."
    },
    {
      id: "full_energy",
      title: "Full Body Energy",
      duration: 20,
      tag: "Full Body",
      goal: "Strength and a real mood lift, head to toe",
      steps: {
        warm_up: [
          "March in place – 45 seconds (add the arms after the first 20)",
          "Arm circles – 30 seconds (small circles first, then bigger ones)",
          "Hip openers – 30 seconds each side (lift the knee up and out, slow and controlled)"
        ],
        main: [
          "Squats – 15 reps (sit back, chest up; a chair behind you is fine)",
          "Push-ups – 12 reps (knees down allowed; hands on a desk makes it easier)",
          "Walking lunges – 8 each leg (step long, back knee reaches for the floor)",
          "Superman hold – 20 seconds (lift arms and legs a few centimetres; don't strain the neck)",
          "Plank – 30 seconds (tighten the middle; stop the moment the hips drop)",
          "Glute bridge – 15 reps (squeeze at the top, lower slowly)"
        ],
        cool_down: [
          "Hamstring stretch – 30 seconds each side (foot on a bed or chair, lean forward with a flat back)",
          "Chest opener – 30 seconds (clasp hands behind the back, open the chest)",
          "Deep breathing – 6 slow breaths"
        ]
      },
      tip: "First week: pause a few seconds between moves. Once it feels easy, chain the moves together and do two rounds of the main block."
    }
  ];

  /* Display text for the plans above, keyed by plan id then language.
     These live here rather than in the server's i18n packs for two reasons:
     the ready-made plans are the offline story, so their text must not depend
     on an /api/ui fetch having succeeded; and flat keys would have to encode a
     step's position (demo_desk_reset_main_2), which silently renumbers the
     moment a step is inserted.

     Step arrays are zipped onto the English source by position, so they must
     stay the same length and order. Anything missing — a language, a plan, a
     phase or a single step — falls through to the English above rather than
     rendering blank. Digits stay ASCII so a dose reads the same in every
     script; only the words around them are translated. */
  const DEMO_MOVE_TEXT = {
    desk_reset: {
      "hi-IN": {
        title: "डेस्क / ऑफ़िस रीसेट",
        tag: "ऑफ़िस",
        goal: "घंटों बैठने का असर हटाएँ — कंधे, कूल्हे और आँखें",
        steps: {
          warm_up: [
            "गर्दन घुमाना – 30 सेकंड प्रत्येक ओर (धीरे; ठोड़ी कॉलर बोन की ओर, कोई झटका नहीं)",
            "कंधे घुमाना – 20 बार (ऊपर, पीछे और नीचे — यही दिशा झुकी पीठ को ठीक करती है)",
            "बैठकर रीढ़ का मोड़ – 20 सेकंड प्रत्येक ओर (पैर ज़मीन पर, मुड़कर कंधे के ऊपर से देखें)"
          ],
          main: [
            "कुर्सी से उठना-बैठना – 12 बार (सीट को हल्के से छुएँ, बीच में सीधे खड़े हों)",
            "दीवार पुश-अप – 12 बार (हाथ दीवार पर, शरीर एक सीधी रेखा में)",
            "खड़े होकर कूल्हे घुमाना – 30 सेकंड प्रत्येक ओर (हाथ कमर पर, बड़े और आराम से चक्कर)",
            "पंजों पर उठना – 20 बार (ऊँचा उठें, धीरे नीचे आएँ — बैठने के बाद पैरों की मुफ़्त कसरत)"
          ],
          cool_down: [
            "आगे झुकना – 30 सेकंड (घुटने हल्के मुड़े, सिर को ढीला लटकने दें)",
            "गहरी साँस – 5 धीमी साँसें (नाक से लें, धीरे-धीरे छोड़ें)"
          ]
        },
        tip: "बहुत आसान लगा? मुख्य हिस्सा दोबारा करें। आज बहुत थके हैं? सिर्फ़ वार्म-अप कर लें — गर्दन और कंधों की तीन मिनट की कसरत भी फ़ायदा है।"
      },
      "bn-IN": {
        title: "ডেস্ক / অফিস রিসেট",
        tag: "অফিস",
        goal: "ঘণ্টার পর ঘণ্টা বসার প্রভাব কাটান — কাঁধ, নিতম্ব ও চোখ",
        steps: {
          warm_up: [
            "ঘাড় ঘোরানো – 30 সেকেন্ড প্রতি দিকে (ধীরে; থুতনি কলারবোনের দিকে, ঝাঁকুনি নয়)",
            "কাঁধ ঘোরানো – 20 বার (উপরে, পিছনে ও নিচে — এই দিকটাই ঝুঁকে পড়া ঠিক করে)",
            "বসে মেরুদণ্ড মোচড় – 20 সেকেন্ড প্রতি দিকে (পা মেঝেতে, ঘুরে কাঁধের উপর দিয়ে তাকান)"
          ],
          main: [
            "চেয়ারে বসা-ওঠা – 12 বার (সিট হালকা ছুঁয়ে যান, মাঝে সোজা হয়ে দাঁড়ান)",
            "দেয়াল পুশ-আপ – 12 বার (হাত দেয়ালে, শরীর এক সরলরেখায়)",
            "দাঁড়িয়ে নিতম্ব ঘোরানো – 30 সেকেন্ড প্রতি দিকে (হাত কোমরে, বড় ও সহজ চক্কর)",
            "পায়ের পাতায় ওঠা – 20 বার (উঁচু হয়ে উঠুন, ধীরে নামুন — বসার পরে পায়ের সহজ কাজ)"
          ],
          cool_down: [
            "সামনে ঝোঁকা – 30 সেকেন্ড (হাঁটু সামান্য বাঁকা, মাথা আলগা ঝুলতে দিন)",
            "গভীর শ্বাস – 5টি ধীর শ্বাস (নাক দিয়ে নিন, ধীরে ছাড়ুন)"
          ]
        },
        tip: "খুব সহজ লাগছে? মূল অংশটা আরেকবার করুন। আজ খুব ক্লান্ত? শুধু ওয়ার্ম-আপটুকু করুন — ঘাড় আর কাঁধের তিন মিনিটের কাজও লাভ।"
      }
    },

    hostel_quick: {
      "hi-IN": {
        title: "हॉस्टल क्विक मूव",
        tag: "छात्र",
        goal: "छोटे कमरे में ऊर्जा और सही पोस्चर",
        steps: {
          warm_up: [
            "एक जगह मार्च – 45 सेकंड (बाँहें हिलाएँ, घुटने कमर तक उठाएँ)",
            "बाँहें झुलाना – 20 सेकंड (सामने क्रॉस करें, फिर चौड़ा खोलें)",
            "आसान स्क्वाट – 10 बार (धीमी गति, बस पैरों को जगाने के लिए)"
          ],
          main: [
            "स्क्वाट – 15 बार (पैर कंधे जितने चौड़े, कुर्सी पर बैठने जैसे पीछे जाएँ)",
            "पुश-अप – 10–12 बार (घुटने ज़मीन पर भी ठीक है; हाथ कंधों के नीचे)",
            "ग्लूट ब्रिज – 15 बार (एड़ियाँ पास रखें, ऊपर जाकर दबाएँ)",
            "प्लैंक – 20–30 सेकंड (एक सीधी रेखा; कूल्हे झुकें तो रोक दें)",
            "रिवर्स लंज – 8 प्रत्येक पैर (पीछे कदम रखें, पिछला घुटना नीचे; संतुलन के लिए बिस्तर पकड़ें)"
          ],
          cool_down: [
            "बालासन – 40 सेकंड (एड़ियों पर बैठें, बाँहें आगे बढ़ाएँ, साँस लेते रहें)",
            "धीमी साँस – 5 साँसें"
          ]
        },
        tip: "जगह कम है या आवाज़ नहीं कर सकते? कूदने की जगह मार्च करें, और पुश-अप बिस्तर पर हाथ रखकर करें — ऊँची सतह आसान पड़ती है।"
      },
      "bn-IN": {
        title: "হস্টেল কুইক মুভ",
        tag: "ছাত্র",
        goal: "ছোট ঘরে এনার্জি আর ভালো পশ্চার",
        steps: {
          warm_up: [
            "এক জায়গায় মার্চ – 45 সেকেন্ড (হাত দোলান, হাঁটু কোমর পর্যন্ত তুলুন)",
            "হাত দোলানো – 20 সেকেন্ড (সামনে ক্রস করুন, তারপর চওড়া করে খুলুন)",
            "সহজ স্কোয়াট – 10 বার (ধীর গতিতে, শুধু পা জাগানোর জন্য)"
          ],
          main: [
            "স্কোয়াট – 15 বার (পা কাঁধ-চওড়া, চেয়ারে বসার মতো পিছনে যান)",
            "পুশ-আপ – 10–12 বার (হাঁটু মেঝেতে রাখলেও চলবে; হাত কাঁধের নিচে)",
            "গ্লুট ব্রিজ – 15 বার (গোড়ালি কাছে রাখুন, উপরে গিয়ে চাপুন)",
            "প্ল্যাঙ্ক – 20–30 সেকেন্ড (এক সরলরেখা; নিতম্ব ঝুলে গেলে থামুন)",
            "রিভার্স লাঞ্জ – 8 প্রতি পায়ে (পিছনে পা দিন, পিছনের হাঁটু নামবে; ভারসাম্যের জন্য বিছানা ধরুন)"
          ],
          cool_down: [
            "শিশু আসন – 40 সেকেন্ড (গোড়ালির উপর বসুন, হাত সামনে বাড়ান, শ্বাস নিন)",
            "ধীর শ্বাস – 5টি শ্বাস"
          ]
        },
        tip: "জায়গা কম বা শব্দ করা যাবে না? লাফানোর বদলে মার্চ করুন, আর বিছানায় হাত রেখে পুশ-আপ করুন — উঁচু জায়গা সহজ।"
      }
    },

    full_energy: {
      "hi-IN": {
        title: "फ़ुल बॉडी एनर्जी",
        tag: "पूरा शरीर",
        goal: "सिर से पैर तक ताक़त और मन में सच्ची ताज़गी",
        steps: {
          warm_up: [
            "एक जगह मार्च – 45 सेकंड (पहले 20 सेकंड के बाद बाँहें भी जोड़ें)",
            "बाँहों के चक्कर – 30 सेकंड (पहले छोटे चक्कर, फिर बड़े)",
            "कूल्हे खोलना – 30 सेकंड प्रत्येक ओर (घुटना ऊपर और बाहर उठाएँ, धीरे और संभालकर)"
          ],
          main: [
            "स्क्वाट – 15 बार (पीछे बैठें, छाती ऊपर; पीछे कुर्सी रखी हो तो ठीक है)",
            "पुश-अप – 12 बार (घुटने ज़मीन पर चलेंगे; हाथ मेज़ पर रखने से आसान हो जाता है)",
            "वॉकिंग लंज – 8 प्रत्येक पैर (लंबा कदम, पिछला घुटना ज़मीन की ओर)",
            "सुपरमैन होल्ड – 20 सेकंड (बाँहें और पैर कुछ सेंटीमीटर उठाएँ; गर्दन पर ज़ोर न डालें)",
            "प्लैंक – 30 सेकंड (पेट कसें; कूल्हे गिरते ही रोक दें)",
            "ग्लूट ब्रिज – 15 बार (ऊपर जाकर दबाएँ, धीरे नीचे आएँ)"
          ],
          cool_down: [
            "हैमस्ट्रिंग स्ट्रेच – 30 सेकंड प्रत्येक ओर (पैर बिस्तर या कुर्सी पर, पीठ सीधी रखकर आगे झुकें)",
            "छाती खोलना – 30 सेकंड (पीठ के पीछे हाथ बाँधें, छाती खोलें)",
            "गहरी साँस – 6 धीमी साँसें"
          ]
        },
        tip: "पहले हफ़्ते: हर मूव के बीच कुछ सेकंड रुकें। जब आसान लगने लगे, मूव को बिना रुके जोड़ें और मुख्य हिस्सा दो बार करें।"
      },
      "bn-IN": {
        title: "ফুল বডি এনার্জি",
        tag: "সারা শরীর",
        goal: "মাথা থেকে পা পর্যন্ত শক্তি আর মন ভালো করা",
        steps: {
          warm_up: [
            "এক জায়গায় মার্চ – 45 সেকেন্ড (প্রথম 20 সেকেন্ডের পরে হাতও যোগ করুন)",
            "হাতের চক্কর – 30 সেকেন্ড (আগে ছোট চক্কর, তারপর বড়)",
            "নিতম্ব খোলা – 30 সেকেন্ড প্রতি দিকে (হাঁটু উপরে ও বাইরে তুলুন, ধীরে ও সামলে)"
          ],
          main: [
            "স্কোয়াট – 15 বার (পিছনে বসুন, বুক উঁচু; পিছনে চেয়ার থাকলেও চলবে)",
            "পুশ-আপ – 12 বার (হাঁটু মেঝেতে রাখা চলবে; টেবিলে হাত রাখলে সহজ হয়)",
            "ওয়াকিং লাঞ্জ – 8 প্রতি পায়ে (লম্বা পা ফেলুন, পিছনের হাঁটু মেঝের দিকে নামুক)",
            "সুপারম্যান হোল্ড – 20 সেকেন্ড (হাত ও পা কয়েক সেন্টিমিটার তুলুন; ঘাড়ে চাপ দেবেন না)",
            "প্ল্যাঙ্ক – 30 সেকেন্ড (পেট শক্ত করুন; নিতম্ব নেমে গেলেই থামুন)",
            "গ্লুট ব্রিজ – 15 বার (উপরে গিয়ে চাপুন, ধীরে নামুন)"
          ],
          cool_down: [
            "হ্যামস্ট্রিং স্ট্রেচ – 30 সেকেন্ড প্রতি দিকে (পা বিছানা বা চেয়ারে, পিঠ সোজা রেখে সামনে ঝুঁকুন)",
            "বুক খোলা – 30 সেকেন্ড (পিঠের পিছনে হাত জড়ো করুন, বুক খুলুন)",
            "গভীর শ্বাস – 6টি ধীর শ্বাস"
          ]
        },
        tip: "প্রথম সপ্তাহ: প্রতিটি মুভের মাঝে কয়েক সেকেন্ড থামুন। সহজ লাগতে শুরু করলে মুভগুলি একসঙ্গে জুড়ুন আর মূল অংশ দুবার করুন।"
      }
    }
  };

  /* The English plan with its translated display strings laid over the top.
     Never mutates the source, so switching away from a language and back
     restores the English exactly. Structural fields (id, duration, step count)
     always come from the source, never from the translation. */
  function localizedDemoPlan(plan) {
    const tr = DEMO_MOVE_TEXT[plan.id] && DEMO_MOVE_TEXT[plan.id][state.lang];
    if (!tr) return plan;
    const steps = {};
    Object.keys(plan.steps).forEach(ph => {
      const src = plan.steps[ph], loc = (tr.steps && tr.steps[ph]) || [];
      // Per-step fallback: a half-finished phase renders the translated steps
      // it has and English for the rest, instead of dropping a movement.
      steps[ph] = src.map((s, i) => loc[i] || s);
    });
    return Object.assign({}, plan, tr, { id: plan.id, duration: plan.duration, steps: steps });
  }

  const LS = {
    profile: "health.profile",
    lang: "health.lang",
    langChosen: "health.langChosen",
    region: "health.regioncode",
    sex: "health.sex",
  };

  /* The app used to store these under an "iem." prefix. Carry anything the user
     already had across to the new keys once, so the rename does not silently
     log them out of their own profile. */
  (function migrateStorageKeys() {
    const moved = [
      ["iem.profile", LS.profile], ["iem.lang", LS.lang],
      ["iem.regioncode", LS.region], ["iem.sex", LS.sex],
    ];
    try {
      moved.forEach(pair => {
        const old = localStorage.getItem(pair[0]);
        if (old !== null && localStorage.getItem(pair[1]) === null) {
          localStorage.setItem(pair[1], old);
        }
        if (old !== null) localStorage.removeItem(pair[0]);
      });
    } catch (e) { /* private mode / storage disabled — nothing to migrate */ }
  })();

  /* Language packs we can actually serve, keyed by base code. First boot follows
     the device instead of defaulting everyone to English. The moment the user
     picks from #langSelect, LS.langChosen pins their choice and this stops
     having any say. navigator-only, so it works with the server unreachable. */
  const LANG_BY_BASE = {
    en: "en-IN", hi: "hi-IN", bn: "bn-IN", ta: "ta-IN", te: "te-IN",
    mr: "mr-IN", gu: "gu-IN", kn: "kn-IN", ml: "ml-IN", pa: "pa-IN",
    or: "or-IN", as: "as-IN", ur: "ur-IN", ne: "ne-NP", ar: "ar-SA",
    es: "es-ES", fr: "fr-FR",
  };

  function detectLang() {
    try {
      if (localStorage.getItem(LS.langChosen)) return "en-IN";
      const nav = (navigator.languages && navigator.languages.length)
        ? navigator.languages
        : [navigator.language];
      for (const raw of nav) {
        if (!raw) continue;
        const base = String(raw).replace("_", "-").toLowerCase().split("-")[0];
        if (LANG_BY_BASE[base]) return LANG_BY_BASE[base];
      }
    } catch (e) { /* no navigator or storage — fall through to English */ }
    return "en-IN";
  }

  const state = {
    boot: null,
    ui: {},
    brand: null,
    lang: localStorage.getItem(LS.lang) || detectLang(),
    regionCode: localStorage.getItem(LS.region) || "IN",
    profile: JSON.parse(localStorage.getItem(LS.profile) || "null"),
    side: "front",
    sex: localStorage.getItem(LS.sex) || "male",
    human: null,
    profiles: [],
    archived: [],
    relations: [],
    pendingNew: false,
    region: null,
    mode: "triage",
    history: [],
    image: null,
    protocol: null,
    protocolList: null,
    chatBusy: false,
    forcedOffline: false,
    usingCachedBoot: false,
    sosAddOpen: false,
    session: null,
    loginMethod: "email",
    plan: null,
    demoPlan: null,
    player: null,
    speak: false,
  };

  /* ------------------------------------------------------------------ *
   * utilities
   * ------------------------------------------------------------------ */

/* Sent on every API call so server-side errors come back in the language the
   user picked in the app, not the one their phone happens to be set to. The
   server falls back to Accept-Language and then English, so an older cached
   app.js that omits this header still gets a readable answer. */
function apiHeaders(extra) {
  return Object.assign({
    "Content-Type": "application/json",
    "X-Health-Lang": (state && state.lang) || "en-IN",
  }, extra || {});
}

async function api(path, opts) {
  // timeoutMs is ours, not fetch's — pull it out before the options reach fetch.
  // Chat needs a far longer budget than a metadata call: a cold local model can
  // take most of a minute, and aborting it at 12s looks like a broken app.
  const o = Object.assign({}, opts || {});
  const timeoutMs = o.timeoutMs || 12000;
  delete o.timeoutMs;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(path, Object.assign({
      headers: apiHeaders(),
      credentials: "same-origin",        // carry the HttpOnly session cookie
      signal: controller.signal,
    }, o));
    let data;
    try { data = await res.json(); } catch (e) { data = {}; }
    // A 401 means the session died server-side (expired, or signed out in
    // another tab). Surface the login screen rather than letting every
    // subsequent call fail with an error toast the user cannot act on.
    if (res.status === 401 && typeof onUnauthorized === "function") onUnauthorized();
    if (!res.ok) throw new Error(data.error || ("Request failed (" + res.status + ")"));
    noteNetworkSuccess();
    return data;
  } catch (e) {
    if (looksLikeNetworkError(e)) noteNetworkFailure();
    if (e && e.name === "AbortError") {
      throw new Error("Request timed out");
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
  const post = (path, body, opts) => api(path, Object.assign(
    { method: "POST", body: JSON.stringify(body || {}) }, opts || {}));

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  /* Minimal markdown: headings, bold, italics, bullets, paragraphs.
     Everything is escaped first, so model output can never inject HTML. */
  function md(text) {
    const lines = esc(text || "").split(/\r?\n/);
    let html = "", inList = false;
    const inline = (s) => s
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>")
      .replace(/`([^`]+)`/g, "<code>$1</code>");

    for (const raw of lines) {
      const line = raw.trim();
      if (/^[-*•]\s+/.test(line)) {
        if (!inList) { html += "<ul>"; inList = true; }
        html += "<li>" + inline(line.replace(/^[-*•]\s+/, "")) + "</li>";
        continue;
      }
      if (inList) { html += "</ul>"; inList = false; }
      if (!line) continue;
      const h = line.match(/^(#{1,4})\s+(.*)$/);
      if (h) { html += "<h3>" + inline(h[2]) + "</h3>"; continue; }
      html += "<p>" + inline(line) + "</p>";
    }
    if (inList) html += "</ul>";
    return html;
  }

  let toastTimer = null;
  function toast(msg) {
    const el = $("#toast");
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add("hidden"), 2600);
  }

  function t(key, fallback) {
    return state.ui[key] || fallback || key;
  }

  /* Every visible duration goes through here. These were previously a mix of a
     hardcoded English " min" and a t() call baked into innerHTML at render
     time — so the hardcoded ones never localised at all, and the t() ones went
     stale the moment the language changed without a re-render. */
  /* t() with {placeholder} substitution. {app} defaults to the localised brand
     word, so the SOS disclaimer reads in the user's script rather than pinning
     the English product name into every language. */
  function tf(key, fallback, vars) {
    const dict = Object.assign(
      { app: (state.brand && state.brand.word) || "Health" }, vars || {});
    return String(t(key, fallback)).replace(/\{(\w+)\}/g,
      (m, k) => (Object.prototype.hasOwnProperty.call(dict, k) ? dict[k] : m));
  }

  /* ---- login gate --------------------------------------------------------
     Sessions are server-issued, opaque cookies. localStorage only records the
     display mode for an offline refresh; it never holds a token or password.
     Both email accounts and guests are local-first identities, and each owns
     its own family profiles on this installation. */

  const SESSION_KEY = "health.session";

  function getSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      const s = raw ? JSON.parse(raw) : null;
      return (s && (s.method === "email" || s.method === "guest")) ? s : null;
    } catch (e) { return null; }
  }

  function setSession(method, email) {
    const s = { method: method, email: email || "", ts: Date.now() };
    try { localStorage.setItem(SESSION_KEY, JSON.stringify(s)); }
    catch (e) { /* private mode — session lasts for this tab only */ }
    state.session = s;
    return s;
  }

  function clearSession() {
    try { localStorage.removeItem(SESSION_KEY); } catch (e) { /* nothing to clear */ }
    state.session = null;
  }

  function loginError(msg) {
    const el = $("#loginError");
    if (!el) return;
    if (!msg) { el.textContent = ""; el.classList.add("hidden"); return; }
    el.textContent = msg;
    el.classList.remove("hidden");
  }

  /* Google / Apple / Rapsie.

     The server is the only thing that knows whether a provider's credentials
     exist, so `enabled` is read from bootstrap and never inferred here — there
     is no client-side flag that could be flipped to light a button the server
     will not honour. Missing list (offline boot, or a cached bootstrap from
     before this shipped) means every button stays disabled, which is the state
     they are already in from the markup. */
  function renderAuthProviders() {
    const list = (state.boot && state.boot.auth_providers) || [];
    let anyLive = false;
    $$(".login-btn[data-provider]").forEach(btn => {
      const entry = list.find(p => p.id === btn.dataset.provider);
      const on = !!(entry && entry.enabled);
      anyLive = anyLive || on;
      const name = t((entry && entry.label_key) || ("login_" + btn.dataset.provider), btn.textContent);
      btn.disabled = !on;
      btn.setAttribute("aria-disabled", on ? "false" : "true");
      // The disabled reason belongs in the label, not only in the colour —
      // "Google" greyed out reads as a bug, "Google — Coming soon" does not.
      btn.textContent = on ? name : name + " — " + t("login_coming_soon", "Coming soon");
    });
    const note = $("#loginProviderNote");
    if (note) note.classList.toggle("hidden", anyLive);
  }

  /* Hands off to the provider's own consent screen and nothing else. The URL is
     built and signed for entirely on the server; this never constructs one, and
     a client that decided on its own that a provider was available would still
     get a 404 from the start endpoint. */
  async function startProviderSignIn(provider) {
    if (!provider) return;
    loginError("");
    try {
      const data = await post("/api/auth/oauth/start", { provider: provider });
      if (data && data.authorize_url) window.location.assign(data.authorize_url);
    } catch (e) {
      loginError((e && e.message) || t("login_provider_unavailable",
                                       "That sign-in method is not available yet."));
    }
  }

  function showLogin() {
    const el = $("#loginScreen");
    if (!el) return;
    // The splash must not sit under a login screen waiting to reappear.
    hideSplash();
    loginError("");
    renderAuthProviders();      // bootstrap may have landed since the last show
    const form = $("#loginForm");
    if (form) form.classList.add("hidden");
    const pw = $("#loginPassword");
    if (pw) pw.value = "";
    el.classList.remove("hidden");
  }

  /* Called by api() on any 401. The session died server-side — expired, or
     signed out from another tab — so the local record is stale. Clear it and
     show the gate once; the guard stops a burst of parallel 401s from stacking
     up toasts and re-rendering the login screen repeatedly. */
  let unauthorizedShown = false;
  function onUnauthorized() {
    if (unauthorizedShown) return;
    unauthorizedShown = true;
    const hadSession = !!state.session;
    clearSession();
    renderAuthButton();
    if (hadSession) {
      showLogin();
      toast(t("session_expired", "Session expired — please sign in again."));
    } else {
      toast(t("needs_account", "Saving this needs an account. Sign in from the top right — "
                          + "everything else works as a guest."));
    }
    setTimeout(() => { unauthorizedShown = false; }, 3000);
  }

  /* One button, two states. It read "Sign out" while signed out, which is both
     wrong and the only route a guest has back to the sign-in screen. */
  function renderAuthButton() {
    const btn = $("#signOutBtn");
    if (!btn) return;
    const inSession = !!state.session;
    btn.textContent = inSession ? "Sign out" : "Sign in";
    btn.title = inSession ? "Sign out" : "Sign in to save profiles and your health log";
  }

  function hideLogin() {
    const el = $("#loginScreen");
    if (el) el.classList.add("hidden");
  }

  async function completeLogin(method, email) {
    setSession(method, email);
    hideLogin();
    renderAuthButton();
    // The app can boot behind the gate. Reload the now-authorised profile list
    // before opening onboarding, so a returning guest/email user lands on the
    // family they already created rather than a duplicate blank profile.
    await loadProfiles();
    await ensureActiveUnlocked();
    if (!state.profile) {
      $("#welcomeModal").classList.remove("hidden");
    } else {
      fillProfileForm();
      refreshLog();
      refreshAppointments();
    }
    renderContacts();
    toast(method === "guest"
      ? t("guest_started", "Guest session started")
      : t("signed_in", "Signed in"));
  }

  async function signOut() {
    stopSpeaking();
    // Server-side first: the session row is the thing that actually grants
    // access, so dropping only the client copy would leave a live token behind.
    try {
      await fetch("/api/auth/logout", {
        method: "POST", credentials: "same-origin",
        headers: apiHeaders(), body: "{}",
      });
    } catch (e) { /* offline — the cookie still expires server-side */ }
    clearSession();
    // Deliberately does NOT clear profiles, logs or trusted contacts. Signing
    // out of a demo session should not destroy a family's records — that is
    // what Delete Profile is for, and it asks first.
    state.history = [];
    const thread = $("#thread");
    if (thread) thread.innerHTML = "";
    // A lit body part is not a record — it is the previous person's symptom,
    // still glowing on the figure behind the login screen.
    clearRegionSelection();
    renderAuthButton();
    showLogin();
    toast(t("signed_out", "Signed out"));
  }

  /* Real sign-in. The password is posted once and never stored anywhere on the
     client: the server answers with an HttpOnly cookie, which script cannot
     read, so there is no token sitting in localStorage for an XSS to lift.
     Signup is attempted first; an already-registered email (409) falls through
     to login, so one form covers both without asking the user which they meant. */
  async function submitEmailLogin() {
    const email = ($("#loginEmail").value || "").trim();
    const pass = $("#loginPassword").value || "";
    if (!email || email.indexOf("@") < 1) {
      loginError(t("login_need_email", "Enter an email address."));
      $("#loginEmail").focus();
      return;
    }
    if (pass.length < 8) {
      loginError(t("login_password_length", "Password must be at least 8 characters."));
      $("#loginPassword").focus();
      return;
    }
    loginError("");
    const btn = $("#loginSubmit");
    if (btn) { btn.disabled = true; btn.textContent = t("login_working", "Continuing…"); }
    try {
      let res = await fetch("/api/auth/signup", {
        method: "POST", credentials: "same-origin",
        headers: apiHeaders(),
        body: JSON.stringify({ email: email, password: pass }),
      });
      if (res.status === 409) {
        res = await fetch("/api/auth/login", {
          method: "POST", credentials: "same-origin",
          headers: apiHeaders(),
          body: JSON.stringify({ email: email, password: pass }),
        });
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        loginError(data.error || t("login_failed", "Could not sign in."));
        $("#loginPassword").focus();
        return;
      }
      if (data.adopted_profiles) {
        toast(tf("adopted_profiles", "Adopted {count} existing profile(s) into this account.",
                { count: data.adopted_profiles }));
      }
      await completeLogin("email", data.user && data.user.email ? data.user.email : email);
    } catch (e) {
      loginError(t("login_unavailable", "Could not reach the server."));
    } finally {
      $("#loginPassword").value = "";       // never linger in the DOM
      if (btn) { btn.disabled = false; btn.textContent = t("login_continue", "Continue"); }
    }
  }

  async function startGuestSession() {
    const button = $("#loginGuest");
    loginError("");
    if (button) button.disabled = true;
    try {
      const data = await post("/api/auth/guest", {});
      if (!data.user || data.user.kind !== "guest") {
        throw new Error("Guest session was not created");
      }
      await completeLogin("guest", "");
    } catch (e) {
      loginError(t("guest_unavailable", "Could not start a guest session. Please try again."));
    } finally {
      if (button) button.disabled = false;
    }
  }

  /* The server is the authority on whether a session exists — localStorage only
     remembers what the UI last showed. Asking /api/auth/me on boot means an
     expired or server-revoked session lands on the login screen instead of an
     app whose every personal request quietly 401s. */
  async function syncSession() {
    try {
      const res = await fetch("/api/auth/me", { credentials: "same-origin", headers: apiHeaders() });
      const data = await res.json();
      if (data.user && (data.user.kind === "email" || data.user.kind === "guest")) {
        state.session = setSession(data.user.kind, data.user.email || "");
      } else {
        clearSession();
      }
    } catch (e) {
      state.session = getSession();       // offline: trust the local record
    }
    return state.session;
  }

  function initAuth() {
    state.session = getSession();

    const openForm = () => {
      loginError("");
      $("#loginForm").classList.remove("hidden");
      $("#loginEmail").focus();
    };
    $("#loginEmailBtn").addEventListener("click", openForm);

    $("#loginSubmit").addEventListener("click", submitEmailLogin);
    $("#loginForm").addEventListener("keydown", (ev) => {
      if (ev.key !== "Enter") return;
      if (ev.target.id === "loginEmail") { $("#loginPassword").focus(); return; }
      if (ev.target.id === "loginPassword") submitEmailLogin();
    });

    $$(".login-btn[data-provider]").forEach(btn =>
      btn.addEventListener("click", () => startProviderSignIn(btn.dataset.provider)));

    $("#loginGuest").addEventListener("click", startGuestSession);
    // Signed out, the same button is the only way back to the gate.
    $("#signOutBtn").addEventListener("click", () => {
      if (state.session) signOut();
      else showLogin();
    });
    renderAuthButton();

    // Bound here rather than in wire(): initAuth() runs before the bootstrap
    // fetch, so this stays live even if the network never answers. Emergency
    // numbers must not depend on the app finishing its startup.
    const loginSos = $("#loginSosBtn");
    if (loginSos) loginSos.addEventListener("click", openSos);

    // Show the gate from the local record immediately (no flash of the app),
    // then let the server have the final word — it is the only thing that
    // actually knows whether the session is still valid.
    if (!state.session) showLogin();
    else hideLogin();
    return syncSession().then((session) => {
      renderAuthButton();
      if (session) hideLogin();
      else showLogin();
    });
  }

  /* ---- offline / shadow zone ---------------------------------------------
     Two signals, because neither alone is reliable: the browser's own
     online/offline events, and an actual failed fetch. A laptop on a captive
     wifi portal reports navigator.onLine === true while nothing resolves, so a
     network error has to be able to flip us offline on its own.

     What is cached: static configuration (the bootstrap payload) and the
     emergency numbers, because a shadow zone is exactly when someone needs
     112 and their trusted contacts.

     What is NOT cached, ever: AI triage answers. Replaying yesterday's reply
     against today's symptom is the one failure this app cannot afford — a
cached "self-care and monitor" shown to someone whose condition changed
      is worse than no answer at all. */

  const CACHE_BOOT_KEY = "health.cache.boot";
  const CACHE_EMERGENCY_PREFIX = "health.cache.emergency.";
  const EMERGENCY_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

  function isOffline() {
    if (state.forcedOffline) return true;
    return typeof navigator !== "undefined" && navigator.onLine === false;
  }

  function looksLikeNetworkError(e) {
    const raw = (e && e.message) || "";
    // A 500 is the server talking, not an absent network — do not treat it as
    // offline or we would hide a real backend fault behind a connectivity note.
    return /failed to fetch|networkerror|load failed|network request failed/i.test(raw);
  }

  function noteNetworkFailure() {
    state.forcedOffline = true;
    renderOfflineBanner();
  }

  function noteNetworkSuccess() {
    if (!state.forcedOffline) return;
    state.forcedOffline = false;
    renderOfflineBanner();
  }

  function renderOfflineBanner() {
    const el = $("#offlineBanner");
    if (!el) return;
    const off = isOffline();
    el.classList.toggle("hidden", !off);
    const txt = $("#offlineText");
    if (txt) {
      txt.textContent = state.usingCachedBoot
        ? t("offline_banner_cached",
            "You are offline. Showing saved content; some features are limited.")
        : t("offline_banner", "You are offline. Some features are limited.");
    }
    // The retry label ships in the markup, so it is the one part of this banner
    // that a language change could not reach until it was set from here too.
    const retry = $("#offlineRetry");
    if (retry) retry.textContent = t("offline_retry", "Tap to retry");
  }

  async function retryConnection() {
    const btn = $("#offlineRetry");
    if (btn) btn.disabled = true;
    try {
      await api("/api/emergency?region=" + encodeURIComponent(state.regionCode),
                { timeoutMs: 6000 });
      noteNetworkSuccess();
      // Report the resulting STATE, not just whether this one request worked.
      // The device can still say it is offline (airplane mode toggled back on
      // mid-request), and claiming "Back online" under a visible offline banner
      // is the kind of contradiction that makes people distrust the whole UI.
      toast(isOffline() ? t("still_offline", "Still offline") : t("back_online", "Back online"));
    } catch (e) {
      noteNetworkFailure();
      toast(t("still_offline", "Still offline"));
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  function cacheJSON(key, value, meta) {
    try {
      localStorage.setItem(key, JSON.stringify({ value, meta: meta || {}, ts: Date.now() }));
    } catch (e) { /* quota or private mode — caching is best-effort */ }
  }

  /* The envelope's metadata, separately from its payload. readJSON() returns
     only the payload, so a caller that also needs "how old is this" has to ask
     for it — reaching for `.meta` on the payload silently yields undefined. */
  function readJSONMeta(key) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw).meta || {}) : {};
    } catch (e) { return {}; }
  }

  function readJSON(key, maxAgeMs) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (maxAgeMs && parsed.ts && Date.now() - parsed.ts > maxAgeMs) {
        return null;
      }
      return parsed.value;
    } catch (e) { return null; }
  }

  function initOffline() {
    renderOfflineBanner();
    window.addEventListener("offline", () => { state.forcedOffline = true; renderOfflineBanner(); });
    window.addEventListener("online", () => { state.forcedOffline = false; renderOfflineBanner(); toast(t("back_online", "Back online")); });
    const btn = $("#offlineRetry");
    if (btn) btn.addEventListener("click", retryConnection);
    // Periodic connectivity check — catches captive portals where navigator.onLine
    // lies. Runs every 30s when the tab is visible.
    let checkTimer = null;
    function scheduleCheck() {
      if (checkTimer) clearTimeout(checkTimer);
      checkTimer = setTimeout(async () => {
        if (document.visibilityState === "visible") {
          try {
            await api("/api/health", { timeoutMs: 4000 });
            noteNetworkSuccess();
          } catch (e) {
            if (looksLikeNetworkError(e)) noteNetworkFailure();
          }
        }
        scheduleCheck();
      }, 30000);
    }
    scheduleCheck();
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") scheduleCheck();
    });
  }

  function fmtMinutes(n) {
    return String(n) + " " + t("minutes", "min");
  }

  function fmtWhen(ts) {
    const d = new Date(ts * 1000);
    return d.toLocaleString(undefined, {
      day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit",
    });
  }

  function fmtSlot(slot) {
    const d = new Date(slot.replace(" ", "T"));
    if (isNaN(d)) return slot;
    return d.toLocaleString(undefined, {
      weekday: "short", day: "numeric", month: "short",
      hour: "2-digit", minute: "2-digit",
    });
  }

  /* ------------------------------------------------------------------ *
   * boot
   * ------------------------------------------------------------------ */

  /* ---- splash ----
     Idempotent, and armed with a deadline. The splash covers the whole viewport,
     so anything that leaves it up leaves the app unusable — a slow endpoint, a
     thrown exception in wire(), a rejected promise nobody caught. The timeout is
     the guarantee: worst case the user sees an unstyled-but-working app, never a
     permanent overlay. */

  const SPLASH_MAX_MS = 2500;
  let splashDone = false;

  function hideSplash() {
    if (splashDone) return;
    splashDone = true;
    const el = $("#splash");
    if (!el) return;
    el.setAttribute("aria-busy", "false");
    el.classList.add("is-hiding");
    // Take it out of the tree after the fade so it cannot trap focus or clicks.
    const drop = () => { el.hidden = true; };
    el.addEventListener("transitionend", drop, { once: true });
    setTimeout(drop, 600);   // transitionend never fires under reduced-motion
  }

  async function boot() {
    // Before the first await: the theme must be right on the first painted
    // frame, and it must still be right if the server never answers.
    initTheme();
    initSimpleMode();
    initOffline();
    const authReady = initAuth();
    initVoice();
    const splashDeadline = setTimeout(hideSplash, SPLASH_MAX_MS);
    try {
      state.boot = await api("/api/bootstrap?lang=" + encodeURIComponent(state.lang) +
                             "&region=" + encodeURIComponent(state.regionCode));
    } catch (e) {
      // A shadow zone must not be a dead end. If we have a cached bootstrap the
      // local half of the app — body map, Calm, routines, SOS, profiles — still
      // works, so restore it and say so rather than showing a wall.
      const cached = readJSON(CACHE_BOOT_KEY);
      if (cached) {
        state.boot = cached;
        state.usingCachedBoot = true;
        state.forcedOffline = true;
      } else {
        clearTimeout(splashDeadline);
        splashDone = true;   // the message below replaces the splash node outright
        document.body.innerHTML =
          '<div style="padding:40px;font:15px system-ui">Could not reach the Health server.<br>' +
          'Start it with <code>python3 server.py</code>.</div>';
        return;
      }
    }
    if (!state.usingCachedBoot) cacheJSON(CACHE_BOOT_KEY, state.boot);
    state.ui = state.boot.ui;

    buildLanguageSelects();
    applyBrand(state.boot.brand);
    applyLanguage();
    // initAuth() may already have shown the gate before bootstrap answered, so
    // the buttons are re-rendered here once the server's provider list exists.
    renderAuthProviders();
    buildFitnessForm();
    buildCareFilters();
    renderProtocolGrid(state.boot.wellness);
    wire();
    initFigure();
    setSex(storedSex(activeProfileId()));   // the cached profile's own choice
    // Body is the tab the app opens on, and that first paint never goes through
    // showTab(), so the strip would sit empty until the user navigated away.
    refreshHealthQuote();
    // Let /api/auth/me settle before asking for personal records. A session
    // cookie can outlive localStorage (for example after a browser cleanup),
    // so this avoids an avoidable 401 race on an otherwise valid guest/email
    // session.
    await authReady;
    await loadProfiles();
    await ensureActiveUnlocked();

    // Pre-load emergency numbers for the current region so SOS is instant even offline.
    // Fire-and-forget; the cached copy is used if the request fails.
    loadEmergency().catch(() => {});

    // Both email and guest sessions own local profiles. An unsigned visitor
    // stays behind the login gate, so onboarding is only offered once a real
    // session exists.
    if (!state.profile && state.session) {
      $("#welcomeModal").classList.remove("hidden");
    } else if (!state.profile) {
      $("#welcomeModal").classList.add("hidden");
    } else {
      fillProfileForm();
      refreshLog();
      refreshAppointments();
    }
    renderContacts();
    renderOfflineBanner();
    maybeSuggestSimpleMode();

    clearTimeout(splashDeadline);
    hideSplash();
  }

  function buildLanguageSelects() {
    const langs = state.boot.languages.languages;
    const opts = langs.map(l =>
      '<option value="' + esc(l.code) + '">' + esc(l.native) +
      (l.native !== l.name ? " · " + esc(l.name) : "") + "</option>").join("");
    $("#langSelect").innerHTML = opts;
    $("#wLang").innerHTML = opts;
    $("#langSelect").value = state.lang;
    $("#wLang").value = state.lang;
  }

  /* The app name itself is localised: a Bengali speaker sees স্বাস্থ্য in the
     header and the tab title, not "Health". Falls back to English wherever a
     verified translation does not exist. */
  function applyBrand(brand) {
    if (brand) state.brand = brand;
    const b = state.brand || { word: "Health", translit: "Health", localized: false };
    const mark = $("#brandName");
    if (mark) {
      mark.textContent = b.word;
      // Latin transliteration as a tooltip so the name stays identifiable to
      // anyone who cannot read the script.
      mark.title = b.localized && b.translit ? b.word + " — " + b.translit : b.word;
    }
    document.title = b.word;
    const splashName = $("#splashName");
    if (splashName) splashName.textContent = b.word;
    const loginTitle = $("#loginTitle");
    if (loginTitle) loginTitle.textContent = b.word;
    // These two carry {app}, so they cannot ride the [data-i18n] sweep — the
    // brand word has to be substituted in. tf() reads state.ui, and callers
    // refresh state.ui before calling here, so this picks up a language switch
    // as well as a brand change.
    const welcome = $("#welcomeTitle");
    if (welcome) welcome.textContent = tf("welcome_title", "Welcome to {app}", { app: b.word });
    const blurb = $("#welcomeBlurb");
    if (blurb) {
      blurb.textContent = tf("welcome_blurb",
        "{app} explains symptoms, flags what needs a doctor, and helps you prepare. " +
        "It does not diagnose and does not replace medical care.", { app: b.word });
    }
  }

  /* ---- theme -----------------------------------------------------------
     A manual choice beats the OS preference and survives reload. Nothing is
     written to storage until the user actually picks one, so an untouched
     install keeps following prefers-color-scheme as the OS changes it. */

  const THEME_KEY = "health.theme";

  function systemPrefersDark() {
    return !!(window.matchMedia &&
              window.matchMedia("(prefers-color-scheme: dark)").matches);
  }

  function savedTheme() {
    try {
      const v = localStorage.getItem(THEME_KEY);
      return (v === "light" || v === "dark") ? v : null;
    } catch (e) {
      return null;   // private mode / storage disabled
    }
  }

  function effectiveTheme() {
    return savedTheme() || (systemPrefersDark() ? "dark" : "light");
  }

  function applyTheme(theme) {
    const next = theme === "light" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    const btn = $("#themeToggle");
    if (btn) {
      // The glyph shows the theme you are currently in, not the one you'd get.
      btn.textContent = next === "dark" ? "☾" : "☀";
      btn.setAttribute("aria-pressed", next === "dark" ? "true" : "false");
      btn.title = next === "dark"
        ? "Dark theme — switch to light"
        : "Light theme — switch to dark";
    }
    // The 3D body model samples CSS custom properties once, so it has to be
    // told when the palette moves underneath it.
    if (state.human && state.human.refreshTheme) state.human.refreshTheme();
    return next;
  }

  function toggleTheme() {
    const next = effectiveTheme() === "dark" ? "light" : "dark";
    try { localStorage.setItem(THEME_KEY, next); } catch (e) { /* storage blocked */ }
    return applyTheme(next);
  }

  function initTheme() {
    applyTheme(effectiveTheme());
    const btn = $("#themeToggle");
    if (btn) btn.addEventListener("click", toggleTheme);

    // Follow the OS only while the user has made no explicit choice.
    if (window.matchMedia) {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      const onChange = () => {
        if (!savedTheme()) applyTheme(systemPrefersDark() ? "dark" : "light");
      };
      if (mq.addEventListener) mq.addEventListener("change", onChange);
      else if (mq.addListener) mq.addListener(onChange);
    }
  }

  /* ---- simple mode -------------------------------------------------------
     A presentation shell only: bigger tap targets, no fine print, and it lands
     on the Body map so the first thing offered is a picture rather than a
     paragraph. It changes nothing about triage, crisis handling or what the
     app is willing to say — a user who cannot read comfortably gets the same
     safety behaviour, not a reduced version of it. */

  const SIMPLE_KEY = "health.simpleMode";
  const SIMPLE_ASKED_KEY = "health.simpleSuggested";

  function isSimpleMode() {
    try {
      return localStorage.getItem(SIMPLE_KEY) === "true";
    } catch (e) {
      return false;
    }
  }

  function setSimpleMode(on, opts) {
    const jump = !(opts && opts.jumpToBody === false);
    document.body.classList.toggle("simple-mode", !!on);
    const btn = $("#simpleModeBtn");
    if (btn) {
      btn.classList.toggle("is-active", !!on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    }
    try { localStorage.setItem(SIMPLE_KEY, on ? "true" : "false"); } catch (e) { /* storage off */ }
    if (on && jump) showTab("body");
    return !!on;
  }

  function toggleSimpleMode() {
    const next = !isSimpleMode();
    setSimpleMode(next);
    // Turning Simple mode on implies spoken answers: this mode exists for
    // people who find reading hard. Persisted, and they can switch it back off.
    if (next) setSpeakAnswers(true);
    toast(next ? t("simple_on", "Simple mode on") : t("simple_off", "Simple mode off"));
    return next;
  }

  function initSimpleMode() {
    // Restore silently: forcing a tab change on every reload would fight the
    // user's own navigation.
    setSimpleMode(isSimpleMode(), { jumpToBody: false });
    const btn = $("#simpleModeBtn");
    if (btn) btn.addEventListener("click", toggleSimpleMode);
  }

  /* Offered once, never imposed. An elder profile is a hint, not a diagnosis of
     someone's reading ability, so this is a dismissible toast rather than a
     mode change. */
  function maybeSuggestSimpleMode() {
    let asked = null, saved = null;
    try {
      asked = localStorage.getItem(SIMPLE_ASKED_KEY);
      saved = localStorage.getItem(SIMPLE_KEY);
    } catch (e) { return; }
    if (asked || saved !== null) return;
    if (!state.profile || state.profile.relation !== "elder") return;
    try { localStorage.setItem(SIMPLE_ASKED_KEY, "1"); } catch (e) { /* storage off */ }
    setTimeout(function () {
      toast(t("simple_tip", "Tip: tap “Simple” for larger buttons and less text."));
    }, 1200);
  }

  function applyLanguage() {
    const lang = state.boot.languages.languages.find(l => l.code === state.lang);
    document.documentElement.lang = state.lang.split("-")[0];
    document.body.dir = lang && lang.rtl ? "rtl" : "ltr";

    $$("[data-i18n]").forEach(el => {
      const key = el.getAttribute("data-i18n");
      const value = state.ui[key];
      if (!value) return;
      // Never use textContent on an element that wraps children — a <label>
      // containing its own <input> would lose the input entirely. Replace the
      // first text node instead, and only fall back to textContent on leaves.
      if (el.children.length === 0) {
        el.textContent = value;
        return;
      }
      const textNode = Array.from(el.childNodes)
        .find(n => n.nodeType === Node.TEXT_NODE && n.textContent.trim());
      if (textNode) textNode.textContent = value;
    });
    $$("[data-i18n-placeholder]").forEach(el => {
      const key = el.getAttribute("data-i18n-placeholder");
      if (state.ui[key]) el.placeholder = state.ui[key];
    });
    // Icon-only and abbreviated controls carry their real name in title /
    // aria-label. Leaving those English localises the button for people who can
    // see it and leaves screen-reader users on the English string.
    $$("[data-i18n-title]").forEach(el => {
      const key = el.getAttribute("data-i18n-title");
      if (state.ui[key]) el.title = state.ui[key];
    });
    $$("[data-i18n-aria]").forEach(el => {
      const key = el.getAttribute("data-i18n-aria");
      if (state.ui[key]) el.setAttribute("aria-label", state.ui[key]);
    });
    // A language switch must change what is SPOKEN too, not just what is shown.
    // Anything mid-utterance is in the old language, so cut it.
    stopSpeaking();
    applyVoiceLabels();

    // Strings carrying {app}/{name} cannot go through the data-i18n sweep.
    const disc = $("#sosDisclaimer");
    if (disc) {
      disc.textContent = tf("sos_disclaimer",
        "{app} will not call automatically. Tap a number to dial.");
    }
    // Contact views bake their strings into innerHTML, so rebuild them.
    if ($("#contactList")) renderContacts();
    if ($("#sosContacts")) renderSosContacts();
    // Rewrites the welcome copy, which also carries {app}. Safe to call with no
    // argument — it re-reads the brand already in state.
    applyBrand();

    // The offline banner is written by JS on connectivity events only, so a
    // language change while it is already on screen left it in the old
    // language — and being offline is exactly when it is being read.
    renderOfflineBanner();

    // The 3D figure has a different affordance to explain than the flat SVG.
    $("#figHint").textContent = state.human
      ? t("rotate_hint", "Drag to rotate · tap a body part")
      : t("pick_region", "Tap a body part");

    // The quote strip is set from a JS array, so the [data-i18n] sweep above
    // cannot reach it — re-roll it in the new language.
    refreshHealthQuote();
  }

  async function setLanguage(code) {
    state.lang = code;
    localStorage.setItem(LS.lang, code);
    try {
      const data = await api("/api/ui?lang=" + encodeURIComponent(code));
      state.ui = data.ui;
      applyBrand(data.brand);
      applyLanguage();
      if (!data.translated) {
        toast("Menus stay in English for this language — answers will be in " +
              (data.language.native || code) + ".");
      }
    } catch (e) { /* keep previous strings */ }
    // These views bake their strings into innerHTML, so they do not update from
    // applyLanguage()'s [data-i18n] sweep — they have to be rebuilt by hand.
    if (state.protocolList) renderProtocolGrid(state.protocolList);
    // The three one-tap cards are built once at boot, so they need rebuilding
    // by hand too — otherwise the open plan localises but the cards above it
    // that you picked it from stay in the previous language.
    if ($("#quickPlans")) renderQuickPlans(DEMO_MOVE_PLANS);
    if (state.plan) renderPlan(state.plan);
    else if (state.demoPlan) renderDemoPlan(state.demoPlan);
    if (state.protocol && !$("#playerCard").classList.contains("hidden")) {
      $("#breathCount").textContent = fmtMinutes(state.protocol.minutes);
      $("#playBtn").textContent = t("start", "Start");
    }
    // Same reason: the PIN status line and the archived-members list are written
    // by script, not carried on [data-i18n], so switching language left them in
    // the previous one — the PIN sentence in particular sat in English under a
    // fully translated heading.
    renderPinZone();
    renderArchiveZone();
    // The provider buttons build "<name> — Coming soon" by concatenation, so
    // the data-i18n sweep cannot reach them either.
    renderAuthProviders();
    // Care's empty/offline/error card and its search button bake their strings
    // into innerHTML too. Re-render the card in place rather than re-searching:
    // switching language is not a reason to spend a request, and the offline
    // card in particular is shown precisely when that request would fail.
    if (careStateShown) renderCareState(careStateShown);
    // The source fineprint and the locate status are built by concatenation too.
    if (careSourceShown) renderCareFineprint(careSourceShown);
    careLocateStatus("");
    const careBtn = $("#cSearch");
    if (careBtn) setCareSearchBusy(careBtn.disabled);
    if (state.region) selectRegion(state.region, true);
  }

  /* The model/provider status chip is gone from the header: which model answers
     is an operator's concern, not a patient's, and "claude-… via anthropic"
     next to a health answer reads as a disclaimer nobody asked for. The boot
     payload still reports model.online — the app uses it internally to decide
     whether to enrich body-map cards. */

  /* ------------------------------------------------------------------ *
   * tabs
   * ------------------------------------------------------------------ */

  function showTab(name) {
    // Leaving the chat should not leave a voice talking over the next screen.
    stopSpeaking();
    $$(".tab").forEach(b => b.classList.toggle("active", b.dataset.tab === name));
    $$(".panel").forEach(p => p.classList.toggle("active", p.dataset.panel === name));
    if (name === "care") loadProviders();
    if (name === "log") { refreshLog(); refreshAppointments(); }
    if (name === "body") refreshHealthQuote();
  }

  /* ------------------------------------------------------------------ *
   * body map
   * ------------------------------------------------------------------ */

  /* ---- health quote strip ----
     A calm line under the body map, re-rolled every time the tab is opened.
     These are deliberately generic encouragement. The strip sits next to a
     symptom picker, so nothing here may read as a claim about what someone
     has, or as instructions about what to do for it. */

  /* Keyed by base language code. Written per language rather than machine
     translated at runtime: these sit beside a symptom picker, and the same rule
     that keeps red flags off untrusted translation applies to anything the user
     might read as advice. A language with no list falls back to English. */
  const healthQuotes = {
    en: [
      "Small steps still count as moving forward.",
      "Rest is part of the work, not a break from it.",
      "A slow breath is always available to you.",
      "You are allowed to take this one day at a time.",
      "Notice one thing your body did well today.",
      "Gentle and regular beats hard and rare.",
      "Sleep is not time lost. It is time repaid.",
      "Your body keeps talking. Listening is the whole skill.",
      "Asking early is a kind thing to do for yourself.",
      "Stand up, roll your shoulders, and sit back down.",
      "Some days the goal is simply to be comfortable.",
      "Care you can keep doing beats care you cannot.",
      "Being unsure is a good reason to ask, not to wait.",
      "You do not have to feel your best to deserve looking after.",
    ],
    hi: [
      "छोटे कदम भी आगे बढ़ना ही हैं।",
      "आराम काम का हिस्सा है, उससे छुट्टी नहीं।",
      "एक धीमी साँस हमेशा आपके पास है।",
      "एक दिन में एक कदम, इतना भी ठीक है।",
      "आज शरीर ने जो अच्छा किया, उसे देखिए।",
      "थोड़ा और नियमित, तेज़ और कभी-कभार से बेहतर है।",
      "नींद खोया हुआ समय नहीं, लौटाया हुआ समय है।",
      "शरीर कहता रहता है। सुनना ही पूरा हुनर है।",
      "जल्दी पूछ लेना अपने लिए अच्छी बात है।",
      "उठिए, कंधे घुमाइए, और वापस बैठ जाइए।",
    ],
    bn: [
      "ছোট পদক্ষেপও এগিয়ে চলা।",
      "বিশ্রাম কাজেরই অংশ, কাজ থেকে ছুটি নয়।",
      "একটা ধীর নিঃশ্বাস সবসময় আপনার কাছে আছে।",
      "একদিনে একটু করে, এটাও ঠিক আছে।",
      "আজ শরীর যা ভালো করেছে, তা খেয়াল করুন।",
      "নরম আর নিয়মিত, কঠিন আর কালেভদ্রের চেয়ে ভালো।",
      "ঘুম হারানো সময় নয়, ফিরে পাওয়া সময়।",
      "শরীর বলে চলে। শোনাটাই আসল দক্ষতা।",
      "আগে জিজ্ঞেস করা নিজের প্রতি যত্নই।",
      "উঠুন, কাঁধ ঘোরান, আবার বসুন।",
    ],
  };

  function quotesFor(lang) {
    return healthQuotes[String(lang || "en").split("-")[0]] || healthQuotes.en;
  }

  let lastQuoteIndex = -1;

  function refreshHealthQuote() {
    const el = $("#healthQuoteStrip");
    if (!el) return;
    const list = quotesFor(state.lang);
    if (!list.length) return;
    let i = 0;
    if (list.length > 1) {
      // Re-roll on a repeat so returning to the tab visibly changes the line.
      do { i = Math.floor(Math.random() * list.length); }
      while (i === lastQuoteIndex);
    }
    lastQuoteIndex = i;
    el.textContent = t("body_quote_label", "Today's note") + " · " + list[i];
  }

  /* ---- 3D model ----
     The body map is a rotatable 3D figure when WebGL is available, and falls
     back to the original flat SVGs when it is not. Both drive the same
     selectRegion() with the same region ids, so nothing downstream cares
     which one the user is looking at. */

  function initFigure() {
    const canvas = $("#human3d");
    if (!canvas || !window.Human3D) { useSvgFallback("3D module unavailable"); return; }

    let human = null;
    try {
      human = window.Human3D.create(canvas, {
        sex: state.sex,
        onPick: (regionId) => { if (regionId) selectRegion(regionId); },
        onHover: (regionId) => {
          canvas.style.cursor = regionId ? "pointer" : "grab";
        },
      });
    } catch (e) {
      human = null;
    }
    if (!human) { useSvgFallback("WebGL unavailable"); return; }

    state.human = human;
    canvas.classList.remove("hidden");
    $("#spinBtn").classList.remove("hidden");
    $("#figFront").classList.add("hidden");
    $("#figBack").classList.add("hidden");
    $("#figHint").textContent = t("rotate_hint", "Drag to rotate · tap a body part");

    window.addEventListener("resize", () => human.resize());
    // The model reads its colours from CSS custom properties, so it has to be
    // told when the OS theme flips underneath it.
    if (window.matchMedia) {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      const onTheme = () => { if (human.refreshTheme) human.refreshTheme(); };
      if (mq.addEventListener) mq.addEventListener("change", onTheme);
      else if (mq.addListener) mq.addListener(onTheme);
    }
    human.resize();
  }

  function useSvgFallback(reason) {
    state.human = null;
    const canvas = $("#human3d");
    if (canvas) canvas.classList.add("hidden");
    $("#spinBtn").classList.add("hidden");
    $("#sexToggle").classList.add("hidden");   // the SVG figure has no sex variants
    $("#figFront").classList.toggle("hidden", state.side !== "front");
    $("#figBack").classList.toggle("hidden", state.side !== "back");
    if (reason) console.info("Health: falling back to 2D body map —", reason);
  }

  /* ---- Boy/Girl, per family member -------------------------------------
     The body model is a property of the person, not of the device: a son and
     a daughter on one phone were sharing a single "health.sex" key, so opening
     the daughter's profile showed a boy figure with "Boy" still lit.

     Keys are "health.sex:<profileId>". The bare "health.sex" is kept and still
     serves two purposes — it is the key for a guest (who has no profile id),
     and it is the default any member inherits until they choose for
     themselves, so existing profiles keep showing exactly what they show
     today rather than snapping back to Boy. */
  function sexKey(profileId) {
    return profileId ? (LS.sex + ":" + profileId) : LS.sex;
  }

  function storedSex(profileId) {
    try {
      return localStorage.getItem(sexKey(profileId)) ||
             localStorage.getItem(LS.sex) ||          // never chosen for this member
             "male";
    } catch (e) { return "male"; }                    // storage disabled
  }

  function setSex(sex) {
    state.sex = sex;
    // Written against whoever is active. A guest's choice lands on the bare
    // key, which is also the inherited default — that is deliberate: it is the
    // only sensible starting point for a member who has not chosen yet.
    try { localStorage.setItem(sexKey(activeProfileId()), sex); }
    catch (e) { /* private mode — the choice lasts for this session */ }
    $$("#sexToggle .seg-btn").forEach(b => b.classList.toggle("active", b.dataset.sex === sex));
    if (state.human) {
      state.human.setSex(sex);
      // Only re-lights a part if one is still selected. After a profile switch
      // clearRegionSelection() has already nulled it, so nothing comes back.
      if (state.region) state.human.select(state.region);
    }
  }

  function setSide(side) {
    state.side = side;
    // Scope to the view toggle only — a bare ".seg-btn" would also match the
    // boy/girl buttons and clear their active state.
    $$('.seg-btn[data-side]').forEach(b => b.classList.toggle("active", b.dataset.side === side));
    if (state.human) {
      state.human.setView(side);
      return;
    }
    $("#figFront").classList.toggle("hidden", side !== "front");
    $("#figBack").classList.toggle("hidden", side !== "back");
  }

  /* ---- fat-finger rescue for the SVG figure -------------------------------
     Measured on a 390px phone: the SVG draws 332x608, and nine of the thirteen
     front regions are under 44px on their short side — the foot is 23.5px, the
     neck 27.6, the calf 27.6, the knee 29. The figure is already width-bound in
     its column, so there is no room to scale the drawing up; the tap areas have
     to grow instead of the artwork.

     Rather than fatten every shape (which would either change the silhouette or
     need a second invisible shape per region, 25 of them), a tap that lands on
     nothing snaps to the nearest region within a radius. Effectively each region
     owns the empty space closest to it, which is most of the figure's box: a
     stick-thin arm on a 332px-wide canvas is surrounded by dead pixels, and a
     thumb aimed at it that lands just outside used to do nothing at all.

     Exact hits never reach this, so overlaps, stacking and desktop precision
     are untouched. Distance is measured to each shape's box, so a miss beyond
     the radius still does nothing and empty corners stay inert. */
  function snapRadius() {
    // Read live rather than cached: a tablet can switch between a finger and a
    // stylus/trackpad mid-session. Coarse pointers get a thumb-sized radius;
    // a mouse gets just enough to forgive a shaky click.
    return matchMedia("(pointer: coarse)").matches ? 30 : 12;
  }

  function nearestRegion(svg, x, y) {
    if (!(x || y)) return null;          // keyboard-synthesised click, no point
    const limit = snapRadius();
    let best = null, bestDist = Infinity;
    $$(".rg", svg).forEach(g => {
      for (const shape of g.children) {
        const r = shape.getBoundingClientRect();
        if (!r.width && !r.height) continue;          // hidden view
        const dx = Math.max(r.left - x, 0, x - r.right);
        const dy = Math.max(r.top - y, 0, y - r.bottom);
        const d = Math.hypot(dx, dy);
        if (d < bestDist) { bestDist = d; best = g; }
      }
    });
    return bestDist <= limit ? best : null;
  }

  async function selectRegion(regionId, silent) {
    // Claim the token synchronously, before anything is awaited. Every later
    // step checks it, so a newer tap — or a profile switch, which bumps the
    // same counter — cancels this one wherever it happens to be.
    const token = ++regionToken;

    state.region = regionId;
    $$(".rg").forEach(g => {
      const on = g.dataset.region === regionId;
      g.classList.toggle("selected", on);
      g.setAttribute("aria-pressed", on ? "true" : "false");
    });
    if (state.human) state.human.select(regionId);
    // Same loop lights the chip whether the tap came from the chip or the
    // figure, so the two can never disagree about what is selected.
    $$("#systemicChips .chip").forEach(c => {
      const on = c.dataset.region === regionId;
      c.classList.toggle("active", on);
      c.setAttribute("aria-pressed", on ? "true" : "false");
    });
    $("#regionEmpty").classList.add("hidden");

    const card = $("#regionCard");
    card.classList.remove("hidden");

    // Two passes on purpose. The red-flag list is the safety-critical part and
    // comes straight from local data, so it must never sit behind a model call.
    // The translated intro streams in afterwards and replaces the card.
    let base = regionCache[regionId];
    if (!base) {
      try {
        base = await post("/api/region", { region: regionId, translate: false });
      } catch (e) {
        if (token !== regionToken) return;
        card.innerHTML = '<div class="card"><p class="muted">' + esc(e.message) + "</p></div>";
        return;
      }
      regionCache[regionId] = base;
      // Two quick taps on the figure could land the first region's reply after
      // the second's, painting one body part's red flags under another's name.
      // Cache hits skip the await entirely, so they need no guard.
      if (token !== regionToken) return;
    }
    renderRegionCard(base, true);
    if (!silent) card.scrollIntoView({ behavior: "smooth", block: "nearest" });

    // Only worth a round trip when there is a model and something to translate.
    if (!state.boot.model.online) return;
    const richKey = regionId + "|" + state.lang + "|" + activeProfileId();
    const cachedRich = regionCache[richKey];
    if (cachedRich) { renderRegionCard(cachedRich, false); return; }

    // Pay for the intro only where someone actually stops. /api/region shares
    // one 20-per-minute budget with /api/chat, and the intro is the expensive
    // half — skimming ten body parts used to spend the whole minute's budget,
    // after which the next tap lost its red-flag list to a rate-limit error.
    await new Promise(r => setTimeout(r, 550));
    if (token !== regionToken) return;

    try {
      const rich = await post("/api/region", {
        region: regionId,
        lang: state.lang,
        profile_id: activeProfileId(),
        translate: true,
      });
      if (rich && rich.intro) regionCache[richKey] = rich;
      // A newer tap has landed since — drop this stale response.
      if (token !== regionToken) return;
      renderRegionCard(rich && rich.intro ? rich : base, false);
    } catch (e) {
      if (token === regionToken) renderRegionCard(base, false);
    }
  }

  let regionToken = 0;

  /* Region payloads for this page load. The untranslated half never changes,
     and the translated half is a pure function of (region, language, profile),
     so tapping back to a part already visited costs nothing.
     This is not a nicety: /api/region shares one 20-request-per-minute budget
     with /api/chat, so ten taps around the figure — two requests each — used to
     be enough to answer the next one with "Too many requests". */
  const regionCache = Object.create(null);

  /* Put the body map back to "nothing chosen yet".
     Clearing state.region on its own was not enough: the highlight stayed lit
     on the figure, the systemic chip stayed active, and #regionEmpty stayed
     hidden — so after a profile switch the next family member opened onto the
     previous one's body part, still glowing, above an empty detail column. A
     lit body part reads as a finding about whoever is on screen, so it has to
     go out with the rest of that member's data. */
  function clearRegionSelection() {
    state.region = null;
    state.regionData = null;
    regionToken++;                 // orphan any /api/region reply still in flight
    $$(".rg").forEach(g => {
      g.classList.remove("selected");
      g.setAttribute("aria-pressed", "false");
    });
    $$("#systemicChips .chip").forEach(c => {
      c.classList.remove("active");
      c.setAttribute("aria-pressed", "false");
    });
    if (state.human) state.human.select(null);
    const card = $("#regionCard");
    if (card) { card.innerHTML = ""; card.classList.add("hidden"); }
    const empty = $("#regionEmpty");
    if (empty) empty.classList.remove("hidden");
  }

  function renderRegionCard(data, pending) {
    const r = data.region;
    const subs = (r.subregions || []).map(s =>
      '<button class="chip" data-subregion="' + esc(s.id) + '">' + esc(s.label) + "</button>").join("");

    let html = '<div class="card">';
    html += '<div class="region-head"><h2>' + esc(r.label) + "</h2>" +
            '<span class="badge">' + esc(r.specialty) + "</span></div>";

    if (data.notice) html += '<div class="notice" style="margin-top:10px">' + esc(data.notice) + "</div>";

    if (data.intro) {
      html += '<div class="msg bot" style="max-width:none;margin-top:10px">' + md(data.intro) + "</div>";
    } else if (pending) {
      html += '<div class="msg bot" style="max-width:none;margin-top:10px">' +
              '<div class="typing"><i></i><i></i><i></i></div></div>';
    }

    if (subs) html += '<div class="chips">' + subs + "</div>";

    html += '<div class="section-title">' + esc(t("common_concerns", "Commonly reported here")) + "</div><ul class='list-plain'>" +
            r.concerns.map(c => "<li>" + esc(c) + "</li>").join("") + "</ul>";

    html += '<div class="section-title danger">' + esc(t("red_flags", "Get help immediately if")) + "</div><ul class='list-flag'>" +
            r.red_flags.map(c => "<li>" + esc(c) + "</li>").join("") + "</ul>";

    html += '<div class="section-title">' + esc(t("questions", "Questions worth answering")) + "</div><ul class='list-q'>" +
            r.questions.map(c => "<li>" + esc(c) + "</li>").join("") + "</ul>";

    const specialty = (r.specialty || "doctor");
const city = (state.profile && state.profile.city) ? state.profile.city : "Kolkata";
const q = encodeURIComponent(specialty + " near " + city);
const gmaps = "https://www.google.com/maps/search/?api=1&query=" + q;
const amaps = "http://maps.apple.com/?q=" + q;

html += '<div class="row">' +
  '<button class="btn primary" data-act="ask">Describe my symptom</button>' +
  '<button class="btn" data-act="find">Find a ' + esc(specialty.toLowerCase()) + '</button>' +
  '<a class="btn" href="' + gmaps + '" target="_blank" rel="noopener">Google Maps</a>' +
  '<a class="btn" href="' + amaps + '" target="_blank" rel="noopener">Apple Maps</a>' +
  '<button class="btn ghost" data-act="log">Log this area</button></div>';
    html += "</div>";

    state.regionData = r;
    $("#regionCard").innerHTML = html;
  }

  /* Delegated once in wire(); re-rendering the card must not stack listeners. */
  function onRegionCardClick(ev) {
    const sub = ev.target.closest("[data-subregion]");
    if (sub) { selectRegion(sub.dataset.subregion); return; }
    const act = ev.target.closest("[data-act]");
    const r = state.regionData;
    if (!act || !r) return;
    if (act.dataset.act === "ask") {
      showTab("chat");
      setMode("triage");
      $("#chatInput").value = "It is my " + r.label.toLowerCase() + ". ";
      $("#chatInput").focus();
    } else if (act.dataset.act === "find") {
      showTab("care");
      $("#cSpecialty").value = r.specialty;
      loadProviders();
    } else if (act.dataset.act === "log") {
      addLogEntry("symptom", r.label, r.id);
    }
  }

  /* ------------------------------------------------------------------ *
   * chat
   * ------------------------------------------------------------------ */

  function setMode(mode) {
    state.mode = mode;
    $$("#modeChips .chip").forEach(c => c.classList.toggle("active", c.dataset.mode === mode));
  }

  function bubble(role, html, meta) {
    const div = document.createElement("div");
    div.className = "msg " + role;
    div.innerHTML = html + (meta ? '<div class="msg-meta">' + esc(meta) + "</div>" : "");
    $("#thread").appendChild(div);
    $("#thread").scrollTop = $("#thread").scrollHeight;
    return div;
  }

  function urgencyBlock(triage) {
    if (!triage) return "";
    return '<div class="urgency ' + esc(triage.colour) + '"><div>' +
      "<strong>" + esc(triage.label) + "</strong>" +
      "<span>" + esc(triage.action) + "</span>" +
      (triage.flags && triage.flags.length
        ? "<small>Triggered by: " + esc(triage.flags.map(f => f.flag).join("; ")) + "</small>"
        : "") +
      "</div></div>";
  }

  function crisisBlock(crisis) {
    const nums = (crisis.numbers.lines || []).map(l =>
      '<div class="tel"><span>' + esc(l.name) +
      (l.note ? "<small>" + esc(l.note) + "</small>" : "") + "</span>" +
      '<a href="tel:' + esc(l.number.replace(/\s/g, "")) + '">' + esc(l.number) + "</a></div>").join("");
    return '<div class="crisis-card"><h3>' + esc(crisis.headline) + "</h3><p>" +
           esc(crisis.body) + "</p>" + nums + "</div>";
  }

  const CHAT_TIMEOUT_MS = 60000;

  /* A failed request must never leave the composer locked or a bubble stuck on
     the typing dots. Every path below restores the UI in `finally`, including
     an abort, so there is no combination of failures that strands the user. */
  function setComposerBusy(busy) {
    ["#sendBtn", "#chatInput", "#micBtn"].forEach(sel => {
      const el = $(sel);
      if (el) el.disabled = busy;
    });
    const thread = $("#thread");
    if (thread) thread.setAttribute("aria-busy", busy ? "true" : "false");
  }

  /* Users get a plain sentence and a next step, never an exception string.
     The raw message is still available in the console for us. */
  function friendlyError(e) {
    const raw = (e && e.message) || "";
    if (/timed out/i.test(raw)) {
      return "That took too long to come back. The model may be busy — try again, " +
             "or ask something shorter.";
    }
    if (/failed to fetch|networkerror|load failed|could not reach/i.test(raw)) {
      return tf("err_server",
                "Could not reach the {app} server. Check it is still running, then try again.");
    }
    return "Something went wrong sending that. Nothing was saved — please try again.";
  }

  function errorBubbleHtml(e) {
    if (e) console.warn("chat request failed:", e);
    return '<div class="msg-error"><strong>' +
           esc(t("err_no_reply", "Could not get a reply")) + "</strong>" +
           "<p>" + esc(friendlyError(e)) + "</p></div>";
  }

  function rethinkControl() {
    const wrap = document.createElement("div");
    wrap.className = "msg-actions";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "rethink-btn";
    btn.textContent = t("rethink", "Rethink");
    btn.title = t("rethink_hint", "Ask again for a different answer");
    wrap.appendChild(btn);
    return wrap;
  }

  /* Renders an assistant turn and decides whether it may be re-rolled.
     Two answers are locked: a crisis card (deterministic, produced without a
     model — re-rolling it is meaningless) and anything the rule engine banded
     as an emergency. Letting someone reshuffle an emergency until it reads
     more comfortably is precisely the failure this app is built to avoid. */
  /* A crisis card is the one answer a non-reader most needs read aloud — but
     only the instruction. Speaking the whole card (headline, body, eight
     helpline names and numbers) buries the single thing that matters under
     twenty seconds of audio. One short directive, with the primary number when
     we have it, then silence so the screen can be used. */
  /* Fixed, and deliberately so. It points at the SOS button rather than reading
     a number out, because nothing spoken may imply the app is placing a call —
     SOS stays a manual tap, always. It is also short: reading a whole crisis
     card aloud buries the one instruction that matters under twenty seconds of
     helpline names. One sentence, then silence, so the screen can be used. */
  const EMERGENCY_TTS_FALLBACK =
    "Medical emergency detected. Please tap the red SOS button immediately.";

  function speakEmergencyDirective() {
    if (!state.speak || !speakSupported()) return;
    // Read at speak time, not module load: the one line a non-reader depends on
    // must be in the language they actually selected.
    speakText(t("emergency_tts", EMERGENCY_TTS_FALLBACK));
  }

  /* Every assistant answer is spoken from here and nowhere else. Speech used to
     be triggered by the callers, which meant an emergency-banded reply got read
     out in full — the exact case that must not happen. One place decides. */
  function renderAssistant(el, data, payload, historyIndex) {
    if (data.crisis) {
      el.innerHTML = crisisBlock(data.crisis);
      el._rethink = null;
      speakEmergencyDirective();
      return;
    }
    el.innerHTML = urgencyBlock(data.triage) + md(data.reply) +
      (data.notice ? '<div class="msg-meta">' + esc(data.notice) + "</div>" : "");

    const locked = !!(data.triage && data.triage.band === "emergency");
    if (locked) {
      el._rethink = null;
      // Directive only. The full answer is on screen to read; what gets spoken
      // is the single action.
      speakEmergencyDirective();
      return;
    }
    el._rethink = { payload: payload, index: historyIndex };
    el.appendChild(rethinkControl());
    if (state.speak) speakText(data.reply);
  }

  async function send() {
    const input = $("#chatInput");
    const text = input.value.trim();
    if (!text && !state.image) return;
    if (state.chatBusy) return;              // guard against double submits

    stopSpeaking();          // a new question supersedes the previous answer
    micStatus("");
    const imgHtml = state.image ? '<img src="' + esc(state.image) + '" alt="attached photo">' : "";
    bubble("user", imgHtml + md(text));
    state.history.push({ role: "user", content: text });
    input.value = "";
    input.style.height = "auto";

    const pending = bubble("bot", '<div class="typing"><i></i><i></i><i></i></div>');
    const image = state.image;
    clearImage();

    // Snapshot the exact request so Rethink can replay this turn verbatim,
    // rather than rebuilding it from state that may have moved on since.
    const payload = {
      message: text,
      lang: state.lang,
      mode: state.mode,
      history: state.history.slice(-12),
      region: state.region || "",
      image: image,
      profile_id: activeProfileId(),
      region_code: state.regionCode,
    };

    if (isOffline()) {
      // Deliberately not answered from cache: a stored reply against a new
      // symptom is worse than no reply. Triage stays a live decision.
      pending.innerHTML = '<div class="msg-error"><strong>' +
        esc(t("err_no_reply", "Could not get a reply")) + "</strong><p>" +
        esc(t("offline_chat", "You are offline, so the assistant cannot answer right now. " +
                                "SOS numbers, the body map and Calm still work.")) + "</p></div>";
      return;
    }

    state.chatBusy = true;
    setComposerBusy(true);
    let data;
    try {
      data = await post("/api/chat", payload, { timeoutMs: CHAT_TIMEOUT_MS });
    } catch (e) {
      pending.innerHTML = errorBubbleHtml(e);
      return;                                // `finally` still restores the composer
    } finally {
      state.chatBusy = false;
      setComposerBusy(false);
    }

    if (data.crisis) {
      // Safety path is never suppressed, even if the profile changed under it.
      renderAssistant(pending, data, payload, -1);
      return;
    }

    // The answer belongs to whoever asked. If the family switched members while
    // it was in flight, `pending` is already detached from a cleared thread —
    // but the history push would still land in the new member's context and be
    // sent back with their next question.
    if (payload.profile_id !== activeProfileId()) return;

    state.history.push({ role: "assistant", content: data.reply });
    renderAssistant(pending, data, payload, state.history.length - 1);

    // Speaking is handled inside renderAssistant, which is the only place that
    // knows whether this answer is an emergency and must be summarised.
    if (data.triage && data.triage.band === "emergency") openSos();
  }

  async function rethink(btn) {
    const el = btn.closest(".msg.bot");
    const ctx = el && el._rethink;
    if (!ctx || el.dataset.rethinking === "1") return;

    // Same rule as send(): asking again supersedes the answer being read out.
    // Without this the old reply keeps talking over the new one and only stops
    // when the replacement cuts it off mid-word.
    stopSpeaking();

    // Snapshot BEFORE disabling the button: `disabled` reflects to an attribute,
    // so capturing afterwards bakes it into the restored markup and the control
    // comes back permanently dead.
    const previous = el.innerHTML;

    if (isOffline()) {
      const note = document.createElement("div");
      note.className = "msg-meta msg-meta-error";
      note.textContent = t("rethink_offline", "You are offline — cannot rethink this right now.");
      el.appendChild(note);
      return;
    }

    el.dataset.rethinking = "1";
    btn.disabled = true;
    el.innerHTML = '<div class="typing"><i></i><i></i><i></i></div>' +
                   '<div class="msg-meta">' + esc(t("rethinking", "Rethinking…")) + "</div>";

    let data;
    try {
      data = await post("/api/chat", ctx.payload, { timeoutMs: CHAT_TIMEOUT_MS });
    } catch (e) {
      console.warn("rethink failed:", e);
      el.innerHTML = previous;               // restores the answer and its button
      const note = document.createElement("div");
      note.className = "msg-meta msg-meta-error";
      note.textContent = friendlyError(e);
      el.appendChild(note);
      return;
    } finally {
      el.dataset.rethinking = "0";
    }

    // Keep the conversation history consistent with what is now on screen.
    if (ctx.index >= 0 && state.history[ctx.index] &&
        state.history[ctx.index].role === "assistant") {
      state.history[ctx.index].content = data.reply || "";
    }

    // A reroll can legitimately come back as a crisis or emergency answer;
    // renderAssistant re-applies the lock in that case.
    renderAssistant(el, data, ctx.payload, ctx.index);
    if (data.triage && data.triage.band === "emergency") {
      openSos();
    }
  }

  function clearImage() {
    state.image = null;
    $("#attachPreview").classList.add("hidden");
    $("#attachPreview").innerHTML = "";
    $("#imgInput").value = "";
  }

  /* ---- voice ---- */

  /* ---- voice ------------------------------------------------------------
     Speech is the primary input path for the low-literacy audience, so both
     halves have to fail quietly rather than looking broken.

     Two deliberate choices:

     1. The transcript FILLS THE BOX; it does not auto-send. Recognition
        mishears, and this app routes what you say into a triage engine — a
        misheard symptom that sends itself gives the user no chance to catch it.
        They read it, fix it, then press Send.

     2. The listening state renders next to the composer. It used to write to
        #figHint, which lives on the body-map tab — the one screen a chatting
        user is guaranteed not to be looking at. */

  const SPEAK_KEY = "health.speakAnswers";
  let recog = null;

  /* Bumped by every stopSpeaking() and every new utterance. A reply still
     waiting out its start delay re-checks this before it speaks, so turn 2 can
     never be talked over by turn 1, and Stop kills a queued reply as well as a
     playing one. Declared up here because stopSpeaking() reads it. */
  let speakSeq = 0;

  function micStatus(msg, isError) {
    const el = $("#micStatus");
    if (!el) return;
    el.textContent = msg || "";
    el.classList.toggle("is-error", !!isError);
  }

  function setMicListening(on) {
    const btn = $("#micBtn");
    if (btn) {
      btn.classList.toggle("recording", !!on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    }
    // The Simple-mode body mic is a second face for this same recogniser, so it
    // has to show the same state rather than looking idle while it listens.
    const bodyBtn = $("#bodySimpleMic");
    if (bodyBtn) {
      bodyBtn.classList.toggle("listening", !!on);
      bodyBtn.setAttribute("aria-pressed", on ? "true" : "false");
    }
  }

  /* Recognisers pad a phrase with a trailing full stop, and hand back a bare
     "." or "," when they heard breath rather than words. Neither belongs in a
     box the user is about to send to a triage engine. "?" and "!" are kept —
     those carry meaning the user actually said. */
  function cleanTranscript(s) {
    const out = String(s || "").replace(/[\s.,;:।]+$/, "").trim();
    return hasSpeakableContent(out) ? out : "";
  }

  function toggleMic() {
    const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Rec) {
      micStatus(t("voice_unsupported", "Voice not supported on this device."), true);
      toast(t("voice_unsupported", "Voice not supported on this device."));
      return;
    }
    if (recog) { recog.stop(); return; }   // second tap = stop

    // Browser speech recognition sends audio to a cloud service, so it cannot
    // work in a shadow zone. Say that plainly instead of failing obscurely.
    if (isOffline()) {
      micStatus(t("mic_offline", "Voice input needs internet."), true);
      toast(t("mic_offline", "Voice input needs internet."));
      return;
    }

    try {
      recog = new Rec();
    } catch (e) {
      micStatus(t("voice_unsupported", "Voice not supported on this device."), true);
      return;
    }
    recog.lang = state.lang;          // follows #langSelect / profile language
    recog.interimResults = true;
    recog.continuous = false;

    setMicListening(true);
    micStatus(t("listening", "Listening…"));

    /* ev.results is CUMULATIVE — it holds every result of this session, not
       just the new one. Reading from ev.resultIndex and appending to a running
       string double-counts any result the engine revises, which is how a second
       or third phrase came back as "I have a headache I have a headache".
       Rebuilding from index 0 each time is both shorter and correct. */
    recog.onresult = (ev) => {
      let finalText = "", interim = "";
      for (let i = 0; i < ev.results.length; i++) {
        const chunk = ev.results[i][0].transcript;
        if (ev.results[i].isFinal) finalText += chunk; else interim += chunk;
      }
      const input = $("#chatInput");
      input.value = (finalText + interim).trim();
      input.style.height = "auto";
      input.style.height = Math.min(input.scrollHeight, 140) + "px";
    };

    recog.onerror = (ev) => {
      const err = (ev && ev.error) || "";
      if (err === "not-allowed" || err === "service-not-allowed") {
        micStatus(t("mic_permission_denied", "Microphone access denied."), true);
        toast(t("mic_permission_denied", "Microphone access denied."));
      } else if (err === "no-speech") {
        micStatus("Did not catch that. Tap the mic and try again.", true);
      } else if (err === "network") {
        micStatus(t("mic_offline", "Voice input needs internet."), true);
      } else if (err !== "aborted") {
        micStatus("Voice input did not work. You can still type.", true);
      }
    };

    recog.onend = () => {
      recog = null;
      setMicListening(false);
      // Transcript stays in the box; the user reads it and presses Send.
      const input = $("#chatInput");
      input.value = cleanTranscript(input.value);
      const typed = input.value;
      if (typed && !$("#micStatus").classList.contains("is-error")) {
        micStatus("Check the text, then press Send.");
        $("#chatInput").focus();
      } else if (!typed && !$("#micStatus").classList.contains("is-error")) {
        micStatus("");
      }
    };

    try {
      recog.start();
    } catch (e) {
      recog = null;
      setMicListening(false);
      micStatus("Voice input did not start. You can still type.", true);
    }
  }

  /* ---- speak answers ---- */

  /* Voice labels live on buttons whose text is set from JS, so the data-i18n
     sweep in applyLanguage() does not reach them. */
  function applyVoiceLabels() {
    const mic = $("#micBtn");
    if (mic) {
      const label = t("mic", "Tap to speak");
      mic.title = label;
      mic.setAttribute("aria-label", label);
    }
    const bodyMic = $("#bodySimpleMic");
    if (bodyMic) {
      const bodyLabel = t("body_mic", "Tap to speak");
      bodyMic.title = bodyLabel;
      bodyMic.setAttribute("aria-label", bodyLabel);
    }
    const speak = $("#speakToggle");
    if (speak) speak.textContent = "\uD83D\uDD0A " + t("speak_answers", "Speak answers");
    const stop = $("#stopSpeakBtn");
    if (stop) stop.textContent = "\u25A0 " + t("stop_speaking", "Stop speaking");
  }

  function speakSupported() {
    return typeof window !== "undefined" && !!window.speechSynthesis &&
           typeof window.SpeechSynthesisUtterance === "function";
  }

  function setStopSpeakVisible(on) {
    const btn = $("#stopSpeakBtn");
    if (btn) btn.classList.toggle("hidden", !on);
  }

  function stopSpeaking() {
    speakSeq++;               // invalidates any reply still waiting to start
    if (!speakSupported()) return;
    try { speechSynthesis.cancel(); } catch (e) { /* nothing playing */ }
    setStopSpeakVisible(false);
  }

  function setSpeakAnswers(on) {
    state.speak = !!on;
    try { localStorage.setItem(SPEAK_KEY, on ? "true" : "false"); } catch (e) { /* storage off */ }
    const btn = $("#speakToggle");
    if (btn) btn.setAttribute("aria-pressed", on ? "true" : "false");
    // Keep the Calm player's own cue toggle showing the same truth.
    const play = $("#playVoice");
    if (play) play.classList.toggle("primary", !!on);
    if (!on) stopSpeaking();
    return state.speak;
  }

  function initVoice() {
    let saved = null;
    try { saved = localStorage.getItem(SPEAK_KEY); } catch (e) { saved = null; }

    // Simple mode exists for people who find reading hard, so spoken answers
    // default ON there — but only until the user expresses a preference.
    const initial = (saved === "true") || (saved === null && isSimpleMode());
    setSpeakAnswers(initial);
    applyVoiceLabels();

    if (!speakSupported()) {
      const btn = $("#speakToggle");
      if (btn) {
        btn.disabled = true;
        btn.title = "Voice not supported in this browser";
      }
    }
    const toggle = $("#speakToggle");
    if (toggle) toggle.addEventListener("click", () => {
      const next = setSpeakAnswers(!state.speak);
      toast(next ? t("speak_on", "Voice on") : t("speak_off", "Voice off"));
    });
    const stop = $("#stopSpeakBtn");
    if (stop) stop.addEventListener("click", () => { stopSpeaking(); toast(t("stop_speaking", "Stop speaking")); });

    // Voices load asynchronously in most browsers; nothing to do but re-read.
    if (speakSupported()) {
      refreshVoices();                                  // may be empty this early
      if (typeof speechSynthesis.addEventListener === "function") {
        // Fires once the engine finishes loading its voice list, which on a
        // cold start happens after boot. Without this the first spoken reply
        // of a session gets the default (English) voice.
        speechSynthesis.addEventListener("voiceschanged", refreshVoices);
      }
    }
  }

  /* getVoices() is asynchronous in every major browser and returns [] for the
     first few hundred milliseconds after load. That empty result was the whole
     bug: no voice got assigned, the engine fell back to its default (an English
     one), and an English voice reading Devanagari pronounces none of the
     letters — only the ASCII punctuation that survived. That is the
     "dot dot comma" the user heard. */
  let voiceCache = [];

  function refreshVoices() {
    try { voiceCache = speechSynthesis.getVoices() || []; }
    catch (e) { voiceCache = []; }
    return voiceCache;
  }

  function normLang(code) {
    return String(code || "").replace("_", "-").toLowerCase();
  }

  function pickVoice(langCode) {
    const want = normLang(langCode || state.lang);
    const base = want.split("-")[0];
    const voices = voiceCache.length ? voiceCache : refreshVoices();
    if (!voices.length) return null;
    // Exact locale first (hi-IN), then any voice for the language (hi-*).
    return voices.find(v => normLang(v.lang) === want) ||
           voices.find(v => normLang(v.lang).split("-")[0] === base) ||
           null;
  }

  /* A device with no Hindi voice still speaks — in whatever the engine defaults
     to — so the reply sounds wrong rather than silent, and the user has no way
     to know why. Say it once per language per session; saying it per message
     would be worse than saying nothing. */
  const voiceWarned = new Set();

  function warnMissingVoice(langCode) {
    if (!state.speak) return;
    // Before the engine reports its voices, "no match" means "not loaded yet".
    if (!voiceCache.length) return;
    const base = normLang(langCode || state.lang).split("-")[0];
    if (!base || voiceWarned.has(base)) return;
    voiceWarned.add(base);
    const langs = (state.boot && state.boot.languages && state.boot.languages.languages) || [];
    const entry = langs.find(l => normLang(l.code).split("-")[0] === base);
    const name = (entry && (entry.english || entry.native)) || base;
    toast(tf("voice_missing", "No {lang} voice on this device.", { lang: name }));
  }

  /* Speech reads punctuation literally. Markdown that looks fine on screen
     becomes "star star dash dot dot dot" out loud, so it is stripped here —
     but only ASCII syntax. Nothing in this function touches Devanagari,
     Bengali, Tamil or any other script: the ranges are all ASCII. */
  function sanitizeForSpeech(text) {
    return String(text || "")
      .replace(/```[\s\S]*?```/g, " ")        // fenced code blocks
      .replace(/`([^`]*)`/g, "$1")            // inline code, keep the words
      .replace(/[*_#>]/g, " ")                // bold / italic / heading / quote
      .replace(/^[ \t]*[-•·]\s+/gm, " ")      // list bullets at line starts
      .replace(/…/g, " ")                // … ellipsis
      .replace(/\.{3,}/g, " ")                // ... ellipsis
      .replace(/\r?\n+/g, ". ")               // line breaks become sentence breaks
      .replace(/[ \t]{2,}/g, " ")
      .replace(/\s+([.,;:!?।])/g, "$1")       // stray space before punctuation
      .replace(/([.,;:!?।])\s*(?:[.,;:!?।]\s*)+/g, "$1 ")  // collapse runs of punctuation
      .replace(/\s{2,}/g, " ")
      .trim();
  }

  /* True only if something is left that a voice can actually pronounce. The
     class is ASCII whitespace, digits and punctuation, plus the few non-ASCII
     marks that behave like punctuation — the danda that ends a Devanagari
     sentence, ellipsis, dashes and smart quotes. Every actual script falls
     outside it and therefore counts as speakable. */
  function hasSpeakableContent(s) {
    return /[^\s\d!-\/:-@\[-`{-~।॥–—‘’“”…•·]/
      .test(String(s || ""));
  }

  /* A spinner label is not an answer. Nothing routes one into speech today, but
     "Rethinking…" replaces a reply in the very same element it is read from, so
     the guard belongs here rather than in a comment. Checked against the live
     string pack, so it holds in Hindi and Bengali and not just English. */
  const PROGRESS_KEYS = ["rethinking", "listening", "care_searching",
                         "login_working", "sending", "thinking"];

  function isProgressLabel(s) {
    const norm = (x) => String(x || "").replace(/[\s.…]+$/, "").trim().toLowerCase();
    const n = norm(s);
    if (!n) return true;
    if (/^(thinking|rethinking|loading|searching|sending|working|please wait)$/.test(n)) return true;
    return PROGRESS_KEYS.some(k => state.ui && state.ui[k] && norm(state.ui[k]) === n);
  }

  /* The one gate every spoken string passes through. Returns "" for anything
     not worth saying — an ellipsis, a run of punctuation, a loading label —
     and callers read "" as "stay quiet". */
  function ttsSafeText(text) {
    const plain = sanitizeForSpeech(text).slice(0, 900);   // truncate, never loop
    if (!plain || !hasSpeakableContent(plain)) return "";  // "…", "।।", ", , ,"
    if (isProgressLabel(plain)) return "";
    return plain;
  }

  /* Which language to SPEAK a string in — not the same question as which
     language the app is showing. An offline or fallback answer comes back in
     English while the UI is set to Hindi, and the reverse happens whenever a
     pack falls back. A Hindi voice reading Latin letters, or an English voice
     reading Devanagari, is exactly the "dot dot dot" in the bug report: the
     voice pronounces only the ASCII punctuation it recognises.

     Trust the script actually in the text. This chooses a voice and nothing
     else — state.lang is never written here, so the UI language does not move. */
  const SCRIPT_RANGES = [
    ["deva", /[ऀ-ॿ]/, "hi-IN"],
    ["beng", /[ঀ-৿]/, "bn-IN"],
    ["guru", /[਀-੿]/, "pa-IN"],
    ["gujr", /[઀-૿]/, "gu-IN"],
    ["orya", /[଀-୿]/, "or-IN"],
    ["taml", /[஀-௿]/, "ta-IN"],
    ["telu", /[ఀ-౿]/, "te-IN"],
    ["knda", /[ಀ-೿]/, "kn-IN"],
    ["mlym", /[ഀ-ൿ]/, "ml-IN"],
    ["arab", /[؀-ۿ]/, "ur-IN"],
    ["latn", /[A-Za-z]/, "en-IN"],              // last: mixed text keeps its script
  ];

  // Devanagari is Hindi/Marathi/Nepali and Bengali is Bengali/Assamese, so the
  // user's own locale wins whenever the script matches it — a Marathi session
  // is not downgraded to hi-IN just because both use Devanagari.
  const LANG_SCRIPT = {
    hi: "deva", mr: "deva", ne: "deva", bn: "beng", as: "beng", pa: "guru",
    gu: "gujr", or: "orya", ta: "taml", te: "telu", kn: "knda", ml: "mlym",
    ur: "arab", ar: "arab",
  };

  function speechLangFor(text) {
    const cur = state.lang || "en-IN";
    const mine = LANG_SCRIPT[normLang(cur).split("-")[0]] || "latn";
    // The danda and double danda live in the Devanagari block but end sentences
    // in Bengali, Assamese and Punjabi too. Left in, a Bengali reply matches
    // Devanagari on its final character and gets read by a Hindi voice.
    const hit = SCRIPT_RANGES.find(entry => entry[1].test(text.replace(/[।॥]/g, " ")));
    if (!hit || hit[0] === mine) return cur;    // same script — keep their locale
    return hit[2];
  }

  function speakText(text, langCode) {
    if (!speakSupported()) return;               // silent no-op, never an error
    const plain = ttsSafeText(text);
    if (!plain) return;
    const lang = langCode || speechLangFor(plain);

    stopSpeaking();                              // never overlap two utterances
    const gen = speakSeq;                        // this utterance's claim

    const emit = () => {
      if (gen !== speakSeq) return;              // superseded while we waited
      const match = pickVoice(lang);
      if (!match) {
        warnMissingVoice(lang);
        // With no voice for this script the engine falls back to its default,
        // and an English default reading Devanagari pronounces nothing but the
        // punctuation. Latin text is safe in any voice; anything else stays
        // quiet, and the toast above says why.
        if (/[^ -ɏ]/.test(plain)) return;
      }
      let u;
      try { u = new SpeechSynthesisUtterance(plain); } catch (e) { return; }
      u.lang = lang;                             // always set, even with no voice match
      u.rate = 0.98;
      if (match) u.voice = match;
      u.onend = () => setStopSpeakVisible(false);
      u.onerror = () => setStopSpeakVisible(false);
      try {
        speechSynthesis.speak(u);
        setStopSpeakVisible(true);
      } catch (e) {
        setStopSpeakVisible(false);
      }
    };

    // Two reasons never to speak in the same tick as the cancel above. On a
    // cold load the voice list is still empty, and speaking then is how a Hindi
    // reply gets an English voice. From turn 2 on, cancel() leaves the engine
    // mid-teardown for a moment, and speaking into that window is how a reply
    // comes back clipped or never starts at all.
    const ready = voiceCache.length || refreshVoices().length;
    setTimeout(function () { refreshVoices(); emit(); }, ready ? 60 : 250);
  }

  /* ------------------------------------------------------------------ *
   * calm
   * ------------------------------------------------------------------ */

  function renderProtocolGrid(list) {
    state.protocolList = list;
    if (!list || !list.length) {
      $("#protocolGrid").innerHTML = '<div class="card"><p class="muted">' +
        esc(isOffline()
            ? "Breathing exercises will appear here once you have been online at least once."
            : t("no_results", "Nothing here yet.")) + "</p></div>";
      return;
    }
    $("#protocolGrid").innerHTML = list.map(p =>
      '<div class="card proto-card" data-proto="' + esc(p.id) + '">' +
      '<div class="proto-time">' + esc(fmtMinutes(p.minutes)) + "</div>" +
      "<h2>" + esc(p.label) + "</h2>" +
      '<p class="muted">' + esc(p.best_for) + "</p></div>").join("");
  }

  async function suggestProtocols() {
    const text = $("#moodInput").value.trim();
    if (!text) return;
    const data = await post("/api/wellness/suggest", {
      mood: text,
      pressure: text,
      role: state.profile ? state.profile.role : "student",
      profile_id: activeProfileId(),
      region_code: state.regionCode,
    });
    $("#crisisSlot").innerHTML = data.crisis ? crisisBlock(data.crisis) : "";
    renderProtocolGrid(data.protocols.map(p => ({
      id: p.id, label: p.label, minutes: p.minutes, best_for: p.best_for,
    })));
    toast(tf("protocols_picked", "Picked {count} for you.",
              { count: data.protocols.length }));
  }

  async function openProtocol(id) {
    const data = await api("/api/wellness?id=" + encodeURIComponent(id));
    state.protocol = data.protocol;
    stopPlayer();
    $("#playerCard").classList.remove("hidden");
    $("#playerTitle").textContent = state.protocol.label;
    $("#playerWhy").textContent = state.protocol.why;
    $("#playerClosing").textContent = "";
    $("#breathCue").textContent = state.protocol.best_for;
    $("#breathCount").textContent = fmtMinutes(state.protocol.minutes);
    $("#playBtn").textContent = t("start", "Start");
    $("#playerProgress").style.width = "0%";
    $("#playerCard").scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function stopPlayer() {
    if (state.player) { clearInterval(state.player.tick); state.player = null; }
    $("#breathOrb").className = "breath-orb";
    if (window.speechSynthesis) speechSynthesis.cancel();
  }

  function togglePlayer() {
    if (state.player) {
      stopPlayer();
      $("#playBtn").textContent = t("start", "Start");
      $("#breathCue").textContent = "Paused";
      return;
    }
    const proto = state.protocol;
    if (!proto || !proto.steps || !proto.steps.length) return;

    const total = proto.steps.reduce((sum, s) => sum + s.seconds, 0);
    state.player = { index: 0, left: proto.steps[0].seconds, elapsed: 0, tick: null };
    $("#playBtn").textContent = t("stop", "Stop");
    applyStep(proto.steps[0]);

    state.player.tick = setInterval(() => {
      const p = state.player;
      if (!p) return;
      p.left -= 1;
      p.elapsed += 1;
      $("#breathCount").textContent = Math.max(0, p.left);
      $("#playerProgress").style.width = Math.min(100, (p.elapsed / total) * 100) + "%";

      if (p.left <= 0) {
        p.index += 1;
        if (p.index >= proto.steps.length) {
          stopPlayer();
          $("#playBtn").textContent = t("start", "Start");
          $("#breathCue").textContent = "Done.";
          $("#breathCount").textContent = "✓";
          $("#playerClosing").textContent = proto.closing || "";
          if (state.speak) speakText(proto.closing || "Done.");
          return;
        }
        const step = proto.steps[p.index];
        p.left = step.seconds;
        applyStep(step);
      }
    }, 1000);
  }

  function applyStep(step) {
    $("#breathCue").textContent = step.cue;
    $("#breathCount").textContent = step.seconds;
    const orb = $("#breathOrb");
    orb.className = "breath-orb";
    if (step.phase === "in") orb.classList.add("inhale");
    else if (step.phase === "out") orb.classList.add("exhale");
    if (state.speak) speakText(step.cue);
  }

  /* ------------------------------------------------------------------ *
   * move
   * ------------------------------------------------------------------ */

  function buildFitnessForm() {
    const o = state.boot.fitness_options;
    const fill = (sel, items) => {
      $(sel).innerHTML = items.map(i =>
        '<option value="' + esc(i.id) + '">' + esc(i.label) + "</option>").join("");
    };
    fill("#fLevel", o.levels);
    fill("#fEquip", o.equipment);
    fill("#fGoal", o.goals);
    $("#fLimits").innerHTML = o.limits.map(l =>
      '<button type="button" class="chip" data-limit="' + esc(l.id) + '">' + esc(l.label) + "</button>").join("");
    renderQuickPlans(DEMO_MOVE_PLANS);
  }

  /* Demo-ready routines. These are hand-authored, one-tap sessions for busy
     students and office workers — a fixed warm_up / main / cool_down, not a
     generated week. The step strings are English literals for now; they are
     kept in a flat array per phase so each can later be swapped for a
     t("...", "...") key without touching the renderer. */
  function renderQuickPlans(list) {
    const wrap = $("#quickPlans");
    if (!wrap) return;
    if (!list || !list.length) return;
    $("#quickCard").classList.remove("hidden");
    wrap.innerHTML = list.map(src => localizedDemoPlan(src)).map(p =>
      '<button type="button" class="quick-plan" data-plan="' + esc(p.id) + '">' +
      '<span class="qp-meta"><span class="qp-tag">' + esc(p.tag) + "</span>" +
      '<span class="qp-dur">' + esc(fmtMinutes(p.duration)) + "</span></span>" +
      "<strong>" + esc(p.title) + "</strong>" +
      "<small>" + esc(p.goal) + "</small></button>").join("");
  }

  function useQuickPlan(id) {
    const plan = DEMO_MOVE_PLANS.find(p => p.id === id);
    if (!plan) return;
    renderDemoPlan(plan);
    $("#planOut").scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function renderDemoPlan(source) {
    state.plan = null;                       // not a server plan; no coaching/rules
    // Store the English source, not the localised copy: a language switch
    // re-renders from here, and re-localising an already-localised plan would
    // pin it to whichever language it was first opened in.
    state.demoPlan = source;
    const plan = localizedDemoPlan(source);
    const phase = (title, items, cls) => {
      if (!items || !items.length) return "";
      return '<div class="session"><div class="session-head"><h3>' + esc(title) +
        '</h3></div><ul class="qp-steps qp-' + cls + '">' +
        items.map(s => '<li><span class="qp-bullet"></span><span>' + esc(s) + "</span></li>").join("") +
        "</ul></div>";
    };
    const html =
      '<div class="card">' +
        '<div class="qp-meta"><span class="qp-tag">' + esc(plan.tag) + "</span>" +
        '<span class="qp-dur">' + esc(fmtMinutes(plan.duration)) + "</span></div>" +
        "<h2>" + esc(plan.title) + "</h2>" +
        '<p class="muted">' + esc(plan.goal) + "</p>" +
        '<div class="qp-flow">' +
          '<span class="qp-flow-item">' + esc(t("warm_up", "Warm up")) + "</span>" +
          '<span class="qp-flow-arrow" aria-hidden="true">→</span>' +
          '<span class="qp-flow-item">' + esc(t("main_work", "Main")) + "</span>" +
          '<span class="qp-flow-arrow" aria-hidden="true">→</span>' +
          '<span class="qp-flow-item">' + esc(t("cool_down", "Cool down")) + "</span>" +
        "</div>" +
      "</div>" +
      '<div class="card">' +
        phase(t("warm_up", "Warm up"), plan.steps.warm_up, "warm") +
        phase(t("main_work", "Main"), plan.steps.main, "main") +
        phase(t("cool_down", "Cool down"), plan.steps.cool_down, "cool") +
      "</div>" +
      (plan.tip ? '<div class="card"><div class="notice qp-tip">' +
        "<strong>" + esc(t("plan_tip", "Make it work for you")) + ".</strong> " + esc(plan.tip) +
        "</div></div>" : "") +
      '<div class="card"><p class="fineprint">' +
        esc(t("plan_disclaimer", "Check with a doctor before starting if you have a heart condition, are pregnant, or are recovering from surgery or injury.")) +
      "</p></div>";
    $("#planOut").innerHTML = html;
  }

  async function generatePlan() {
    if (isOffline()) {
      // Custom plans need the server (the generator lives in Python). The
      // ready-made plans above are fully client-side, so point there instead
      // of showing a dead error card.
      $("#planOut").innerHTML =
        '<div class="card"><div class="offline-note">' +
        esc(t("offline_plan", "You are offline, so a custom plan can't be built right now. " +
                              "The ready-made plans above work offline — tap one to start.")) +
        "</div></div>";
      return;
    }
    const limits = $$("#fLimits .chip.active").map(c => c.dataset.limit);
    const pid = activeProfileId();           // this plan belongs to this member
    $("#planBtn").disabled = true;
    $("#planOut").innerHTML = '<div class="card"><div class="typing"><i></i><i></i><i></i></div></div>';
    try {
      const data = await post("/api/fitness/plan", {
        days: +$("#fDays").value,
        minutes: +$("#fMinutes").value,
        level: $("#fLevel").value,
        equipment: $("#fEquip").value,
        goal: $("#fGoal").value,
        limits: limits,
        lang: state.lang,
        profile_id: activeProfileId(),
        name: state.profile ? state.profile.name : "",
        coach: true,
      });
      if (pid !== activeProfileId()) return;   // switched members mid-generate
      renderPlan(data.plan);
    } catch (e) {
      if (pid !== activeProfileId()) return;
      $("#planOut").innerHTML = '<div class="card"><p class="muted">' + esc(e.message) + "</p></div>";
    } finally {
      $("#planBtn").disabled = false;
    }
  }

  function renderPlan(plan) {
    state.plan = plan;
    const s = plan.summary;
    let html = '<div class="card"><h2>' + esc(t("weekly_plan", "Your week")) + "</h2>" +
      '<p class="muted">' + s.days_per_week + " " + esc(t("days", "days")) + " · " + esc(fmtMinutes(s.minutes_per_session)) +
      // goal_label and equipment_label arrive already translated by fitness.py;
      // s.equipment is the raw id and is only the fallback for a stored plan
      // generated before those labels existed.
      " · " + esc(s.goal_label) + " · " + esc(s.equipment_label || s.equipment) + "</p>";
    if (plan.coaching) html += '<div class="msg bot" style="max-width:none;margin-top:10px">' + md(plan.coaching) + "</div>";
    html += "</div>";

    html += '<div class="card">';
    plan.sessions.forEach(sess => {
      html += '<div class="session"><div class="session-head"><h3>' + esc(sess.day) +
        ' · <span class="muted">' + esc(sess.focus) + "</span></h3>" +
        '<span class="proto-time">' + esc(fmtMinutes(sess.minutes)) + "</span></div>";
      const block = (title, items) => {
        if (!items || !items.length) return "";
        return '<div class="section-title">' + esc(title) + "</div>" + items.map(ex =>
          '<div class="ex"><span class="ex-name">' + esc(ex.name) + "</span>" +
          '<span class="ex-dose">' + esc(ex.dose) + "</span>" +
          '<div class="ex-cue">' + esc(ex.cue) + "</div></div>").join("");
      };
      html += block(t("warm_up", "Warm up"), sess.warmup) +
              block(t("main_work", "Main"), sess.main) +
              block(t("cool_down", "Cool down"), sess.cooldown);
      html += "</div>";
    });
    html += "</div>";

    html += '<div class="card"><h2>' + esc(t("plan_rules_title", "Rules that matter more than the exercises")) + '</h2><ul class="list-plain">' +
      plan.rules.map(r => "<li>" + esc(r) + "</li>").join("") + "</ul>";
    if (plan.notes && plan.notes.length) {
      html += '<div class="section-title">' + esc(t("plan_notes_title", "For you specifically")) + '</div><ul class="list-plain">' +
        plan.notes.map(n => "<li>" + esc(n) + "</li>").join("") + "</ul>";
    }
    // fitness.py now sends this already translated, but the local copy still
    // wins: it is keyed to the language showing *right now*, whereas
    // plan.disclaimer is frozen in whatever language the plan was built in.
    // Both state the same four conditions — neither may be narrowed — so
    // either one is safe to show, and the server text remains the fallback.
    html += '<p class="fineprint">' +
      esc(t("plan_disclaimer", plan.disclaimer || "")) + "</p></div>";

    $("#planOut").innerHTML = html;
  }

  /* ------------------------------------------------------------------ *
   * care
   * ------------------------------------------------------------------ */

  function buildCareFilters() {
    const meta = state.boot.care;
    $("#careNotice").textContent = meta.notice;
    $("#cSearch").textContent = t("care_search", "Find care");
    $("#cSpecialty").innerHTML = '<option value="">Any specialty</option>' +
      meta.specialties.map(s => '<option value="' + esc(s) + '">' + esc(s) + "</option>").join("");
    $("#cCity").innerHTML = '<option value="">Any city</option>' +
      meta.cities.map(c => '<option value="' + esc(c) + '">' + esc(c) + "</option>").join("");
    $("#cMode").innerHTML = '<option value="">Any mode</option>' +
      meta.modes.map(m => '<option value="' + esc(m.id) + '">' + esc(m.label) + "</option>").join("");
  }

  let careLoadSequence = 0;

  function setCareSearchBusy(busy) {
    const button = $("#cSearch");
    if (!button) return;
    button.disabled = busy;
    button.textContent = busy
      ? t("care_searching", "Searching…")
      : t("care_search", "Find care");
  }

  function hideCareMap() {
    const panel = $("#liveMapPanel");
    const frame = $("#liveMapFrame");
    if (panel) panel.hidden = true;
    if (frame) frame.removeAttribute("src");
  }

  function showCareMap(specialty, city) {
    const panel = $("#liveMapPanel");
    const frame = $("#liveMapFrame");
    if (!panel || !frame) return;
    const queryText = (specialty || "doctor") + " near " + (city || "Kolkata");
    const query = encodeURIComponent(queryText);
    const mapTitle = $("#liveMapTitle");
    const google = $("#openGoogleMaps");
    const apple = $("#openAppleMaps");
    if (mapTitle) mapTitle.textContent = t("care_map_title", "Map: ") + queryText;
    frame.src = "https://www.google.com/maps?q=" + query + "&output=embed";
    if (google) google.href = "https://www.google.com/maps/search/?api=1&query=" + query;
    if (apple) apple.href = "http://maps.apple.com/?q=" + query;
    panel.hidden = false;
  }

  /* Which state card is on screen, or "" when real results are. setLanguage()
     reads it to re-render the card in the new language without re-running the
     search — a language change should not spend a request. */
  let careStateShown = "";

  function renderCareState(kind) {
    const list = $("#providerList");
    if (!list) return;
    careStateShown = kind;
    const states = {
      offline: {
        icon: "⌁",
        title: t("offline_care_title", "Care search is unavailable offline"),
        body: t("offline_care", "Connect to search for clinics. Your saved appointment requests and trusted contacts are still available."),
        action: "",
      },
      empty: {
        icon: "⌕",
        title: t("care_empty_title", "No matching care options"),
        body: t("care_empty_body", "Try a different specialty, city, or visit type."),
        action: '<button type="button" class="btn" data-care-reset>' +
          esc(t("care_clear_filters", "Clear filters")) + "</button>",
      },
      error: {
        icon: "!",
        title: t("care_error_title", "Care search is unavailable right now"),
        body: t("care_error_body", "We could not load care options. Please try again in a moment."),
        action: '<button type="button" class="btn" data-care-retry>' +
          esc(t("retry", "Try again")) + "</button>",
      },
    };
    const stateCopy = states[kind] || states.error;
    list.innerHTML =
      '<section class="card care-state care-state--' + esc(kind) + '" role="status">' +
        '<span class="care-state-icon" aria-hidden="true">' + stateCopy.icon + "</span>" +
        '<div><h3>' + esc(stateCopy.title) + "</h3>" +
        '<p>' + esc(stateCopy.body) + "</p>" + stateCopy.action + "</div>" +
      "</section>";
  }

  function careModeLabel(mode) {
    const modes = ((state.boot && state.boot.care && state.boot.care.modes) || []);
    const match = modes.find(item => item.id === mode);
    return (match && match.label) || (mode === "in_person" ? "In person" : mode);
  }

  /* Held for this session only, never written to storage. A coordinate is the
     most identifying thing this app ever handles, and it exists here solely to
     make the next "Find care" tap work without re-prompting. */
  let careCoords = null;

  function careLocateStatus(msg, isError) {
    const el = $("#cLocateStatus");
    if (!el) return;
    el.textContent = msg || "";
    el.classList.toggle("is-error", !!isError);
  }

  /* Only ever called from the "Search near me" tap. The browser's own
     permission prompt is the consent gate; declining is a normal outcome that
     leaves the city search working, not an error state to nag about. */
  function requestCareLocation() {
    if (!navigator.geolocation) {
      careLocateStatus(t("care_location_unsupported",
                         "This device cannot share a location. Pick a city instead."), true);
      return;
    }
    careLocateStatus(t("care_locating", "Finding your location…"));
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        careCoords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        careLocateStatus("");
        loadProviders();
      },
      () => {
        careCoords = null;
        careLocateStatus(t("care_location_denied",
                           "Location permission was declined. Pick a city instead."), true);
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
    );
  }

  function careTypeLabel(type) {
    const keys = {
      hospital: ["care_type_hospital", "Hospital"],
      clinic: ["care_type_clinic", "Clinic"],
      doctors: ["care_type_doctors", "Doctor's surgery"],
      dentist: ["care_type_dentist", "Dentist"],
    };
    const hit = keys[type] || keys.clinic;
    return t(hit[0], hit[1]);
  }

  function careDistanceLabel(metres) {
    if (metres === null || metres === undefined) return "";
    return metres >= 1000
      ? tf("care_distance_km", "{km} km away", { km: (metres / 1000).toFixed(1) })
      : tf("care_distance_m", "{m} m away", { m: Math.round(metres) });
  }

  /* An OSM place is a pin on a map, not a bookable provider — so this card has
     no slots, no fee and no rating. The only actions are the two map links, and
     neither is a tel: URL: nothing here can place a call. */
  function renderOsmCard(place) {
    const where = [place.area, place.city].filter(Boolean).join(", ");
    const distance = careDistanceLabel(place.distance_m);
    return '<article class="card care-provider-card">' +
      '<header class="care-provider-header"><div>' +
        '<p class="care-provider-kind">' + esc(careTypeLabel(place.type)) + "</p>" +
        '<h3 class="prov-name">' + esc(place.name) + "</h3>" +
        (where ? '<p class="care-provider-specialty">' + esc(where) + "</p>" : "") +
      "</div>" +
      '<span class="care-live-badge">' + esc(t("care_live_badge", "Open map data")) + "</span>" +
      "</header>" +
      (distance ? '<p class="care-provider-location"><span aria-hidden="true">⌖</span>' +
                  esc(distance) + "</p>" : "") +
      '<div class="care-provider-actions care-map-links">' +
        '<a class="btn" target="_blank" rel="noopener noreferrer" href="' +
          esc(place.maps_url_google) + '">' + esc(t("care_open_google", "Open in Google Maps")) + "</a>" +
        '<a class="btn" target="_blank" rel="noopener noreferrer" href="' +
          esc(place.maps_url_apple) + '">' + esc(t("care_open_apple", "Open in Apple Maps")) + "</a>" +
      "</div></article>";
  }

  /* The list must always say where it came from. "source" is the server's word
     for it, so a sample fallback can never be mistaken for live map data. */
  let careSourceShown = "";

  function renderCareFineprint(source) {
    careSourceShown = source || "";
    const el = $("#careFineprint");
    if (!el) return;
    if (source === "osm") {
      el.textContent = t("care_osm_fineprint",
        "Places come from OpenStreetMap, an open map anyone can edit. The list may " +
        "be incomplete or out of date, and appearing here is not a recommendation. " +
        "Health does not verify or endorse any of them — please call ahead.");
      el.hidden = false;
    } else if (source === "sample") {
      el.textContent = t("care_sample_fineprint",
        "Live map results were unavailable, so these are sample listings for the demo.");
      el.hidden = false;
    } else {
      el.textContent = "";
      el.hidden = true;
    }
  }

  function renderProviderCard(provider, dataSource) {
    const kind = provider.type === "clinic"
      ? t("care_clinic", "Clinic")
      : t("care_specialist", "Specialist");
    const location = [provider.area, provider.city].filter(Boolean).join(", ") ||
      t("care_location_unavailable", "Location not listed");
    const modes = (provider.modes || []).map(careModeLabel).filter(Boolean);
    const languages = (provider.languages || []).filter(Boolean);
    const slots = (provider.next_slots || []).slice(0, 6).map((slot) =>
      '<button type="button" class="slot" data-provider="' + esc(provider.id) +
      '" data-slot="' + esc(slot) + '">' + esc(fmtSlot(slot)) + "</button>"
    ).join("") || '<span class="care-no-slots">' +
      esc(t("no_slots", "No open slots in the next two weeks.")) + "</span>";

    return '<article class="card care-provider-card">' +
      '<header class="care-provider-header"><div>' +
        '<p class="care-provider-kind">' + esc(kind) + "</p>" +
        '<h3 class="prov-name">' + esc(provider.name) + "</h3>" +
        '<p class="care-provider-specialty">' + esc(provider.specialty) + "</p>" +
      "</div>" +
      (dataSource === "sample"
        ? '<span class="care-sample-badge">' + esc(t("care_sample", "Sample listing")) + "</span>"
        : "") +
      "</header>" +
      '<p class="care-provider-location"><span aria-hidden="true">⌖</span>' + esc(location) + "</p>" +
      '<div class="care-provider-facts">' +
        (provider.fee ? '<span>' + esc(provider.fee) + "</span>" : "") +
        (modes.length ? '<span>' + esc(modes.join(" · ")) + "</span>" : "") +
        (languages.length ? '<span>' + esc(languages.join(", ")) + "</span>" : "") +
      "</div>" +
      (provider.note ? '<p class="care-provider-note">' + esc(provider.note) + "</p>" : "") +
      '<div class="care-provider-actions"><p>' +
        esc(t("care_request_time", "Request a time")) + "</p>" +
        '<div class="slots">' + slots + "</div></div>" +
      "</article>";
  }

  async function loadProviders() {
    const list = $("#providerList");
    if (!list) return;
    const requestId = ++careLoadSequence;
    hideCareMap();
    if (isOffline()) {
      renderCareFineprint("");
      renderCareState("offline");
      return;
    }

    const specialty = ($("#cSpecialty") && $("#cSpecialty").value) || "";
    const city = ($("#cCity") && $("#cCity").value) || "Kolkata";
    const mode = ($("#cMode") && $("#cMode").value) || "";
    const params = { specialty: specialty, city: city, mode: mode, limit: "10" };
    // Coordinates go up only when the user granted them this session. Without
    // them the server does exactly what it always did with a city.
    if (careCoords) {
      params.lat = String(careCoords.lat);
      params.lng = String(careCoords.lng);
    }
    const query = new URLSearchParams(params);
    list.setAttribute("aria-busy", "true");
    setCareSearchBusy(true);

    try {
      const data = await api("/api/care/providers?" + query.toString());
      if (requestId !== careLoadSequence) return;
      if (!data.providers || !data.providers.length) {
        renderCareFineprint("");
        renderCareState("empty");
        return;
      }
      careStateShown = "";          // real results replaced the state card
      const source = data.source || state.boot.care.data_source || "sample";
      list.innerHTML = source === "osm"
        ? data.providers.map(renderOsmCard).join("")
        : data.providers.map(p => renderProviderCard(p, state.boot.care.data_source || "sample")).join("");
      renderCareFineprint(source);
      showCareMap(specialty, city);
    } catch (error) {
      if (requestId !== careLoadSequence) return;
      renderCareFineprint("");
      renderCareState(isOffline() || looksLikeNetworkError(error) ? "offline" : "error");
    } finally {
      if (requestId === careLoadSequence) {
        list.setAttribute("aria-busy", "false");
        setCareSearchBusy(false);
      }
    }
  }
  async function bookSlot(providerId, slot) {
    if (!state.profile) { toast(t("profile_setup_first", "Set up your profile in the Log tab first.")); showTab("log"); return; }
    const reason = prompt("Reason for the visit (optional):") || "";
    try {
      const data = await post("/api/care/book", {
        profile_id: activeProfileId(),
        provider_id: providerId,
        slot: slot,
        reason: reason,
      });
      toast(t("booked", "Requested") + " · " + fmtSlot(slot));
      alert(data.appointment.confirmation_note);
      loadProviders();
      refreshAppointments();
    } catch (e) {
      toast(e.message);
      loadProviders();
    }
  }

  async function refreshAppointments() {
    if (!state.profile) {
      noProfileNote("#apptList",
        t("appt_no_profile", "Sign in and add a profile to book and track visits."));
      return;
    }
    const pid = activeProfileId();
    let data;
    try {
      data = await api("/api/care/appointments?profile_id=" + encodeURIComponent(pid));
    } catch (e) {
      if (pid !== activeProfileId()) return;
      noProfileNote("#apptList", listLoadError(e, "appt_no_profile",
        "Sign in and add a profile to book and track visits."));
      return;
    }
    if (pid !== activeProfileId()) return;   // profile changed mid-request
    if (!data.appointments.length) {
      $("#apptList").innerHTML = '<p class="muted">' + esc(t("no_results", "Nothing here yet.")) + "</p>";
      return;
    }
    $("#apptList").innerHTML = data.appointments.map(a =>
      '<div class="appt ' + (a.status === "cancelled" ? "cancelled" : "") + '"><div>' +
      "<strong>" + esc(a.provider_name) + "</strong><br>" +
      '<span class="muted">' + esc(fmtSlot(a.slot)) + " · " + esc(a.specialty) +
      " · " + esc(a.status) + "</span></div>" +
      (a.status === "cancelled" ? "" :
        '<button class="btn ghost" data-cancel="' + esc(a.id) + '">' +
        esc(t("cancel", "Cancel")) + "</button>") + "</div>").join("");
  }

  /* ------------------------------------------------------------------ *
   * profile + log
   * ------------------------------------------------------------------ */

  function fillProfileForm() {
    if (!state.profile) return;
    $("#pName").value = state.profile.name || "";
    $("#pRole").value = state.profile.role || "student";
    $("#pRelation").value = state.profile.relation || "self";
    $("#pAge").value = state.profile.age_band || "adult";
    $("#pCity").value = state.profile.city || "";
    $("#profileHeading").textContent = "Hello, " + (state.profile.name || "there");
    renderPinZone();
  }

  /* ---- family profiles -------------------------------------------------
     activeProfileId() is the single source of truth for "whose record is
     this". Every request that carries a profile_id reads from here — a stale
     state.profile is exactly how one family member's symptom log ends up
     filed under another's name. */

  function activeProfileId() {
    return state.profile ? state.profile.id : "";
  }

  const RELATION_ICON = { self: "🙋", parent: "👤", child: "🧒", elder: "🧓" };

  function renderProfileSwitcher() {
    const sel = $("#profileSwitch");
    if (!sel) return;
    sel.innerHTML = state.profiles.map(p =>
      '<option value="' + esc(p.id) + '">' +
      (RELATION_ICON[p.relation] || "👤") + " " + esc(p.name) +
      "</option>").join("") +
      '<option value="__new">＋ Add family member</option>';
    sel.value = state.pendingNew ? "__new" : (activeProfileId() || "__new");
  }

  async function loadProfiles() {
    if (!state.session) {
      state.profiles = [];
      state.relations = [];
      renderProfileSwitcher();
      return;
    }
    try {
      const data = await api("/api/profiles");
      state.profiles = data.profiles || [];
      state.archived = data.archived || [];
      state.relations = data.relations || [];
    } catch (e) {
      // Endpoint unavailable — fall back to the one profile we already hold so
      // the switcher degrades to single-user rather than emptying itself.
      state.profiles = state.profile ? [state.profile] : [];
    }
    // Re-point at the freshly loaded row. state.profile is restored from
    // localStorage at boot, so it predates pin_set/locked entirely — anything
    // reading a lock off the cached copy would get an answer from before the
    // PIN existed. Same object as the switcher's, so a later unlock shows up
    // in both.
    const fresh = state.profiles.find(p => p.id === activeProfileId());
    if (fresh) state.profile = fresh;

    renderArchiveZone();

    // The cached profile may have been archived or deleted since it was stored.
    if (state.profile && !state.profiles.some(p => p.id === activeProfileId())) {
      state.profile = state.profiles[0] || null;
      if (state.profile) localStorage.setItem(LS.profile, JSON.stringify(state.profile));
      else localStorage.removeItem(LS.profile);
      // Handed to a different member, so the figure has to follow them too.
      setSex(storedSex(activeProfileId()));
    }
    renderProfileSwitcher();
  }

  /* A locked member stays locked across a new sign-in, so the app can boot with
     one already selected. Ask once, here, rather than letting every
     profile-scoped request answer 423 into an error card. Backing out falls
     through to the first member that is not locked — an app that boots into a
     dialog you cannot dismiss is worse than one that opens on someone else. */
  async function ensureActiveUnlocked() {
    const active = state.profiles.find(p => p.id === activeProfileId());
    if (!active || !active.locked) return;
    if (await unlockProfile(active)) return;
    state.profile = state.profiles.find(p => !p.locked) || null;
    if (state.profile) localStorage.setItem(LS.profile, JSON.stringify(state.profile));
    else localStorage.removeItem(LS.profile);
    renderProfileSwitcher();
  }

  /* ---- one place that owns "the active profile just changed" -------------
     Switch, delete-and-fall-back, and "add family member → Save" all end up
     here. They used to each clear their own subset of the screen, which is how
     a switch cleared the chat but left the previous member's weekly plan and
     body-map card sitting under the new name.

     Two rules:
       1. Everything profile-scoped is wiped SYNCHRONOUSLY, before any refetch.
          Clearing by overwriting with fresh data means a slow — or failed, or
          offline — reload leaves the previous person's records on screen under
          the new person's name.
       2. The active profile's language is applied here, so it follows the
          member no matter which of the three paths got us here. */
  async function applyActiveProfile() {
    const p = state.profile;

    // chat
    state.history = [];
    state.chatBusy = false;
    const thread = $("#thread");
    if (thread) thread.innerHTML = "";
    setComposerBusy(false);
    clearImage();          // an attached photo belongs to whoever attached it
    stopSpeaking();

    // body map, plan, log, appointments
    clearRegionSelection();        // highlight, chip, card and empty state together
    setSide("front");              // open the way the panel opens at boot
    // After clearRegionSelection(), so setSex's "re-light the selected part"
    // branch finds nothing to re-light and the switch stays clean.
    setSex(storedSex(activeProfileId()));
    state.plan = null;
    const clear = (sel) => { const el = $(sel); if (el) el.innerHTML = ""; };
    clear("#planOut");
    clear("#logList");
    clear("#apptList");

    if (p && p.language && p.language !== state.lang) {
      const sel = $("#langSelect");
      if (sel) sel.value = p.language;
      await setLanguage(p.language);
    }

    if (p) fillProfileForm();
    renderProfileSwitcher();
    renderContacts();      // contacts are per-profile, stored per-profile
    refreshLog();
    refreshAppointments();
  }

  /* True when the profile form holds values that differ from what is saved.
     Switching members with edits in the box used to drop them silently — the
     most common data-loss complaint for a shared device. Editing is cheap and
     getting it back is not, so a change of profile while dirty asks first. */
  function profileFormIsDirty() {
    const v = (sel) => { const el = $(sel); return el ? el.value : ""; };
    if (state.pendingNew) {
      return !!(v("#pName") || v("#pCity") ||
                v("#pRole") !== "student" || v("#pAge") !== "adult" ||
                v("#pRelation") !== "self");
    }
    const p = state.profile;
    if (!p) return false;
    return v("#pName") !== (p.name || "") ||
           v("#pCity") !== (p.city || "") ||
           v("#pRole") !== (p.role || "student") ||
           v("#pAge") !== (p.age_band || "adult") ||
           v("#pRelation") !== (p.relation || "self");
  }

  /* ---- profile PIN --------------------------------------------------------
     An optional lock on a family member's record, for the case this app is
     actually used in: one phone, several people, and a teenager's symptom log
     that is nobody else's business.

     The PIN is verified by the server against a PBKDF2 hash — it is never held
     in this file, never in localStorage, and never compared in script, because
     a check that lives in the browser is a suggestion. `locked` arrives from
     /api/profiles already resolved against the session, so the client only has
     to decide when to ask, never whether the answer was right.

     Three things are deliberately outside the lock: SOS national numbers,
     trusted contacts, and chat. An emergency is the worst possible moment to
     be asked for a PIN. */

  let pinMode = "";          // unlock | set | change | remove
  let pinProfile = null;
  let pinResolve = null;

  /* The PIN endpoints answer in English: server.py has no locale to read and
     nothing sends it one. That is fine for a log line and wrong for a dialog —
     "That PIN is not correct." is the single sentence a user is most likely to
     meet here, and it was landing in English in the middle of otherwise
     translated Hindi and Bengali copy.

     So the handful of replies this dialog can actually produce are mapped back
     to interface keys. Matching on the English text is the blunt part, but the
     alternative is a locale round-trip for four strings. Anything unmapped
     falls through unchanged, which is exactly what happened to every message
     before, so a reworded server reply degrades to today's behaviour rather
     than to a blank. */
  const SERVER_MESSAGE_KEYS = {
    "That PIN is not correct.":
      ["pin_wrong", "That PIN is not correct."],
    "PIN must be 4 to 6 digits.":
      ["pin_format", "PIN must be 4 to 6 digits."],
    "Your own profile cannot be locked.":
      ["pin_self_blocked", "Your own profile cannot be locked."],
    "Too many requests. Try again shortly.":
      ["pin_too_many", "Too many tries. Wait a moment, then try again."],
  };

  function serverMessage(raw) {
    const hit = SERVER_MESSAGE_KEYS[(raw || "").trim()];
    return hit ? t(hit[0], hit[1]) : raw;
  }

  function pinError(msg) {
    const el = $("#pinError");
    if (!el) return;
    if (!msg) { el.textContent = ""; el.classList.add("hidden"); return; }
    el.textContent = msg;
    el.classList.remove("hidden");
  }

  function closePin(result) {
    const el = $("#pinModal");
    if (el) el.classList.add("hidden");
    $("#pinCurrent").value = "";
    $("#pinNew").value = "";
    pinError("");
    const done = pinResolve;
    pinResolve = null;
    pinMode = "";
    pinProfile = null;
    if (done) done(result);
  }

  /* Resolves true when the profile ends up open (or the change was saved),
     false when the user backed out. Callers await it and act accordingly. */
  function openPin(mode, profile) {
    return new Promise((resolve) => {
      if (pinResolve) { const stale = pinResolve; pinResolve = null; stale(false); }
      pinMode = mode;
      pinProfile = profile;
      pinResolve = resolve;

      const needCurrent = mode !== "set";
      const needNew = mode === "set" || mode === "change";
      const who = (profile && profile.name) || t("this_profile", "this profile");

      $("#pinTitle").textContent =
        mode === "unlock" ? t("pin_unlock_title", "Enter PIN")
        : mode === "set" ? t("pin_set_title", "Set a PIN")
        : mode === "change" ? t("pin_change_title", "Change PIN")
        : t("pin_remove_title", "Remove PIN");
      $("#pinWho").textContent =
        mode === "unlock" ? tf("pin_unlock_who", "{name}'s record is locked.", { name: who })
                          : who;
      $("#pinCurrentRow").classList.toggle("hidden", !needCurrent);
      $("#pinNewRow").classList.toggle("hidden", !needNew);
      $("#pinOk").textContent =
        mode === "unlock" ? t("pin_unlock_btn", "Unlock")
        : mode === "remove" ? t("pin_remove_btn", "Remove PIN")
        : t("save", "Save");
      pinError("");
      $("#pinCurrent").value = "";
      $("#pinNew").value = "";
      $("#pinModal").classList.remove("hidden");
      const first = needCurrent ? $("#pinCurrent") : $("#pinNew");
      if (first) first.focus();
    });
  }

  async function submitPin() {
    const mode = pinMode;
    const p = pinProfile;
    if (!p) { closePin(false); return; }
    const current = $("#pinCurrent").value.trim();
    const next = $("#pinNew").value.trim();
    const needNew = mode === "set" || mode === "change";

    if (mode !== "set" && !current) {
      pinError(t("pin_need", "Enter the PIN."));
      $("#pinCurrent").focus();
      return;
    }
    if (needNew && !/^\d{4,6}$/.test(next)) {
      pinError(t("pin_format", "PIN must be 4 to 6 digits."));
      $("#pinNew").focus();
      return;
    }

    const btn = $("#pinOk");
    if (btn) btn.disabled = true;
    try {
      if (mode === "unlock") {
        await post("/api/profile/unlock", { profile_id: p.id, pin: current });
        p.locked = false;
        closePin(true);
        return;
      }
      await post("/api/profile/pin", {
        profile_id: p.id,
        pin: needNew ? next : "",
        current_pin: current,
      });
      await loadProfiles();     // re-read pin_set / locked rather than guess
      renderPinZone();
      closePin(true);
      toast(needNew ? t("pin_saved", "PIN saved") : t("pin_removed", "PIN removed"));
    } catch (e) {
      // A wrong PIN is the expected case, not a failure: say so plainly, leave
      // the dialog open, and keep the profile exactly as locked as it was.
      const raw = (e && e.message) || "";
      pinError(/fetch|network|reach|timed out/i.test(raw)
        ? friendlyError(e) : serverMessage(raw));
      const field = mode === "set" ? $("#pinNew") : $("#pinCurrent");
      if (field) { field.value = ""; field.focus(); }
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  /* The PIN controls in profile settings. Hidden for 'self' — you cannot lock
     yourself out of your own log — and while adding a member who has no row to
     attach a PIN to yet. */
  function renderPinZone() {
    const zone = $("#pinZone");
    if (!zone) return;
    const p = state.profile;
    const rel = ($("#pRelation") && $("#pRelation").value) || "self";
    if (!p || state.pendingNew || rel === "self") {
      zone.classList.add("hidden");
      return;
    }
    zone.classList.remove("hidden");
    const on = !!p.pin_set;
    $("#pinState").textContent = on
      ? tf("pin_on", "{name}'s log, plans and appointments ask for a PIN each session.",
           { name: p.name || "" })
      : t("pin_off", "No PIN. This member's record opens without one.");
    $("#pinSetBtn").classList.toggle("hidden", on);
    $("#pinChangeBtn").classList.toggle("hidden", !on);
    $("#pinRemoveBtn").classList.toggle("hidden", !on);
  }

  /* Called wherever a locked profile is about to become the active one. */
  async function unlockProfile(profile) {
    return profile && profile.locked ? openPin("unlock", profile) : true;
  }

  async function switchProfile(id) {
    const next = state.profiles.find(p => p.id === id);
    if (!next || next.id === activeProfileId()) { renderProfileSwitcher(); return; }

    if (profileFormIsDirty() &&
        !confirm(t("unsaved_switch",
            "You have unsaved edits in the profile form. Switch anyway?"))) {
      renderProfileSwitcher();   // put the select back where it was
      return;
    }

    // Before anything on screen changes: a cancelled unlock must leave the
    // previous member's tab exactly as it was, not half-switched. The switcher
    // is put back first because the browser has already moved the <select> to
    // the locked member — leaving it there would show their name at the top of
    // a screen still full of somebody else's record.
    if (next.locked) {
      renderProfileSwitcher();
      if (!(await unlockProfile(next))) return;
    }

    state.profile = next;
    state.pendingNew = false;
    localStorage.setItem(LS.profile, JSON.stringify(next));

    await applyActiveProfile();
    toast(tf("profile_switched", "Switched to {name}", { name: next.name }));
  }

  function beginNewProfile() {
    // Starting a new member wipes the form. If someone was mid-edit of the
    // current profile, ask before throwing their changes away.
    if (profileFormIsDirty() &&
        !confirm(t("unsaved_new",
            "You have unsaved edits in the profile form. Start a new member anyway?"))) {
      renderProfileSwitcher();
      return;
    }
    // Every field gets reset, not just the ones that are obviously "new".
    // pRole and pAge used to survive from the previous member, so a child
    // added after a senior came out labelled "Working, 60+" until someone
    // noticed and changed it — wrong age-band data quietly attached to the
    // wrong person's record.
    state.pendingNew = true;
    $("#pName").value = "";
    $("#pCity").value = "";
    $("#pRole").value = "student";
    $("#pAge").value = "adult";
    $("#pRelation").value = "self";
    $("#profileHeading").textContent = "New family member";
    renderPinZone();               // nothing to lock until the member is saved
    renderProfileSwitcher();
    showTab("log");
    $("#pName").focus();
    toast(t("profile_fill_first", "Fill in the details, then Save."));
  }

  /* Abort an in-progress "add family member" (or an unsaved edit). This
     deliberately performs no POST — the entire point is that backing out
     leaves no profile row behind. */
  function cancelProfileEdit() {
    state.pendingNew = false;

    // Nothing was active before (e.g. cancelled straight out of onboarding) —
    // fall back to whoever already exists rather than leaving a dead switcher.
    if (!state.profile && state.profiles.length) {
      state.profile = state.profiles[0];
      localStorage.setItem(LS.profile, JSON.stringify(state.profile));
    }

    if (state.profile) {
      fillProfileForm();
    } else {
      // Genuinely no profiles yet: clear the form instead of inventing one.
      $("#pName").value = "";
      $("#pCity").value = "";
      $("#pRelation").value = "self";
      $("#profileHeading").textContent = "Your profile";
    }

    renderProfileSwitcher();   // pendingNew is false, so this re-selects the active profile
    toast(t("profile_cancelled", "Cancelled"));
  }

  /* ---- delete a family member -------------------------------------------
     Guarded three ways: the last remaining profile cannot be deleted at all,
     the actual delete sits behind an explicit confirm, and a failed request
     leaves the profile completely untouched. */

  /* One dialog, two jobs. "archive" is what Remove Profile does to the active
     member; "purge" is the irreversible one, reachable only from a row in the
     archive. They are deliberately not two dialogs — the difference that
     matters is the copy and the red callout, and keeping one dialog means the
     focus handling and the error line cannot drift apart between them. */
  let deleteMode = "archive";
  let purgeTarget = null;

  function showDeleteDialog(mode, name) {
    deleteMode = mode;
    const purge = mode === "purge";
    $("#deleteTitle").textContent = purge
      ? t("purge_confirm_title", "Delete permanently?")
      : t("archive_confirm_title", "Remove this profile?");
    $("#deleteWho").textContent = name || t("this_profile", "this profile");
    const callout = $("#deleteCallout");
    callout.textContent = purge
      ? t("purge_confirm_body",
          "This erases their health log, plans and appointment requests for good. "
          + "It cannot be undone.")
      : t("archive_confirm_body",
          "They leave the profile switcher. Their logs, plans, appointments and PIN "
          + "are kept, and you can restore them from profile settings.");
    // The red treatment is the visual half of "stronger confirm"; archiving is
    // reversible and must not borrow it.
    callout.classList.toggle("callout-danger", purge);
    $("#deleteConfirm").textContent = purge
      ? t("purge_confirm_yes", "Yes, delete permanently")
      : t("archive_confirm_yes", "Yes, remove");
    const err = $("#deleteError");
    err.textContent = "";
    err.classList.add("hidden");
    $("#deleteConfirm").disabled = false;
    $("#deleteModal").classList.remove("hidden");
    $("#deleteCancel").focus();   // default focus on the safe option
  }

  function openDeleteConfirm() {
    if (!state.profile) {
      toast(t("profile_none_selected", "No profile selected."));
      return;
    }
    if (state.profiles.length <= 1) {
      // Deleting the last profile would leave every request sending an empty
      // profile_id, which reads as "logged out of your own device".
      toast(t("archive_last_error",
              "You cannot remove the only profile. Add another one first."));
      return;
    }
    purgeTarget = null;
    showDeleteDialog("archive", state.profile.name || "");
  }

  /* Only ever called with a row from state.archived, so an active profile has
     no route to this dialog. The server enforces the same rule independently. */
  function openPurgeConfirm(id) {
    const victim = (state.archived || []).find(p => p.id === id);
    if (!victim) return;
    purgeTarget = victim;
    showDeleteDialog("purge", victim.name || "");
  }

  function closeDeleteConfirm() {
    $("#deleteModal").classList.add("hidden");
    purgeTarget = null;
    deleteMode = "archive";
    // Focus does not get left on a hidden dialog — a keyboard or screen-reader
    // user lands back on the control they opened it from.
    const back = $("#pDelete");
    if (back) back.focus();
  }

  /* Everything this browser holds about a profile, keyed by its id. Only the
     purge path calls it: archiving keeps these so Restore hands the member back
     with their trusted contacts and body-model choice intact. There is no
     client-side unlock key to clear — a PIN unlock lives in server memory,
     keyed by session, and the purge endpoint drops it there. */
  function forgetProfileLocalData(id) {
    try {
      localStorage.removeItem(contactsKey(id));
      localStorage.removeItem(sexKey(id));
    } catch (e) { /* storage disabled — nothing was stored to begin with */ }
  }

  async function confirmPurgeProfile() {
    const victim = purgeTarget;
    if (!victim) { closeDeleteConfirm(); return; }
    const btn = $("#deleteConfirm");
    const err = $("#deleteError");
    btn.disabled = true;
    err.classList.add("hidden");
    try {
      await post("/api/profile/purge", { profile_id: victim.id });
    } catch (e) {
      console.warn("purge profile failed:", e);
      err.textContent = friendlyError(e);
      err.classList.remove("hidden");
      btn.disabled = false;
      return;                       // nothing deleted, dialog stays open
    }
    forgetProfileLocalData(victim.id);
    await loadProfiles();           // the archive row goes here
    closeDeleteConfirm();
    toast(tf("profile_purged", "Deleted {name} permanently",
             { name: victim.name || t("your_name", "Name") }));
  }

  async function confirmDeleteProfile() {
    if (deleteMode === "purge") { await confirmPurgeProfile(); return; }
    const victim = state.profile;
    if (!victim) { closeDeleteConfirm(); return; }

    const btn = $("#deleteConfirm");
    const err = $("#deleteError");
    btn.disabled = true;
    err.classList.add("hidden");

    try {
      await post("/api/profile/delete", { profile_id: victim.id });
    } catch (e) {
      console.warn("delete profile failed:", e);
      err.textContent = friendlyError(e);
      err.classList.remove("hidden");
      btn.disabled = false;
      return;                       // nothing deleted, modal stays open
    }

    // Trusted contacts and the body-model choice are deliberately KEPT. They
    // live only in this browser, and the server now archives rather than
    // deletes — so wiping them here would make Restore hand back a member
    // whose emergency contacts had silently vanished. They stay keyed to the
    // same profile id, which is the id the archived row still has.

    // Hand over to a survivor before reloading, so no render happens against a
    // profile id that is no longer active.
    const survivor = state.profiles.find(p => p.id !== victim.id) || null;
    state.profile = survivor;
    if (survivor) localStorage.setItem(LS.profile, JSON.stringify(survivor));
    else localStorage.removeItem(LS.profile);
    state.pendingNew = false;

    // loadProfiles() first so the switcher no longer offers the deleted member,
    // then the same handover every other profile change goes through: the
    // deleted person's chat, plan, log and contacts leave the screen, and the
    // survivor's language is applied.
    await loadProfiles();
    await applyActiveProfile();
    closeDeleteConfirm();
    toast(tf("profile_archived", "Archived {name} — restore from profile settings",
              { name: victim.name || t("your_name", "Name") }));
  }

  /* ---- archived members --------------------------------------------------
     The other half of soft delete. Without somewhere to see them, an archive
     is just a delete that lies about being reversible. */

  async function restoreProfile(id) {
    const who = (state.archived || []).find(p => p.id === id);
    try {
      await post("/api/profile/restore", { profile_id: id });
    } catch (e) {
      toast(friendlyError(e));
      return;
    }
    await loadProfiles();
    renderProfileSwitcher();
    toast(tf("profile_restored", "Restored {name}",
              { name: (who && who.name) || t("your_name", "Name") }));
  }

  function renderArchiveZone() {
    const zone = $("#archiveZone");
    if (!zone) return;
    const list = state.archived || [];
    // Hidden entirely when there is nothing archived: an empty "Archived
    // members" heading on every family's settings reads as a feature they are
    // failing to use.
    zone.classList.toggle("hidden", list.length === 0);
    const out = $("#archiveList");
    if (!out) return;
    out.innerHTML = list.map(p =>
      '<div class="archive-row">' +
        '<span class="archive-name">' + (RELATION_ICON[p.relation] || "👤") +
          " " + esc(p.name) + "</span>" +
        (p.pin_set ? '<span class="archive-pin" title="Still PIN protected">🔒</span>' : "") +
        '<button type="button" class="btn" data-restore="' + esc(p.id) + '">' +
          esc(t("restore", "Restore")) + "</button>" +
        // Permanent delete lives here and only here: the archive is the one
        // place a member is already out of the way, so an irreversible control
        // beside them cannot be hit while reaching for something else.
        '<button type="button" class="btn-cancel archive-purge" data-purge="' +
          esc(p.id) + '">' + esc(t("purge_btn", "Delete permanently")) + "</button>" +
      "</div>").join("");
  }

  async function saveProfile(extra) {
    // A blank id tells the server to mint a new profile instead of updating.
    const creating = state.pendingNew || !state.profile;
    const name = $("#pName").value.trim();

    // A new member needs an actual name. The old fallback quietly minted
    // "Guest" profiles, so a family that added two members in a hurry ended
    // up with two indistinguishable "Guest" rows in the switcher — and their
    // symptom logs were filed under whichever one was active, because the
    // switcher had no way to tell them apart.
    if (creating && !name) {
      toast(t("profile_need_name", "Enter a name for the new family member."));
      $("#pName").focus();
      return;
    }

    const relEl = $("#pRelation");
    const body = Object.assign({
      id: creating ? "" : activeProfileId(),
      name: name || (!creating && state.profile && state.profile.name) || "Guest",
      role: $("#pRole").value,
      relation: relEl ? relEl.value : "self",
      age_band: $("#pAge").value,
      language: state.lang,
      city: $("#pCity").value,
    }, extra || {});

    let data;
    try {
      data = await post("/api/profile", body);
    } catch (e) {
      // A failed save must not look like a successful one — no toast, no
      // state change, form stays exactly as the user left it.
      console.warn("save profile failed:", e);
      toast(friendlyError(e));
      return;
    }
    state.profile = data.profile;
    state.pendingNew = false;
    localStorage.setItem(LS.profile, JSON.stringify(state.profile));
    await loadProfiles();          // the new member appears in the switcher here

    if (creating) {
      // Saving a new member makes them the active one, so this is a profile
      // change like any other: the previous member's chat, plan and log must
      // not stay on screen — or in state.history, where they would be sent as
      // context with the new member's first question.
      await applyActiveProfile();
    } else {
      fillProfileForm();
      renderContacts();
    }
    toast(creating ? tf("added_member", "Added {name} to this family", { name: name }) : t("saved", "Saved"));
  }

  async function addLogEntry(kind, summary, region) {
    if (!state.profile) { toast(t("profile_setup_first", "Set up your profile in the Log tab first.")); showTab("log"); return; }
    await post("/api/log", {
      profile_id: activeProfileId(),
      kind: kind,
      summary: summary,
      region: region || "",
    });
    toast(t("saved", "Saved"));
    refreshLog();
  }

  const KIND_ICON = { symptom: "🩺", mood: "🌊", routine: "🏃", note: "📝" };

  /* Both lists are profile-scoped, so a guest has nothing to show. Returning
     silently left two blank cards under their headings, which reads as a
     failed load rather than "there is nothing here yet". */
  function noProfileNote(sel, text) {
    const el = $(sel);
    if (el) el.innerHTML = '<p class="muted">' + esc(text) + "</p>";
  }

  /* A failed list load is either "you need an account for this" or "the network
     did not answer". onUnauthorized() has already cleared the session by the
     time a 401 lands here, so the absence of one distinguishes the two. */
  function listLoadError(e, key, fallback) {
    if (!state.session) return t(key, fallback);
    console.warn("list load failed:", e);
    return t("list_unavailable", "Could not load this just now. Try again in a moment.");
  }

  async function refreshLog() {
    if (!state.profile) {
      noProfileNote("#logList",
        t("log_no_profile", "Sign in and add a profile to keep a health log."));
      return;
    }
    // Stamped with the profile it was issued for: a reply that lands after the
    // family switched members would otherwise paint one person's symptom log
    // under another person's name.
    const pid = activeProfileId();
    let data;
    try {
      data = await api("/api/log?profile_id=" + encodeURIComponent(pid));
    } catch (e) {
      // A profile cached from a previous session outlives the session itself,
      // so this 401s with state.profile still set — leaving a blank card and an
      // unhandled rejection in the console instead of a sentence.
      if (pid !== activeProfileId()) return;
      noProfileNote("#logList", listLoadError(e, "log_no_profile",
        "Sign in and add a profile to keep a health log."));
      return;
    }
    if (pid !== activeProfileId()) return;
    if (!data.entries.length) {
      $("#logList").innerHTML = '<p class="muted">' + esc(t("no_results", "Nothing here yet.")) + "</p>";
      return;
    }
    $("#logList").innerHTML = data.entries.map(e =>
      '<div class="entry"><span class="entry-kind">' + (KIND_ICON[e.kind] || "📝") + "</span>" +
      "<div style='flex:1'><div>" + esc(e.summary || e.detail || e.kind) + "</div>" +
      '<span class="entry-when">' + esc(fmtWhen(e.created_at)) +
      (e.region ? " · " + esc(e.region) : "") +
      (e.severity ? " · " + esc(e.severity) : "") + "</span></div>" +
      '<button class="entry-del" data-del="' + esc(e.id) + '" title="Delete">✕</button></div>').join("");
  }

  /* ------------------------------------------------------------------ *
   * emergency
   * ------------------------------------------------------------------ */

  /* ---- trusted contacts -------------------------------------------------
     Opt-in, local to this browser, scoped per profile, capped at three.

     Deliberately NOT on the server: these are a family's phone numbers, and
     the app has no authentication — anything stored server-side would be
     readable by whoever opens the app next.

     There is no auto-dial anywhere in this file, and there must not be. Every
     number is a plain <a href="tel:"> the user has to tap. An app that places
     a call on the user's behalf during a health scare is a liability, not a
     feature. */

  const MAX_CONTACTS = 3;
  const CONTACTS_PREFIX = "health.contacts.";

  function contactsKey(profileId) {
    return CONTACTS_PREFIX + (profileId || "anon");
  }

  function loadContacts(profileId) {
    try {
      const raw = localStorage.getItem(contactsKey(profileId));
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list.slice(0, MAX_CONTACTS) : [];
    } catch (e) {
      return [];
    }
  }

  function saveContacts(profileId, list) {
    try {
      localStorage.setItem(contactsKey(profileId),
                           JSON.stringify(list.slice(0, MAX_CONTACTS)));
    } catch (e) {
      console.warn("could not save contacts:", e);
    }
  }

  // Permissive on purpose: real numbers carry +, spaces, dashes and brackets.
  // We only reject things with no dialable digits at all.
  function normalisePhone(raw) {
    const cleaned = String(raw || "").trim();
    if (!/^[+0-9 ()\-]+$/.test(cleaned)) return null;
    const digits = cleaned.replace(/[^0-9]/g, "");
    if (digits.length < 3 || digits.length > 15) return null;
    return cleaned;
  }

  // tel: needs the punctuation stripped, but a leading + must survive.
  function telHref(phone) {
    const s = String(phone || "").trim();
    const plus = s.charAt(0) === "+" ? "+" : "";
    return "tel:" + plus + s.replace(/[^0-9]/g, "");
  }

  function contactError(msg) {
    const el = $("#contactError");
    if (!el) return;
    if (!msg) { el.textContent = ""; el.classList.add("hidden"); return; }
    el.textContent = msg;
    el.classList.remove("hidden");
  }

  function renderContacts() {
    const wrap = $("#contactList");
    if (!wrap) return;
    const list = loadContacts(activeProfileId());

    wrap.innerHTML = list.length
      ? list.map((c, i) =>
          '<div class="contact-row">' +
          '<span class="contact-name">' + esc(c.name) + "</span>" +
          '<span class="contact-phone">' + esc(c.phone) + "</span>" +
          '<button type="button" class="contact-del" data-contact="' + i +
          '" aria-label="Remove ' + esc(c.name) + '">✕</button></div>').join("")
      : '<p class="muted">' + esc(t("contacts_empty", "No trusted contacts yet")) + "</p>";

    const full = list.length >= MAX_CONTACTS;
    const add = $("#cAdd");
    if (add) add.disabled = full;
    ["#cName", "#cPhone"].forEach(sel => { const el = $(sel); if (el) el.disabled = full; });
    // Keep the SOS modal in step: it may already be open behind this form.
    renderSosContacts();

    const heading = $("#contactsHeading");
    if (heading) {
      heading.textContent = t("sos_trusted_title", "Trusted contacts (max 3)") +
        (full ? " — full" : "");
    }
  }

  /* Shared validation + persistence for both entry points (the Log tab form and
     the inline SOS form). Keeping one implementation means the two can never
     drift into accepting different things — a number that saves from one screen
     and is rejected from the other would be a nasty surprise mid-emergency. */
  function commitContact(rawName, rawPhone) {
    const name = (rawName || "").trim();
    const phone = normalisePhone(rawPhone);
    if (!name) return { ok: false, field: "name", error: "Enter a name for this contact." };
    if (!phone) {
      return { ok: false, field: "phone",
               error: "Enter a valid phone number — digits, and + or spaces if needed." };
    }
    const pid = activeProfileId();
    const list = loadContacts(pid);
    if (list.length >= MAX_CONTACTS) {
      return { ok: false, field: "cap",
               error: "You can save up to " + MAX_CONTACTS + " trusted contacts." };
    }
    list.push({ name: name.slice(0, 40), phone: phone });
    saveContacts(pid, list);
    return { ok: true, name: name };
  }

  function addContact() {
    const nameEl = $("#cName"), phoneEl = $("#cPhone");
    const res = commitContact(nameEl.value, phoneEl.value);
    if (!res.ok) {
      contactError(res.error);
      if (res.field === "name") nameEl.focus();
      else if (res.field === "phone") phoneEl.focus();
      return;
    }
    nameEl.value = ""; phoneEl.value = "";
    contactError("");
    renderContacts();
    toast(t("sos_contact_saved", "Contact saved"));
  }

  function removeContact(index) {
    const pid = activeProfileId();
    const list = loadContacts(pid);
    if (index < 0 || index >= list.length) return;
    const gone = list.splice(index, 1)[0];
    saveContacts(pid, list);
    contactError("");
    // Both views read the same per-profile list, so both are redrawn here
    // rather than at each call site — whichever one the removal came from, the
    // other must not be left showing a contact that no longer exists.
    renderContacts();
    renderSosContacts();
    toast(tf("sos_contact_removed", "Removed {name}",
              { name: (gone && gone.name) ? gone.name : t("sos_contact_name", "Name") }));
  }

  /* Rendered into the SOS modal underneath the national numbers — never
     instead of them. A personal contact does not replace 112. */
  /* The heading is ALWAYS rendered, even with no contacts. Someone who opens
     SOS in a bad moment should discover the feature exists rather than find a
     blank space where their family's numbers could have been — and adding one
     is possible right here, without leaving the modal. */
  function renderSosContacts() {
    const wrap = $("#sosContacts");
    if (!wrap) return;
    const list = loadContacts(activeProfileId());
    const full = list.length >= MAX_CONTACTS;

    let html = '<div class="sos-contacts-head">' +
      esc(t("sos_trusted_title", "Trusted contacts (max 3)")) + "</div>";

    if (list.length) {
      // The ✕ is a SIBLING of the call link, not a child of it. Nesting a
      // button inside the <a> would be invalid markup and, worse, a tap on the
      // remove control would also follow the tel: link — the one thing this
      // modal must never do by accident.
      html += list.map((c, i) =>
        '<div class="sos-contact-row">' +
        '<a class="sos-contact" href="' + esc(telHref(c.phone)) + '">' +
        "<span>" + esc(tf("sos_call_btn", "Call {name}", { name: c.name })) + "</span>" +
        '<small>' + esc(c.phone) + "</small></a>" +
        '<button type="button" class="sos-contact-del" data-sos-del="' + i + '" aria-label="' +
        esc(tf("sos_remove_contact", "Remove {name}", { name: c.name })) + '">✕</button>' +
        "</div>").join("");
    } else {
      html += '<p class="muted sos-contacts-empty">' +
        esc(t("contacts_empty", "No trusted contacts yet")) + "</p>";
    }

    if (!full) {
      html += '<button type="button" class="btn sos-add-btn" id="sosAddBtn"' +
        (state.sosAddOpen ? ' hidden' : '') + ">" +
        esc(t("sos_add_contact", "Add trusted contact")) + "</button>";
      html += '<div class="sos-add-form' + (state.sosAddOpen ? '' : ' hidden') + '" id="sosAddForm">' +
        '<input type="text" id="sosCName" maxlength="40" placeholder="' +
          esc(t("sos_contact_name", "Name")) + '" aria-label="Contact name">' +
        '<input type="tel" id="sosCPhone" maxlength="24" placeholder="' +
          esc(t("sos_contact_phone", "Phone number")) + '" aria-label="Contact phone number">' +
        '<div class="sos-add-actions">' +
          '<button type="button" class="btn primary" id="sosCSave">' +
            esc(t("save", "Save")) + "</button>" +
          '<button type="button" class="btn" id="sosCCancel">' +
            esc(t("del_cancel", "Cancel")) + "</button>" +
        "</div>" +
        '<div class="msg-meta-error hidden" id="sosCError" role="alert"></div>' +
      "</div>";
    }

    wrap.innerHTML = html;
    if (state.sosAddOpen) {
      const n = $("#sosCName");
      if (n) n.focus();
    }
  }

  function sosAddError(msg) {
    const el = $("#sosCError");
    if (!el) return;
    if (!msg) { el.textContent = ""; el.classList.add("hidden"); return; }
    el.textContent = msg;
    el.classList.remove("hidden");
  }

  function saveSosContact() {
    const nameEl = $("#sosCName"), phoneEl = $("#sosCPhone");
    if (!nameEl || !phoneEl) return;
    const res = commitContact(nameEl.value, phoneEl.value);
    if (!res.ok) { sosAddError(res.error); return; }
    state.sosAddOpen = false;
    // Re-renders the SOS list AND the Log tab form, so the new Call link and
    // the row on the profile page appear together.
    renderContacts();
    toast(t("sos_contact_saved", "Contact saved"));
  }

  /* One delegated handler, bound once. renderSosContacts() replaces its own
     innerHTML on every change, so per-render listeners would leak. */
  function onSosContactsClick(ev) {
    // Checked first so the ✕ never falls through to anything else in the row.
    const del = ev.target.closest("[data-sos-del]");
    if (del) {
      ev.preventDefault();
      removeContact(parseInt(del.dataset.sosDel, 10));
      return;
    }
    if (ev.target.closest("#sosAddBtn")) {
      state.sosAddOpen = true;
      sosAddError("");
      renderSosContacts();
      return;
    }
    if (ev.target.closest("#sosCCancel")) {
      state.sosAddOpen = false;
      renderSosContacts();
      return;
    }
    if (ev.target.closest("#sosCSave")) saveSosContact();
  }

  /* The single door into the SOS modal.

     This previously had four doors — the SOS button, a region change, and the
     two emergency-triage auto-opens in send() and rethink() — and only the
     first two refreshed the contents. So a user whose symptom triaged as an
     emergency, the one person who needs this modal most, was shown it with no
     numbers in it at all. Every path now goes through here. */
  function openSos() {
    $("#sosModal").classList.remove("hidden");
    state.sosAddOpen = false;                  // always open on the list, not a form
    renderSosContacts();                       // local, instant
    // Always attempt a fresh load; renderEmergencyLines handles stale cache display
    loadEmergency().catch(e => {
      console.warn("emergency numbers failed to load:", e);
      renderEmergencyFallback();
    });
    // Trap focus in the modal for accessibility
    const closeBtn = $("#sosClose");
    if (closeBtn) closeBtn.focus();
    // Focus trap: keep tabbing inside the modal
    const modal = $("#sosModal");
    if (modal) {
      modal.dataset.previousActive = document.activeElement === document.body ? "" : document.activeElement.id || "";
      const focusable = modal.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      modal._focusTrap = (e) => {
        if (e.key !== "Tab") return;
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      };
      modal.addEventListener("keydown", modal._focusTrap);
    }
  }

  /* If the server is unreachable the modal must not be empty. 112 is the
     universal number the backend itself falls back to for unknown regions. */
  function renderEmergencyFallback() {
    const el = $("#sosList");
    if (!el || el.querySelector(".tel")) return;   // real numbers already shown
    el.innerHTML = '<div class="tel"><span>Emergency' +
      "<small>Works in many countries; otherwise use your local number</small></span>" +
      '<a href="tel:112">112</a></div>';
  }

  function renderEmergencyLines(em, meta) {
    let html = "<p class='muted'>" + esc(em.country) + "</p>" +
      em.lines.map(l =>
        '<div class="tel"><span>' + esc(l.name) +
        (l.note ? "<small>" + esc(l.note) + "</small>" : "") + "</span>" +
        '<a href="tel:' + esc(l.number.replace(/\s/g, "")) + '">' + esc(l.number) + "</a></div>").join("");
    if (meta && meta.ts) {
      const age = Date.now() - meta.ts;
      const days = Math.floor(age / (24 * 60 * 60 * 1000));
      const hours = Math.floor((age % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
      const mins = Math.floor((age % (60 * 60 * 1000)) / (60 * 1000));
      let freshness = "";
      if (days > 0) freshness = days + "d ago";
      else if (hours > 0) freshness = hours + "h ago";
      else freshness = mins + "m ago";
      html += '<p class="muted sos-freshness">Emergency numbers updated ' + freshness + '</p>';
    }
    $("#sosList").innerHTML = html;
  }

  async function loadEmergency() {
    renderSosContacts();   // local + instant; never gated on the network call

    // Offline, or a previous failure: serve the cached list straight away. These
    // are the numbers someone in a shadow zone actually needs.
    const cacheKey = CACHE_EMERGENCY_PREFIX + state.regionCode;
    // readJSON() already unwraps the envelope. Reading `.value` off it again
    // handed renderEmergencyLines undefined, which threw — so every run with a
    // warm cache (i.e. every run after the first, for a week) rejected out of
    // here and left the modal showing nothing but the generic 112 fallback.
    // Offline, that was the whole SOS panel.
    const cached = readJSON(cacheKey, EMERGENCY_CACHE_TTL_MS);
    if (cached) renderEmergencyLines(cached, readJSONMeta(cacheKey));
    if (isOffline()) {
      if (!cached) renderEmergencyFallback();
      return;
    }

    // Nothing cached: put 112 up now rather than leaving the panel blank for
    // however long the request takes. The real list replaces it on arrival.
    if (!cached) renderEmergencyFallback();

    const data = await api("/api/emergency?region=" + encodeURIComponent(state.regionCode));
    const em = data.emergency;
    cacheJSON(cacheKey, em, { ts: Date.now() });
    renderEmergencyLines(em, { ts: Date.now() });
  }

  /* ------------------------------------------------------------------ *
   * wiring
   * ------------------------------------------------------------------ */

  function wire() {
    $("#tabs").addEventListener("click", (ev) => {
      const btn = ev.target.closest(".tab");
      if (btn) showTab(btn.dataset.tab);
    });

    $("#langSelect").addEventListener("change", (ev) => {
      // An explicit pick outranks the device for good — detectLang() must never
      // override it on a later boot.
      try { localStorage.setItem(LS.langChosen, "1"); } catch (e) { /* storage off */ }
      setLanguage(ev.target.value);
    });

    $$('.seg-btn[data-side]').forEach(b => b.addEventListener("click", () => setSide(b.dataset.side)));
    $$('#sexToggle .seg-btn').forEach(b => b.addEventListener("click", () => setSex(b.dataset.sex)));
    $("#spinBtn").addEventListener("click", () => {
      state.spinning = !state.spinning;
      if (state.human) state.human.setAutoRotate(state.spinning);
      $("#spinBtn").classList.toggle("on", state.spinning);
    });

    $$(".figure").forEach(svg => {
      svg.addEventListener("click", (ev) => {
        // An exact hit always wins, so document order and z-stacking still
        // decide overlaps exactly as before — this only rescues a miss.
        const g = ev.target.closest(".rg") || nearestRegion(svg, ev.clientX, ev.clientY);
        if (g) selectRegion(g.dataset.region);
      });
      svg.addEventListener("keydown", (ev) => {
        if (ev.key !== "Enter" && ev.key !== " ") return;
        const g = ev.target.closest(".rg");
        if (g) { ev.preventDefault(); selectRegion(g.dataset.region); }
      });
    });

    $("#systemicChips").addEventListener("click", (ev) => {
      const chip = ev.target.closest(".chip");
      if (chip) selectRegion(chip.dataset.region);
    });

    $("#regionCard").addEventListener("click", onRegionCardClick);

    $("#modeChips").addEventListener("click", (ev) => {
      const chip = ev.target.closest(".chip");
      if (chip) setMode(chip.dataset.mode);
    });

    $("#sendBtn").addEventListener("click", send);
    $("#thread").addEventListener("click", (ev) => {
      const btn = ev.target.closest(".rethink-btn");
      if (btn) rethink(btn);
    });
    $("#chatInput").addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" && !ev.shiftKey) { ev.preventDefault(); send(); }
    });
    $("#chatInput").addEventListener("input", (ev) => {
      ev.target.style.height = "auto";
      ev.target.style.height = Math.min(ev.target.scrollHeight, 140) + "px";
    });
    $("#micBtn").addEventListener("click", toggleMic);

    // Simple mode's body-map mic. It owns no speech stack of its own: it moves
    // the user to Ask, where the transcript lands in the box they can read and
    // correct, then fires the one recogniser #micBtn already drives.
    const bodyMic = $("#bodySimpleMic");
    if (bodyMic) {
      bodyMic.addEventListener("click", () => {
        showTab("chat");
        if (typeof toggleMic === "function") {
          toggleMic();
        } else {
          const chatMic = $("#micBtn");
          if (chatMic) chatMic.click();
        }
      });
    }

    $("#imgInput").addEventListener("change", (ev) => {
      const file = ev.target.files && ev.target.files[0];
      if (!file) return;
      if (file.size > 5 * 1024 * 1024) { toast(t("image_too_large", "Image too large (max 5 MB).")); return; }
      const reader = new FileReader();
      reader.onload = () => {
        state.image = reader.result;
        $("#attachPreview").classList.remove("hidden");
        $("#attachPreview").innerHTML =
          '<img src="' + esc(state.image) + '" alt="preview">' +
          '<button class="btn ghost" id="clearImg">Remove</button>';
        $("#clearImg").addEventListener("click", clearImage);
      };
      reader.readAsDataURL(file);
    });

    $("#moodBtn").addEventListener("click", suggestProtocols);
    $("#moodInput").addEventListener("keydown", (ev) => { if (ev.key === "Enter") suggestProtocols(); });
    $("#protocolGrid").addEventListener("click", (ev) => {
      const card = ev.target.closest("[data-proto]");
      if (card) openProtocol(card.dataset.proto);
    });
    $("#playBtn").addEventListener("click", togglePlayer);
    $("#playerClose").addEventListener("click", () => {
      stopPlayer();
      $("#playerCard").classList.add("hidden");
    });
    $("#playVoice").addEventListener("click", () => {
      // Same flag as "Speak answers" — one voice preference, two entry points.
      const next = setSpeakAnswers(!state.speak);
      toast(next ? t("speak_on", "Voice on") : t("speak_off", "Voice off"));
    });

    $("#fDays").addEventListener("input", e => $("#fDaysOut").value = e.target.value);
    $("#fMinutes").addEventListener("input", e => $("#fMinutesOut").value = e.target.value);
    $("#fLimits").addEventListener("click", (ev) => {
      const chip = ev.target.closest(".chip");
      if (chip) chip.classList.toggle("active");
    });
    $("#planBtn").addEventListener("click", generatePlan);
    $("#quickPlans").addEventListener("click", (ev) => {
      const card = ev.target.closest("[data-plan]");
      if (card) useQuickPlan(card.dataset.plan);
    });

    $("#cSearch").addEventListener("click", loadProviders);
    const nearMe = $("#cNearMe");
    if (nearMe) nearMe.addEventListener("click", requestCareLocation);
    $("#providerList").addEventListener("click", (ev) => {
      const reset = ev.target.closest("[data-care-reset]");
      if (reset) {
        ["#cSpecialty", "#cCity", "#cMode"].forEach((selector) => {
          const control = $(selector);
          if (control) control.value = "";
        });
        loadProviders();
        return;
      }
      if (ev.target.closest("[data-care-retry]")) {
        loadProviders();
        return;
      }
      const slot = ev.target.closest("[data-slot]");
      if (slot) bookSlot(slot.dataset.provider, slot.dataset.slot);
    });
    $("#apptList").addEventListener("click", async (ev) => {
      const btn = ev.target.closest("[data-cancel]");
      if (!btn) return;
      await post("/api/care/cancel", {
        profile_id: activeProfileId(), appointment_id: btn.dataset.cancel,
      });
      refreshAppointments();
      loadProviders();
    });

    $("#profileSwitch").addEventListener("change", (ev) => {
      if (ev.target.value === "__new") {
        // A profile always belongs to a real local session: guest or email.
        // Keep the gate in front of genuinely unsigned visitors rather than
        // letting a Save fail later with a message they cannot act on.
        if (!state.session) {
          toast(t("signin_to_add", "Sign in to add a family member."));
          renderProfileSwitcher();
          showLogin();
          return;
        }
        beginNewProfile();
        return;
      }
      switchProfile(ev.target.value);
    });
    $("#pSave").addEventListener("click", () => saveProfile());
    $("#pCancel").addEventListener("click", cancelProfileEdit);
    $("#pDelete").addEventListener("click", openDeleteConfirm);

    // The PIN controls only make sense for someone other than yourself, so the
    // zone follows the relationship dropdown as it changes, not just on load.
    $("#pRelation").addEventListener("change", renderPinZone);
    // Delegated: the list is re-rendered on every profile load, so per-button
    // listeners would have to be rebound each time.
    $("#archiveList").addEventListener("click", (ev) => {
      const restoreBtn = ev.target.closest("[data-restore]");
      if (restoreBtn) { restoreProfile(restoreBtn.dataset.restore); return; }
      const purgeBtn = ev.target.closest("[data-purge]");
      if (purgeBtn) openPurgeConfirm(purgeBtn.dataset.purge);
    });
    $("#pinSetBtn").addEventListener("click", () => openPin("set", state.profile));
    $("#pinChangeBtn").addEventListener("click", () => openPin("change", state.profile));
    $("#pinRemoveBtn").addEventListener("click", () => openPin("remove", state.profile));
    $("#pinSosBtn").addEventListener("click", openSos);
    $("#pinOk").addEventListener("click", submitPin);
    $("#pinCancel").addEventListener("click", () => closePin(false));
    $("#pinModal").addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") submitPin();
      if (ev.key === "Escape") closePin(false);
    });
    $("#cAdd").addEventListener("click", addContact);
    $("#cPhone").addEventListener("keydown", (ev) => { if (ev.key === "Enter") addContact(); });
    $("#cName").addEventListener("keydown", (ev) => { if (ev.key === "Enter") $("#cPhone").focus(); });
    $("#contactList").addEventListener("click", (ev) => {
      const btn = ev.target.closest("[data-contact]");
      if (btn) removeContact(parseInt(btn.dataset.contact, 10));
    });
    $("#deleteCancel").addEventListener("click", closeDeleteConfirm);
    $("#deleteConfirm").addEventListener("click", confirmDeleteProfile);
    $("#logAdd").addEventListener("click", () => {
      const text = $("#logText").value.trim();
      if (!text) return;
      addLogEntry($("#logKind").value, text, state.region || "");
      $("#logText").value = "";
    });
    $("#logList").addEventListener("click", async (ev) => {
      const btn = ev.target.closest("[data-del]");
      if (!btn) return;
      await post("/api/log/delete", {
        profile_id: activeProfileId(), entry_id: btn.dataset.del,
      });
      refreshLog();
    });

    $("#sosBtn").addEventListener("click", openSos);
    $("#sosContacts").addEventListener("click", onSosContactsClick);
    $("#sosContacts").addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" && ev.target.id === "sosCPhone") saveSosContact();
      else if (ev.key === "Enter" && ev.target.id === "sosCName") {
        const ph = $("#sosCPhone"); if (ph) ph.focus();
      }
    });
    $("#sosClose").addEventListener("click", () => {
      const modal = $("#sosModal");
      modal.classList.add("hidden");
      // Clean up focus trap
      if (modal._focusTrap) {
        modal.removeEventListener("keydown", modal._focusTrap);
        modal._focusTrap = null;
      }
      // Restore focus to the SOS button that opened the modal
      const sosBtn = $("#sosBtn");
      if (sosBtn) sosBtn.focus();
    });
    $("#sosRegion").addEventListener("change", (ev) => {
      state.regionCode = ev.target.value;
      localStorage.setItem(LS.region, state.regionCode);
      loadEmergency();
    });
    $("#sosRegion").value = state.regionCode;

    $("#wStart").addEventListener("click", async () => {
      const code = $("#wLang").value;
      if (code !== state.lang) await setLanguage(code);
      $("#langSelect").value = code;
      $("#pName").value = $("#wName").value.trim() || "Guest";
      $("#pRole").value = $("#wRole").value;
      // Onboarding always creates *you*. Without this the dropdown keeps
      // whatever the previously cached profile left in it, so signing out and
      // starting a guest session filed your own record as "elder" — and a
      // non-self relation is exactly what makes a profile PIN-lockable.
      $("#pRelation").value = "self";
      await saveProfile();
      $("#welcomeModal").classList.add("hidden");
      refreshLog();
    });

    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") {
        const modal = $("#sosModal");
        if (!modal.classList.contains("hidden")) {
          modal.classList.add("hidden");
          // Clean up focus trap
          if (modal._focusTrap) {
            modal.removeEventListener("keydown", modal._focusTrap);
            modal._focusTrap = null;
          }
          const sosBtn = $("#sosBtn");
          if (sosBtn) sosBtn.focus();
        }
        // Only when the dialog is actually open — this used to run on every
        // Escape anywhere in the app, which now also means stealing focus.
        // A disabled confirm button means a delete is in flight: not cancellable.
        const del = $("#deleteModal");
        if (!del.classList.contains("hidden") && !$("#deleteConfirm").disabled) {
          closeDeleteConfirm();
        }
      }
    });
  }

  document.addEventListener("DOMContentLoaded", boot);

  /* Service worker registration. This lived in an inline <script> in
     index.html, where Content-Security-Policy script-src 'self' blocked it —
     so it never ran and the offline cache was never populated. Registering
     from this file works because app.js is same-origin.

     Registered from "/sw.js", not "/static/sw.js". A worker's default scope is
     the directory it is served from, so the old path scoped it to /static/ —
     which never controls "/", the very document offline mode exists to serve.
     It installed and populated a cache that was then never read from. The
     server already answers /sw.js with the same file (_serve_static resolves a
     bare filename straight into static/), so this is a scope fix, not a move,
     and it needs no Service-Worker-Allowed header.

     Failure stays silent on purpose: no service worker means no offline
     cache, which is a degraded app, not a broken one. The ready-made Move
     plans and the SOS numbers are already inline in the page. */
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    });
  }
})();
