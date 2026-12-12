/**
 * Browser Web Speech API wrapper + deterministic clinical voice intent parser.
 * Configured for calm English playback (rate 0.9) and English push-to-tap recognition.
 */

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
  { rate = 0.9, muted = false, onStart, onEnd } = {}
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

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(clean);
  utterance.lang = "en-IN";
  utterance.rate = rate;
  utterance.pitch = 1.0;

  const voices = window.speechSynthesis.getVoices();
  const preferred =
    voices.find((v) => v.lang === "en-IN") ||
    voices.find((v) => v.lang.startsWith("en-")) ||
    voices[0];
  if (preferred) utterance.voice = preferred;

  utterance.onstart = () => onStart?.();
  utterance.onend = () => onEnd?.();
  utterance.onerror = () => onEnd?.();

  window.speechSynthesis.speak(utterance);
}

export function createSpeechRecognizer({ onInterim, onResult, onError, onEnd }) {
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRec) return null;

  const recognition = new SpeechRec();
  recognition.lang = "en-IN";
  recognition.interimResults = true;
  recognition.continuous = false;
  recognition.maxAlternatives = 1;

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
      onError?.("Microphone permission was denied. You can type your request below instead.");
    } else if (code === "no-speech") {
      onError?.("No speech was heard. Tap the Speak button and try again.");
    } else if (code !== "aborted") {
      onError?.(`Voice capture error (${code}). You can type below instead.`);
    }
  };

  recognition.onend = () => {
    onEnd?.();
  };

  return recognition;
}

export function parseVitalsFromSpeech(text) {
  const lower = String(text || "").toLowerCase();
  const result = {
    heart_rate: null,
    blood_pressure_sys: null,
    blood_pressure_dia: null,
    spo2: null,
    temperature: null,
    foundCount: 0,
  };

  const hrMatch = lower.match(/(?:heart\s*rate|pulse|hr)\s*(?:is|of|at|:)?\s*(\d{2,3})/);
  if (hrMatch) {
    result.heart_rate = Number(hrMatch[1]);
    result.foundCount += 1;
  }

  const bpMatch = lower.match(
    /(?:blood\s*pressure|bp)\s*(?:is|of|at|:)?\s*(\d{2,3})\s*(?:over|\/|by|and)\s*(\d{2,3})/
  );
  if (bpMatch) {
    result.blood_pressure_sys = Number(bpMatch[1]);
    result.blood_pressure_dia = Number(bpMatch[2]);
    result.foundCount += 1;
  }

  const spo2Match = lower.match(/(?:spo2|s\s*p\s*o\s*2|oxygen(?:\s*saturation)?)\s*(?:is|of|at|:)?\s*(\d{2,3})/);
  if (spo2Match) {
    result.spo2 = Number(spo2Match[1]);
    result.foundCount += 1;
  }

  const tempMatch = lower.match(/(?:temperature|temp)\s*(?:is|of|at|:)?\s*(\d{2,3}(?:\.\d+)?)/);
  if (tempMatch) {
    result.temperature = Number(tempMatch[1]);
    result.foundCount += 1;
  }

  return result;
}

export function classifyVoiceIntent(rawText) {
  const text = String(rawText || "").trim();
  const lower = text.toLowerCase();

  // 1. Instant Emergency SOS (no confirmation step)
  if (
    /\b(sos|emergency|help me|call caregiver|call ambulance|ambulance|heart attack|can't breathe|cannot breathe)\b/i.test(
      lower
    )
  ) {
    return { type: "sos" };
  }

  // 2. Voice Vitals Logging (when user intends to log/record/save readings or provides numbers)
  const parsedVitals = parseVitalsFromSpeech(text);
  if (
    /\b(log|record|save|enter|add)\b.*\b(vitals|blood pressure|bp|heart rate|pulse|oxygen|spo2|temperature)\b/i.test(
      lower
    ) ||
    (parsedVitals.foundCount >= 1 && /\b(log|record|save|my .* is)\b/i.test(lower))
  ) {
    return { type: "log_vitals", vitals: parsedVitals };
  }

  // 3. Voice Navigation
  if (/\b(open|show|go to|view|see)\b.*\b(records|reports|files)\b/i.test(lower)) {
    return { type: "navigate", path: "/records", label: "Medical Records" };
  }
  if (/\b(open|show|go to|view|check)\b.*\b(alerts|notifications)\b/i.test(lower)) {
    return { type: "navigate", path: "/alerts", label: "Alert Center" };
  }
  if (/\b(open|show|go to|find)\b.*\b(doctors|clinicians|doctor)\b/i.test(lower)) {
    return { type: "navigate", path: "/doctors", label: "Clinicians" };
  }
  if (/\b(open|show|go to|edit)\b.*\b(profile|settings)\b/i.test(lower)) {
    return { type: "navigate", path: "/profile", label: "Profile" };
  }
  if (/\b(standard view|exit voice|normal mode|switch to standard)\b/i.test(lower)) {
    return { type: "exit_elderly_mode" };
  }

  // 4. Read Vitals
  if (
    /\b(read|check|what|tell|latest|my)\b.*\b(vitals|blood pressure|heart rate|pulse|oxygen|spo2|temperature)\b/i.test(
      lower
    )
  ) {
    return { type: "read_vitals" };
  }

  // 5. Read Medications & Appointments
  if (/\b(medication|medications|medicine|medicines|pills|prescriptions)\b/i.test(lower)) {
    return { type: "read_meds" };
  }
  if (/\b(appointment|appointments|schedule|next visit)\b/i.test(lower)) {
    return { type: "read_appointments" };
  }

  // 6. Medical History Summary
  if (/\b(summarize|summary|medical history)\b/i.test(lower)) {
    return { type: "summarize_history" };
  }

  // 7. Default: Symptom & Health Q&A
  return { type: "qa", text };
}
