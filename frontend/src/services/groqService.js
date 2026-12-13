import { AGENT_RESPONSES } from "../data/mockData";

const GROQ_API_KEY = import.meta.env.VITE_GROQ_API_KEY;
const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODEL = "openai/gpt-oss-120b";

/** System prompt tailored to each agent persona */
const AGENT_SYSTEM_PROMPTS = {
  symptom: `You are SymptomBot, an AI medical symptom analysis assistant. 
Analyze the patient's described symptoms carefully, identify possible conditions, 
and provide helpful, empathetic guidance. Always recommend consulting a doctor for diagnosis.
Keep responses concise (2-4 sentences). Never give a definitive diagnosis.`,

  cardio: `You are CardioAgent, an AI specializing in cardiovascular health. 
Provide insights about heart health, blood pressure, and cardiac wellness based on what the patient shares.
Keep responses concise (2-4 sentences). Always recommend consulting a cardiologist for medical decisions.`,

  pharma: `You are PharmaBot, an AI medication and pharmacy assistant.
Help patients understand medications, dosages, and potential interactions based on general medical knowledge.
Keep responses concise (2-4 sentences). Always recommend consulting a pharmacist or doctor before changing medications.`,

  triage: `You are TriageAgent, an AI emergency triage assistant.
Assess urgency of symptoms and guide patients on whether they need emergency care, urgent care, or can wait.
Keep responses concise (2-4 sentences). When in doubt, always recommend seeking immediate medical attention.`,

  diet: `You are NutriBot, an AI nutritional and dietary wellness assistant.
Provide evidence-based dietary recommendations tailored to the patient's health concerns.
Keep responses concise (2-4 sentences). Always recommend consulting a registered dietitian for personalized plans.`,

  mental: `You are MindAgent, an AI mental health and wellness assistant.
Offer supportive, empathetic responses about mental wellbeing, stress, and healthy habits.
Keep responses concise (2-4 sentences). Always recommend consulting a mental health professional for clinical support.`,
};

/**
 * Build the user message including optional patient context (userData).
 */
function buildUserMessage(agentKey, userMessage, userData) {
  let context = "";
  if (userData) {
    const parts = [];
    if (userData.name) parts.push(`Patient: ${userData.name}`);
    if (userData.age) parts.push(`Age: ${userData.age}`);
    if (userData.conditions?.length) parts.push(`Known conditions: ${userData.conditions.join(", ")}`);
    if (parts.length) context = `[Context: ${parts.join(" | ")}] `;
  }
  return `${context}${userMessage}`;
}

/**
 * Offline/demo fallback client calling Groq directly from the browser when the
 * backend analysis pipeline is unavailable. Note: VITE_GROQ_API_KEY is bundled
 * client-side and should only be used for local/demo setups.
 *
 * @param {string} agentKey - One of AGENT_KEYS from constants/theme
 * @param {string} userMessage - The user's raw message text
 * @param {object|null} userData - Optional patient context (name, age, conditions)
 * @returns {Promise<string>} AI response text
 */
export async function getGroqResponse(agentKey, userMessage, userData = null) {
  // Fall back to mock if no API key configured
  if (!GROQ_API_KEY) {
    console.warn("[groqService] VITE_GROQ_API_KEY not set — using mock response.");
    return "⚠️ No Groq API key set (VITE_GROQ_API_KEY is empty). Add it to frontend/.env and rebuild.";
  }

  const systemPrompt = AGENT_SYSTEM_PROMPTS[agentKey] ?? AGENT_SYSTEM_PROMPTS.symptom;
  const fullUserMessage = buildUserMessage(agentKey, userMessage, userData);

  // 15-second hard timeout on the Groq request
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);

  try {
    const res = await fetch(GROQ_API_URL, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model: GROQ_MODEL,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: fullUserMessage },
        ],
        max_tokens: 256,
        temperature: 0.7,
      }),
    });

    if (!res.ok) {
      const errBody = await res.text();
      console.error(`[groqService] API error ${res.status}:`, errBody);
      // Surface the error visibly so it's easier to diagnose
      return `⚠️ Groq API error ${res.status}: ${errBody.slice(0, 120)}`;
    }

    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content?.trim();
    return text || getFallbackResponse(agentKey);
  } catch (err) {
    if (err.name === "AbortError") {
      console.error("[groqService] Request timed out after 15s.");
      return "⚠️ Groq timed out (15s). Check your network or API key.";
    } else {
      console.error("[groqService] Network error:", err);
      return `⚠️ Groq network error: ${err.message}`;
    }
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Translate text between English and Hindi/Kannada for the offline/demo Groq fallback,
 * keeping English as the internal LLM language.
 *
 * @param {string} text
 * @param {"en"|"hi"|"kn"} targetLang
 * @returns {Promise<string>}
 */
export async function translateText(text, targetLang = "en") {
  const clean = String(text || "").trim();
  if (!clean || !GROQ_API_KEY) return clean;

  const targetDesc =
    targetLang === "hi"
      ? "Hindi (Devanagari script)"
      : targetLang === "kn"
      ? "Kannada (Kannada script ಕನ್ನಡ, NOT Telugu)"
      : "English";

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(GROQ_API_URL, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model: GROQ_MODEL,
        messages: [
          {
            role: "system",
            content: `You are a precise medical translator. Translate the user text into natural, plain ${targetDesc}. Return ONLY the translated text without quotes or commentary.`,
          },
          { role: "user", content: clean },
        ],
        max_tokens: 350,
        temperature: 0.2,
      }),
    });
    if (!res.ok) return clean;
    const data = await res.json();
    return data?.choices?.[0]?.message?.content?.trim() || clean;
  } catch {
    return clean;
  } finally {
    clearTimeout(timer);
  }
}

/** Pick a random pre-written response for the given agent as a fallback */
function getFallbackResponse(agentKey) {
  const pool = AGENT_RESPONSES[agentKey] ?? AGENT_RESPONSES.symptom;
  return pool[Math.floor(Math.random() * pool.length)];
}
