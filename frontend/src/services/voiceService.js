/**
 * Browser Web Speech API wrapper + deterministic clinical voice intent parser.
 * Supports English (en-IN), Hindi (hi-IN), and Kannada (kn-IN) playback and recognition.
 */

const SPEECH_LOCALES = {
  en: "en-IN",
  hi: "hi-IN",
  kn: "kn-IN",
};

const MIC_ERRORS = {
  en: {
    denied: "Microphone permission was denied. You can type your request below instead.",
    noSpeech: "No speech was heard. Tap the Speak button and try again.",
    generic: (code) => `Voice capture error (${code}). You can type below instead.`,
  },
  hi: {
    denied: "माइक्रोफ़ोन की अनुमति अस्वीकार कर दी गई। आप नीचे टाइप कर सकते हैं।",
    noSpeech: "कोई आवाज़ नहीं सुनाई दी। बोलें बटन दबाएं और फिर से प्रयास करें।",
    generic: (code) => `वॉयस कैप्चर त्रुटि (${code})। आप नीचे टाइप कर सकते हैं।`,
  },
  kn: {
    denied: "ಮೈಕ್ರೋಫೋನ್ ಅನುಮತಿಯನ್ನು ನಿರಾಕರಿಸಲಾಗಿದೆ. ನೀವು ಕೆಳಗೆ ಟೈಪ್ ಮಾಡಬಹುದು.",
    noSpeech: "ಯಾವುದೇ ಧ್ವನಿ ಕೇಳಿಸಲಿಲ್ಲ. ಮಾತನಾಡಿ ಬಟನ್ ಒತ್ತಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
    generic: (code) => `ಧ್ವನಿ ದೋಷ (${code}). ನೀವು ಕೆಳಗೆ ಟೈಪ್ ಮಾಡಬಹುದು.`,
  },
};

export function getSpeechLocale(lang = "en") {
  return SPEECH_LOCALES[lang] || "en-IN";
}

export function detectIndicLanguage(text) {
  const s = String(text || "");
  if (/[\u0900-\u097F]/.test(s)) return "hi";
  if (/[\u0C80-\u0CFF]/.test(s)) return "kn";
  return null;
}

export function isSpeechRecognitionSupported() {
  return (
    typeof window !== "undefined" &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition)
  );
}

export function isSpeechSynthesisSupported() {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function stripMarkdownForSpeech(text) {
  if (!text) return "";
  return String(text)
    .replace(/#{1,6}\s*/g, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^[-*•]\s+/gm, "")
    .replace(/\n{2,}/g, ". ")
    .replace(/\n/g, ", ")
    .trim();
}

export function stopSpeaking() {
  if (isSpeechSynthesisSupported()) {
    window.speechSynthesis.cancel();
  }
}

export function speakText(
  text,
  { lang = "en", rate = 0.9, muted = false, onStart, onEnd } = {}
) {
  if (muted || !isSpeechSynthesisSupported() || !text) {
    onEnd?.();
    return;
  }

  const clean = stripMarkdownForSpeech(text);
  if (!clean) {
    onEnd?.();
    return;
  }

  const locale = getSpeechLocale(lang);
  const langPrefix = locale.split("-")[0];

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(clean);
  utterance.lang = locale;
  utterance.rate = rate;
  utterance.pitch = 1.0;

  const voices = window.speechSynthesis.getVoices();
  const preferred =
    voices.find((v) => v.lang === locale) ||
    voices.find((v) => v.lang.startsWith(`${langPrefix}-`) || v.lang === langPrefix) ||
    voices.find((v) => v.lang === "en-IN") ||
    voices.find((v) => v.lang.startsWith("en-")) ||
    voices[0];
  if (preferred) utterance.voice = preferred;

  utterance.onstart = () => onStart?.();
  utterance.onend = () => onEnd?.();
  utterance.onerror = () => onEnd?.();

  window.speechSynthesis.speak(utterance);
}

export function createSpeechRecognizer({ lang = "en", onInterim, onResult, onError, onEnd }) {
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRec) return null;

  const recognition = new SpeechRec();
  recognition.lang = getSpeechLocale(lang);
  recognition.interimResults = true;
  recognition.continuous = false;
  recognition.maxAlternatives = 1;
  const errMsgs = MIC_ERRORS[lang] || MIC_ERRORS.en;

  let finalTranscript = "";

  recognition.onresult = (event) => {
    let interim = "";
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const piece = event.results[i][0].transcript;
      if (event.results[i].isFinal) {
        finalTranscript += piece + " ";
      } else {
        interim += piece;
      }
    }
    if (interim) onInterim?.(interim.trim());
    if (finalTranscript.trim()) {
      onResult?.(finalTranscript.trim());
      finalTranscript = "";
    }
  };

  recognition.onerror = (event) => {
    const code = event.error;
    if (code === "not-allowed" || code === "service-not-allowed") {
      onError?.(errMsgs.denied);
    } else if (code === "no-speech") {
      onError?.(errMsgs.noSpeech);
    } else if (code !== "aborted") {
      onError?.(errMsgs.generic(code));
    }
  };

  recognition.onend = () => {
    onEnd?.();
  };

  return recognition;
}

export function parseVitalsFromSpeech(text) {
  const raw = String(text || "");
  const lower = raw.toLowerCase();
  const result = {
    heart_rate: null,
    blood_pressure_sys: null,
    blood_pressure_dia: null,
    spo2: null,
    temperature: null,
    foundCount: 0,
  };

  const hrMatch = raw.match(/(?:heart\s*rate|pulse|hr|हार्ट\s*रेट|धड़कन|ಹೃದಯ\s*ಬಡಿತ)\s*(?:is|of|at|:)?\s*(\d{2,3})/i);
  if (hrMatch) {
    result.heart_rate = Number(hrMatch[1]);
    result.foundCount += 1;
  }

  const bpMatch = raw.match(
    /(?:blood\s*pressure|bp|ब्लड\s*प्रेशर|बीपी|ರಕ್ತದೊತ್ತಡ)\s*(?:is|of|at|:)?\s*(\d{2,3})\s*(?:over|\/|by|and|बटा|ಬೈ)\s*(\d{2,3})/i
  );
  if (bpMatch) {
    result.blood_pressure_sys = Number(bpMatch[1]);
    result.blood_pressure_dia = Number(bpMatch[2]);
    result.foundCount += 1;
  }

  const spo2Match = raw.match(/(?:spo2|s\s*p\s*o\s*2|oxygen(?:\s*saturation)?|ऑक्सीजन|ಆಮ್ಲಜನಕ)\s*(?:is|of|at|:)?\s*(\d{2,3})/i);
  if (spo2Match) {
    result.spo2 = Number(spo2Match[1]);
    result.foundCount += 1;
  }

  const tempMatch = raw.match(/(?:temperature|temp|तापमान|ತಾಪಮಾನ)\s*(?:is|of|at|:)?\s*(\d{2,3}(?:\.\d+)?)/i);
  if (tempMatch) {
    result.temperature = Number(tempMatch[1]);
    result.foundCount += 1;
  }

  void lower;
  return result;
}

export function classifyVoiceIntent(rawText) {
  const text = String(rawText || "").trim();
  const lower = text.toLowerCase();

  // 1. Instant Emergency SOS (no confirmation step)
  if (
    /\b(sos|emergency|help me|call caregiver|call ambulance|ambulance|heart attack|can't breathe|cannot breathe)\b/i.test(
      lower
    ) ||
    /(आपातकालीन|बचाओ|मदद|एम्बुलेंस|ತುರ್ತು|ಸಹಾಯ|ಆಂಬ್ಯುಲೆನ್ಸ್)/.test(text)
  ) {
    return { type: "sos" };
  }

  // 2. Voice Vitals Logging (when user intends to log/record/save readings or provides numbers)
  const parsedVitals = parseVitalsFromSpeech(text);
  if (
    /\b(log|record|save|enter|add)\b.*\b(vitals|blood pressure|bp|heart rate|pulse|oxygen|spo2|temperature)\b/i.test(
      lower
    ) ||
    (parsedVitals.foundCount >= 1 && /\b(log|record|save|my .* is)\b/i.test(lower)) ||
    (/(दर्ज|सेव|जोड़ें)/.test(text) && /(वाइटल्स|ब्लड प्रेशर|हार्ट रेट|ऑक्सीजन|तापमान|bp|spo2)/i.test(text)) ||
    (/(ದಾಖಲಿಸಿ|ಉಳಿಸಿ)/.test(text) && /(ವೈಟಲ್ಸ್|ರಕ್ತದೊತ್ತಡ|ಹೃದಯ ಬಡಿತ|ಆಮ್ಲಜನಕ|ತಾಪಮಾನ|bp|spo2)/i.test(text))
  ) {
    return { type: "log_vitals", vitals: parsedVitals };
  }

  // 3. Voice Navigation
  if (
    /\b(open|show|go to|view|see)\b.*\b(records|reports|files)\b/i.test(lower) ||
    /(मेडिकल रिकॉर्ड|रिपोर्ट).*(दिखाएं|खोलें)/.test(text) ||
    /(ವೈದ್ಯಕೀಯ ದಾಖಲೆ|ವರದಿ).*(ತೋರಿಸಿ|ತೆರೆಯಿರಿ)/.test(text)
  ) {
    return { type: "navigate", path: "/records", label: "Medical Records", labelKey: "records" };
  }
  if (/\b(open|show|go to|view|check)\b.*\b(alerts|notifications)\b/i.test(lower)) {
    return { type: "navigate", path: "/alerts", label: "Alert Center", labelKey: "alerts" };
  }
  if (/\b(open|show|go to|find)\b.*\b(doctors|clinicians|doctor)\b/i.test(lower)) {
    return { type: "navigate", path: "/doctors", label: "Clinicians", labelKey: "doctors" };
  }
  if (/\b(open|show|go to|edit)\b.*\b(profile|settings)\b/i.test(lower)) {
    return { type: "navigate", path: "/profile", label: "Profile", labelKey: "profile" };
  }
  if (/\b(standard view|exit voice|normal mode|switch to standard)\b/i.test(lower)) {
    return { type: "exit_elderly_mode" };
  }

  // 4. Read Vitals
  if (
    /\b(read|check|what|tell|latest|my)\b.*\b(vitals|blood pressure|heart rate|pulse|oxygen|spo2|temperature)\b/i.test(
      lower
    ) ||
    /(वाइटल्स|ब्लड प्रेशर|हार्ट रेट).*(बताएं|सुनाएं|देखें)/.test(text) ||
    /(ವೈಟಲ್ಸ್|ರಕ್ತದೊತ್ತಡ|ಹೃದಯ ಬಡಿತ).*(ತಿಳಿಸಿ|ಹೇಳಿ|ಕೇಳಿ)/.test(text)
  ) {
    return { type: "read_vitals" };
  }

  // 5. Read Medications & Appointments
  if (
    /\b(medication|medications|medicine|medicines|pills|prescriptions)\b/i.test(lower) ||
    /(दवा|दवाई|दवाइयां|गोलियां)/.test(text) ||
    /(ಔಷಧ|ಔಷಧಿ|ಔಷಧಿಗಳು|ಮಾತ್ರೆ)/.test(text)
  ) {
    return { type: "read_meds" };
  }
  if (
    /\b(appointment|appointments|schedule|next visit)\b/i.test(lower) ||
    /(अपॉइंटमेंट|मुलाकात)/.test(text) ||
    /(ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್|ಭೇಟಿ)/.test(text)
  ) {
    return { type: "read_appointments" };
  }

  // 6. Medical History Summary
  if (
    /\b(summarize|summary|medical history)\b/i.test(lower) ||
    /(सारांश|मेडिकल इतिहास)/.test(text) ||
    /(ಸಾರಾಂಶ|ವೈದ್ಯಕೀಯ ಇತಿಹಾಸ)/.test(text)
  ) {
    return { type: "summarize_history" };
  }

  // 7. Default: Symptom & Health Q&A
  return { type: "qa", text };
}
