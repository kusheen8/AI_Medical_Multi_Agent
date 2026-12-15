import React, { useState, useEffect, useCallback, useRef } from "react";
import { LANGS } from "../constants/i18n";
import { AGENT_KEYS, COLORS } from "../constants/theme";
import { AGENT_RESPONSES, DOCTORS, RECORDS, APPOINTMENTS } from "../data/mockData";
import {
  authApi,
  patientsApi,
  alertsApi,
  healthApi,
  doctorsApi,
  appointmentsApi,
  chatsApi,
  analysisApi,
  tokenStore,
  loginDemoAccount,
} from "../services/apiService";
import { getGroqResponse } from "../services/groqService";
import { AppContext } from "./AppContextDef";
import { calculateAgeFromDob, isPatientElderly } from "../utils/ageUtils";

const getLS = (key, def) => {
  try {
    const val = localStorage.getItem(key);
    return val ? JSON.parse(val) : def;
  } catch {
    return def;
  }
};

const setLS = (key, val) => {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // Ignore storage quota errors
  }
};

const getSS = (key, def) => {
  try {
    const val = sessionStorage.getItem(key);
    return val !== null ? JSON.parse(val) : def;
  } catch {
    return def;
  }
};

const setSS = (key, val) => {
  try {
    if (val === null || val === undefined) {
      sessionStorage.removeItem(key);
    } else {
      sessionStorage.setItem(key, JSON.stringify(val));
    }
  } catch {
    // Ignore storage quota errors
  }
};

const DEFAULT_USER_DATA = {
  name: "Rohan Kumar",
  id: "#8821",
  email: "rohan.kumar@email.com",
  phone: "+91 9876543210",
  dob: "1994-05-14",
  age: 32,
  bloodGroup: "O+",
  weight: "72kg",
  height: "178cm",
  conditions: [],
  medications: [],
  allergies: [],
  patientDbId: null,
};

function normalizeRiskLabel(val) {
  const lower = String(val || "stable").toLowerCase();
  if (lower === "critical" || lower === "high") return "Critical";
  if (lower === "monitoring" || lower === "medium") return "Monitoring";
  return "Stable";
}

function mapDoctorDoc(d) {
  return {
    dbId: d.id,
    name: d.name,
    spec: d.specialty,
    rating: d.rating ?? 5.0,
    avail: d.availability || "Available",
    img: d.initials || "DR",
    color: d.color || COLORS.P,
    email: d.email || null,
  };
}

function mapAppointmentDoc(a) {
  return {
    dbId: a.id,
    date: a.date,
    time: a.time,
    doctor: a.doctor_name,
    spec: a.specialty || "General",
    type: a.consultation_type || "Video",
    status: a.status || "scheduled",
  };
}

function getChatScopeKey(user) {
  if (user?.patientDbId) return `patient:${user.patientDbId}`;
  if (user?.backendId) return `user:${user.backendId}`;
  const fallbackId = user?.id || "guest";
  const fallbackName = user?.name || "anon";
  return `local:${fallbackId}:${fallbackName}`;
}

function getChatStorageKey(scopeKey) {
  return `care_chats_v1::${scopeKey}`;
}

function normalizeStoredMessage(msg, fallbackAgent) {
  if (!msg || typeof msg !== "object" || typeof msg.text !== "string" || !msg.text.trim()) {
    return null;
  }
  return {
    id: msg.id || undefined,
    clientId: msg.clientId || msg.id || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    role: msg.role === "user" ? "user" : "ai",
    agent: msg.agent || fallbackAgent || "symptom",
    text: msg.text,
    source: msg.source || undefined,
    taskId: msg.taskId || undefined,
    createdAt: msg.createdAt || new Date().toISOString(),
    pending: false,
  };
}

function loadChatsFromLS(scopeKey) {
  const raw = getLS(getChatStorageKey(scopeKey), {});
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const cleaned = {};
  for (const [agentKey, list] of Object.entries(raw)) {
    if (!Array.isArray(list)) continue;
    const valid = list.map((m) => normalizeStoredMessage(m, agentKey)).filter(Boolean);
    if (valid.length > 0) {
      cleaned[agentKey] = valid;
    }
  }
  return cleaned;
}

function saveChatsToLS(scopeKey, byAgent) {
  const serializable = {};
  for (const [agentKey, list] of Object.entries(byAgent || {})) {
    if (!Array.isArray(list) || list.length === 0) continue;
    serializable[agentKey] = list.map((m) => ({
      id: m.id,
      clientId: m.clientId,
      role: m.role,
      agent: m.agent || agentKey,
      text: m.text,
      source: m.source,
      taskId: m.taskId,
      createdAt: m.createdAt,
    }));
  }
  setLS(getChatStorageKey(scopeKey), serializable);
}

export function AppProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    const saved = getLS("app_lang", "en");
    return LANGS[saved] ? saved : "en";
  });
  const setLang = useCallback((nextLang) => {
    setLangState(LANGS[nextLang] ? nextLang : "en");
  }, []);
  useEffect(() => {
    setLS("app_lang", lang);
  }, [lang]);

  // Auth State
  const [isAuthenticated, setIsAuthenticated] = useState(() => getLS("auth_stat", false));
  const [userRole, setUserRole] = useState(() => getLS("auth_role", "patient"));
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState(null);
  const [backendOnline, setBackendOnline] = useState(false);
  const [ollamaAvailable, setOllamaAvailable] = useState(false);

  // Toast notifications
  const [toasts, setToasts] = useState([]);
  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);
  const notify = useCallback((message, type = "info") => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  // User Data State
  const [userData, setUserData] = useState(() =>
    getLS("auth_user", DEFAULT_USER_DATA)
  );

  // Elderly Voice Mode (auto-enabled at age 60+, session override only)
  const [elderlyOverride, setElderlyOverride] = useState(() => {
    try {
      localStorage.removeItem("elderly_override");
    } catch {
      // Ignore storage errors
    }
    return getSS("elderly_override", null);
  });
  useEffect(() => {
    setSS("elderly_override", elderlyOverride);
  }, [elderlyOverride]);

  const ageBasedElderly = isPatientElderly(userData);
  const elderlyMode =
    userRole === "patient" &&
    (elderlyOverride !== null ? Boolean(elderlyOverride) : ageBasedElderly);

  const setElderlyMode = useCallback(
    (nextVal) => {
      setElderlyOverride(nextVal);
      if (backendOnline && userData?.patientDbId) {
        patientsApi
          .update(userData.patientDbId, { elderly_mode_override: nextVal })
          .catch(() => null);
      }
    },
    [backendOnline, userData?.patientDbId]
  );

  // Domain Data — hydrated from MongoDB when online; falls back to mock defaults offline
  const [localDoctors, setLocalDoctors] = useState(DOCTORS);
  const [localRecords, setLocalRecords] = useState(RECORDS);
  const [appointments, setAppointments] = useState(APPOINTMENTS);
  const [localPatients, setLocalPatients] = useState([
    {
      name: "Rohan Kumar",
      id: "#8821",
      status: "Stable",
      dob: "1994-05-14",
      bloodGroup: "O+",
      conditions: [],
      medications: [],
      allergies: [],
      lastVisit: "12 Apr 2026",
    },
    {
      name: "Anita Sharma",
      id: "#8822",
      status: "Critical",
      dob: "1958-11-03",
      bloodGroup: "A+",
      conditions: ["coronary artery disease", "hypertension", "type 2 diabetes"],
      medications: ["atorvastatin 20mg", "metoprolol 50mg", "aspirin 75mg"],
      allergies: ["sulfa drugs"],
      lastVisit: "10 Apr 2026",
    },
    {
      name: "Vikram Singh",
      id: "#8823",
      status: "Monitoring",
      dob: "1975-08-20",
      bloodGroup: "B+",
      conditions: ["hypertension"],
      medications: [],
      allergies: [],
      lastVisit: "05 Apr 2026",
    },
  ]);

  // SOS State
  const [showSOS, setShowSOS] = useState(false);
  const [sosActivated, setSosActivated] = useState(false);
  const [sosCountdown, setSosCountdown] = useState(5);
  const [sosLoading, setSosLoading] = useState(false);
  const [sosSent, setSosSent] = useState(false);
  const [sosError, setSosError] = useState(null);
  const [sosResult, setSosResult] = useState(null);
  const [caregiverEmailState, setCaregiverEmailState] = useState(
    () => userData?.caregiverEmail || "caregiver@hospital.org"
  );

  const setCaregiverEmail = useCallback(
    (nextEmail) => {
      const cleaned = String(nextEmail || "").trim();
      setCaregiverEmailState(cleaned);
      if (backendOnline && userData?.patientDbId && cleaned) {
        patientsApi
          .update(userData.patientDbId, { caregiver_email: cleaned })
          .catch(() => null);
      }
    },
    [backendOnline, userData?.patientDbId]
  );

  // Chat/AI State
  const [activeAgent, setActiveAgent] = useState(() => {
    const saved = getSS("care_active_agent", "symptom");
    return AGENT_KEYS.includes(saved) ? saved : "symptom";
  });
  useEffect(() => {
    setSS("care_active_agent", activeAgent);
  }, [activeAgent]);

  const [agentStatus, setAgentStatus] = useState({
    symptom: "online",
    cardio: "online",
    pharma: "online",
    triage: "online",
    diet: "online",
    mental: "online",
  });

  const chatScopeKey = getChatScopeKey(userData);
  const chatScopeKeyRef = useRef(chatScopeKey);
  chatScopeKeyRef.current = chatScopeKey;

  const [chatStore, setChatStore] = useState(() => ({
    scopeKey: chatScopeKey,
    byAgent: loadChatsFromLS(chatScopeKey),
  }));
  const [chatsLoading, setChatsLoading] = useState(false);
  const [chatTypingByAgent, setChatTypingByAgent] = useState({});
  const [chatTaskStatusByAgent, setChatTaskStatusByAgent] = useState({});
  const clearedAgentsGenRef = useRef({});
  // Latest pipeline run per specialist, for the workflow view. Memory only.
  const [lastRunByAgent, setLastRunByAgent] = useState({});

  useEffect(() => {
    setChatStore((prev) => {
      if (prev.scopeKey === chatScopeKey) return prev;
      return {
        scopeKey: chatScopeKey,
        byAgent: loadChatsFromLS(chatScopeKey),
      };
    });
  }, [chatScopeKey]);

  const messagesByAgent =
    chatStore.scopeKey === chatScopeKey ? chatStore.byAgent : loadChatsFromLS(chatScopeKey);

  // Dashboard state
  const [selSymptoms, setSelSymptoms] = useState([]);

  // Sidebar Layout
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Persist auth identity & session state
  useEffect(() => { setLS("auth_stat", isAuthenticated); }, [isAuthenticated]);
  useEffect(() => { setLS("auth_role", userRole); }, [userRole]);
  useEffect(() => { setLS("auth_user", userData); }, [userData]);

  const T = LANGS[lang].t;
  const isRTL = LANGS[lang].rtl;

  const syncChats = useCallback(async (patientId) => {
    if (!patientId) return;
    const expectedScope = `patient:${patientId}`;
    const clearSnapshot = { ...clearedAgentsGenRef.current };
    setChatsLoading(true);
    try {
      const items = await chatsApi.listAllForPatient(patientId);
      if (chatScopeKeyRef.current !== expectedScope) return;

      const grouped = {};
      for (const item of items) {
        const key = item.agent_key;
        if (!grouped[key]) grouped[key] = [];
        grouped[key].push({
          id: item.id,
          clientId: item.id,
          role: item.role,
          agent: key,
          text: item.text,
          source: item.source || undefined,
          taskId: item.task_id || undefined,
          createdAt: item.created_at,
          pending: false,
        });
      }

      setChatStore((prev) => {
        if (prev.scopeKey !== expectedScope) return prev;
        const nextByAgent = {};
        const allKeys = new Set([...Object.keys(grouped), ...Object.keys(prev.byAgent || {})]);
        for (const key of allKeys) {
          const clearedDuringSync =
            (clearedAgentsGenRef.current[key] || 0) !== (clearSnapshot[key] || 0);
          const prevList = prev.byAgent?.[key] || [];
          const pendingUnsaved = prevList.filter((m) => m.pending);

          if (clearedDuringSync) {
            if (prevList.length > 0) nextByAgent[key] = prevList;
            continue;
          }

          const serverList = grouped[key] || [];
          const serverIds = new Set(serverList.map((m) => m.id));
          const merged = [...serverList];
          for (const pm of pendingUnsaved) {
            if (!pm.id || !serverIds.has(pm.id)) {
              merged.push(pm);
            }
          }
          if (merged.length > 0) {
            nextByAgent[key] = merged;
          }
        }
        saveChatsToLS(expectedScope, nextByAgent);
        return { scopeKey: expectedScope, byAgent: nextByAgent };
      });
    } catch {
      // Backend unreachable — keep localStorage cache
    } finally {
      if (chatScopeKeyRef.current === expectedScope) {
        setChatsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (backendOnline && userData?.patientDbId) {
      syncChats(userData.patientDbId);
    }
  }, [backendOnline, userData?.patientDbId, syncChats]);

  const appendChatMessage = useCallback(
    (agentKey, msg) => {
      const targetScope = chatScopeKeyRef.current;
      const patientDbId = userData?.patientDbId;
      const canPersistRemote = Boolean(
        backendOnline && patientDbId && targetScope === `patient:${patientDbId}`
      );
      const clientId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const entry = {
        clientId,
        role: msg.role === "user" ? "user" : "ai",
        agent: agentKey,
        text: msg.text,
        source: msg.source || undefined,
        taskId: msg.taskId || undefined,
        createdAt: new Date().toISOString(),
        pending: canPersistRemote,
      };

      setChatStore((prev) => {
        const base = prev.scopeKey === targetScope ? prev.byAgent : loadChatsFromLS(targetScope);
        const existing = base[agentKey] || [];
        const nextByAgent = { ...base, [agentKey]: [...existing, entry] };
        saveChatsToLS(targetScope, nextByAgent);
        return { scopeKey: targetScope, byAgent: nextByAgent };
      });

      if (canPersistRemote) {
        chatsApi
          .create({
            patient_id: patientDbId,
            agent_key: agentKey,
            role: entry.role,
            text: entry.text,
            source: entry.source || null,
            task_id: entry.taskId || null,
          })
          .then((saved) => {
            if (!saved) return;
            setChatStore((prev) => {
              if (prev.scopeKey !== targetScope) return prev;
              const list = prev.byAgent[agentKey];
              if (!Array.isArray(list)) return prev;
              const updatedList = list.map((m) =>
                m.clientId === clientId
                  ? {
                      ...m,
                      id: saved.id,
                      createdAt: saved.created_at || m.createdAt,
                      pending: false,
                    }
                  : m
              );
              const nextByAgent = { ...prev.byAgent, [agentKey]: updatedList };
              saveChatsToLS(targetScope, nextByAgent);
              return { scopeKey: targetScope, byAgent: nextByAgent };
            });
          })
          .catch(() => {
            setChatStore((prev) => {
              if (prev.scopeKey !== targetScope) return prev;
              const list = prev.byAgent[agentKey];
              if (!Array.isArray(list)) return prev;
              const updatedList = list.map((m) =>
                m.clientId === clientId ? { ...m, pending: false } : m
              );
              const nextByAgent = { ...prev.byAgent, [agentKey]: updatedList };
              saveChatsToLS(targetScope, nextByAgent);
              return { scopeKey: targetScope, byAgent: nextByAgent };
            });
          });
      }

      return entry;
    },
    [backendOnline, userData?.patientDbId]
  );

  const clearChatSession = useCallback(
    async (agentKey) => {
      const targetScope = chatScopeKeyRef.current;
      setLastRunByAgent((prev) => ({ ...prev, [agentKey]: undefined }));
      clearedAgentsGenRef.current[agentKey] =
        (clearedAgentsGenRef.current[agentKey] || 0) + 1;

      setChatStore((prev) => {
        const base = prev.scopeKey === targetScope ? prev.byAgent : loadChatsFromLS(targetScope);
        const nextByAgent = { ...base };
        delete nextByAgent[agentKey];
        saveChatsToLS(targetScope, nextByAgent);
        return { scopeKey: targetScope, byAgent: nextByAgent };
      });

      const patientDbId = userData?.patientDbId;
      if (backendOnline && patientDbId && targetScope === `patient:${patientDbId}`) {
        await chatsApi.clearForPatient(patientDbId, agentKey).catch(() => null);
      }
    },
    [backendOnline, userData?.patientDbId]
  );

  const sendCareAssistantMessage = useCallback(
    async (userMsg, agentKey = "symptom") => {
      const trimmed = String(userMsg || "").trim();
      if (!trimmed) return;

      appendChatMessage(agentKey, { role: "user", text: trimmed });
      setChatTypingByAgent((prev) => ({ ...prev, [agentKey]: true }));
      setChatTaskStatusByAgent((prev) => ({ ...prev, [agentKey]: null }));
      setAgentStatus((prev) => ({ ...prev, [agentKey]: "processing" }));

      const patientDbId = userData?.patientDbId || userData?.backendId;

      const startedAt = Date.now();
      const trackRun = (patch) =>
        setLastRunByAgent((prev) => ({ ...prev, [agentKey]: { ...prev[agentKey], ...patch } }));
      const elapsed = () => Math.round((Date.now() - startedAt) / 1000);
      setLastRunByAgent((prev) => ({ ...prev, [agentKey]: { question: trimmed } }));
      let localFailed = false;

      try {
        if (backendOnline && patientDbId && ollamaAvailable) {
          try {
            setChatTaskStatusByAgent((prev) => ({ ...prev, [agentKey]: "queued" }));
            trackRun({ status: "queued" });
            const specialistName = T.agents[agentKey]?.name || agentKey;
            const isVitalsQuery =
              /(?:\b(?:vitals?|blood\s*pressure|bp|heart\s*rate|pulse|spo2|oxygen|temperature|temp)\b|वाइटल्स|वॉइटल्स|ವೈಟಲ್ಸ್)/i.test(
                trimmed
              );
            const { task_id } = isVitalsQuery
              ? await analysisApi.submitVitals(patientDbId, {
                  question: trimmed,
                  specialistFocus: specialistName,
                })
              : await analysisApi.submitSymptoms(patientDbId, trimmed, 1, specialistName);
            setChatTaskStatusByAgent((prev) => ({ ...prev, [agentKey]: "processing" }));
            trackRun({ status: "processing", taskId: task_id });

            const finalTask = await analysisApi.pollUntilDone(task_id, {
              onProgress: (task) => {
                setChatTaskStatusByAgent((prev) => ({ ...prev, [agentKey]: task.status }));
                if (task.status === "queued" || task.status === "processing") {
                  trackRun({ status: task.status });
                }
              },
              intervalMs: 1500,
              ollamaTimeoutMs: 60000,
              maxMs: 180000,
            });

            setChatTaskStatusByAgent((prev) => ({ ...prev, [agentKey]: null }));

            if (finalTask.status === "completed" && finalTask.result) {
              const result = finalTask.result;
              trackRun({ status: "completed", result, seconds: elapsed() });
              const urgencyLabels = {
                low: "Routine (Low)",
                medium: "Moderate — consider following up with your doctor",
                high: "High — seek prompt medical evaluation",
                critical: "Urgent — seek immediate medical care",
              };
              const normalizedRisk = String(result.risk_level || "").toLowerCase();
              const urgencyText = urgencyLabels[normalizedRisk] || result.risk_level;
              const sourceLabels = Array.isArray(result.sources)
                ? Array.from(
                    new Set(
                      result.sources
                        .map((s) =>
                          [s?.title || s?.source_type || "Medical Record", s?.record_date]
                            .filter(Boolean)
                            .join(" · ")
                        )
                        .filter(Boolean)
                    )
                  )
                : [];

              const aiText = [
                result.analysis_text || "Review complete.",
                result.recommendations?.length
                  ? `\n\n**Next Steps:**\n${result.recommendations.map((r) => `- ${r}`).join("\n")}`
                  : "",
                urgencyText ? `\n\n**Urgency:** ${urgencyText}` : "",
                sourceLabels.length
                  ? `\n\n**Based on your records:** ${sourceLabels.join(", ")}`
                  : "",
              ]
                .join("")
                .trim();

              appendChatMessage(agentKey, {
                role: "ai",
                source: "Local Privacy Model",
                taskId: task_id,
                text: aiText || "Analysis complete. Please consult your clinician for a detailed review.",
              });
              return;
            }
            localFailed = true;
            trackRun({ status: "failed", error: finalTask.error || "The analysis task did not complete.", seconds: elapsed() });
          } catch (err) {
            localFailed = true;
            trackRun({ status: "failed", error: err.message, seconds: elapsed() });
            console.warn("[Chat] Backend analysis failed, using fallback:", err.message);
            setChatTaskStatusByAgent((prev) => ({ ...prev, [agentKey]: null }));
          }
        }

        setChatTaskStatusByAgent((prev) => ({ ...prev, [agentKey]: "cloud_fallback" }));
        try {
          const aiResponse = await getGroqResponse(agentKey, trimmed, userData);
          appendChatMessage(agentKey, {
            role: "ai",
            source: "Cloud Assistant",
            text: aiResponse,
          });
          if (!localFailed) trackRun({ status: "cloud", seconds: elapsed() });
        } catch {
          if (!localFailed) trackRun({ status: "offline", seconds: elapsed() });
          appendChatMessage(agentKey, {
            role: "ai",
            source: "Offline Guidance",
            text:
              AGENT_RESPONSES[agentKey]?.[0] ||
              "I'm unable to complete this request right now. Please try again or contact your clinician.",
          });
        }
      } finally {
        setChatTypingByAgent((prev) => ({ ...prev, [agentKey]: false }));
        setChatTaskStatusByAgent((prev) => ({ ...prev, [agentKey]: null }));
        setAgentStatus((prev) => ({ ...prev, [agentKey]: "online" }));
      }
    },
    [backendOnline, ollamaAvailable, userData, T, appendChatMessage]
  );

  const syncDoctors = useCallback(async () => {
    try {
      const result = await doctorsApi.list(1, 50);
      if (Array.isArray(result?.items)) {
        setLocalDoctors(result.items.map(mapDoctorDoc));
      }
    } catch {
      // Backend unreachable — keep fallback
    }
  }, []);

  const syncAppointments = useCallback(async (patientId) => {
    try {
      const result = patientId
        ? await appointmentsApi.listForPatient(patientId, 1, 50)
        : await appointmentsApi.listAll(1, 50);
      if (Array.isArray(result?.items)) {
        setAppointments(result.items.map(mapAppointmentDoc));
      }
    } catch {
      // Backend unreachable — keep fallback
    }
  }, []);

  const addAppointment = useCallback(
    async (appt) => {
      const patientId = userData?.patientDbId || userData?.backendId;
      if (backendOnline && patientId) {
        const created = await appointmentsApi.create({
          patient_id: patientId,
          doctor_id: appt.doctorId || null,
          doctor_name: appt.doctor,
          specialty: appt.spec || "General",
          date: appt.date,
          time: appt.time,
          consultation_type: appt.type || "Video",
        });
        const mapped = mapAppointmentDoc(created);
        setAppointments((prev) => [mapped, ...prev]);
        return mapped;
      }
      setAppointments((prev) => [appt, ...prev]);
      return appt;
    },
    [backendOnline, userData?.patientDbId, userData?.backendId]
  );

  const syncPatients = useCallback(async () => {
    try {
      const result = await patientsApi.list(1, 100);
      if (Array.isArray(result?.items)) {
        const mapped = result.items.map((p) => ({
          name: p.full_name || p.name,
          id: p.id,
          status: normalizeRiskLabel(p.risk_level),
          assignedDoctor: p.assigned_doctor || null,
          conditions: p.conditions || [],
          allergies: p.allergies || [],
          medications: p.medications || [],
          dob: p.dob || null,
          sex: p.sex || null,
          bloodGroup: p.blood_group || null,
          lastVisit: p.updated_at
            ? new Date(p.updated_at).toLocaleDateString("en-GB", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })
            : "—",
          dbId: p.id,
        }));
        setLocalPatients(mapped);
      }
    } catch {
      // Backend unreachable — keep fallback
    }
  }, []);

  const syncPatientRecord = useCallback(
    async (userName) => {
      if (!userName) return null;
      try {
        const result = await patientsApi.list(1, 10, userName);
        if (result?.items?.length) {
          const normalizedTarget = userName.trim().toLowerCase();
          const match =
            result.items.find(
              (p) => (p.full_name || p.name || "").trim().toLowerCase() === normalizedTarget
            ) || result.items[0];
          const dobStr = match.dob ? String(match.dob).split("T")[0] : null;
          const computedAge = calculateAgeFromDob(dobStr);
          setUserData((prev) => ({
            ...prev,
            patientDbId: match.id,
            dob: dobStr || prev.dob,
            age: computedAge ?? prev.age,
            phone: match.phone ?? prev.phone,
            bloodGroup: match.blood_group ?? prev.bloodGroup,
            weight: match.weight ?? prev.weight,
            height: match.height ?? prev.height,
            caregiverEmail: match.caregiver_email ?? prev.caregiverEmail,
            conditions: match.conditions ?? prev.conditions ?? [],
            medications: match.medications ?? prev.medications ?? [],
            allergies: match.allergies ?? prev.allergies ?? [],
          }));
          if (match.caregiver_email) {
            setCaregiverEmailState(match.caregiver_email);
          }
          await syncAppointments(match.id);
          return match.id;
        }
      } catch {
        // Non-fatal
      }
      return null;
    },
    [syncAppointments]
  );

  // Probe backend health and rehydrate session on mount
  useEffect(() => {
    let active = true;

    healthApi
      .check()
      .then(() => {
        if (!active) return null;
        setBackendOnline(true);
        syncDoctors();
        // The endpoint answers 503 when any one dependency is down; the body still lists each.
        return healthApi.dependencies().catch((err) => err.data ?? null);
      })
      .then((deps) => {
        if (!active) return;
        if (deps?.dependencies) {
          const ollama = deps.dependencies.find((d) => d.name === "ollama");
          setOllamaAvailable(
            Boolean(ollama && ollama.status === "healthy" && ollama.details?.model_available)
          );
        }
      })
      .catch(() => {
        if (!active) return;
        setBackendOnline(false);
        setOllamaAvailable(false);
      });

    const token = tokenStore.getAccess();
    if (token && isAuthenticated) {
      authApi
        .me()
        .then(async (user) => {
          if (!active) return;
          setBackendOnline(true);
          setUserData((prev) => ({
            ...prev,
            name: user.full_name,
            email: user.email,
            backendId: user.id,
          }));
          const effectiveRole = user.role || userRole;
          await Promise.all([
            syncPatients(),
            effectiveRole === "patient" ? syncPatientRecord(user.full_name) : Promise.resolve(),
          ]);
        })
        .catch(() => {
          // Token expired or backend down
        });
    }

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cancelSOS = useCallback(() => {
    setSosActivated(false);
    setShowSOS(false);
    setSosCountdown(5);
    setSosLoading(false);
    setSosSent(false);
    setSosError(null);
    setSosResult(null);
  }, []);

  const sendSOSAlert = useCallback(
    async (customEmail) => {
      setSosLoading(true);
      setSosError(null);

      const targetEmail = (customEmail || caregiverEmailState || "caregiver@hospital.org").trim();
      if (backendOnline && userData?.patientDbId && targetEmail) {
        patientsApi
          .update(userData.patientDbId, { caregiver_email: targetEmail })
          .catch(() => null);
      }

      const patientId = userData?.patientDbId || userData?.backendId || "507f1f77bcf86cd799439011";

      const payload = {
        patient_id: patientId,
        severity: "critical",
        trigger: `Emergency SOS triggered by ${userData?.name || "Patient"} from the care portal`,
        channels: ["email"],
        caregiver_contacts: {
          email: targetEmail,
        },
      };

      try {
        const result = await alertsApi.create(payload);
        setBackendOnline(true);
        setSosResult(result);
        setSosSent(true);
      } catch (err) {
        if (err.message?.includes("Failed to fetch") || err.message?.includes("NetworkError")) {
          setBackendOnline(false);
          setSosResult({
            id: "sim_" + Date.now().toString(16),
            status: "simulated_offline",
            simulated: true,
            recipient: targetEmail,
          });
          setSosSent(true);
        } else {
          setSosError(err.message || "Failed to dispatch SOS alert");
        }
      } finally {
        setSosLoading(false);
      }
    },
    [caregiverEmailState, backendOnline, userData]
  );

  // Countdown timer when SOS is activated
  useEffect(() => {
    let timer = null;
    if (sosActivated && !sosSent && !sosLoading && sosCountdown > 0) {
      timer = setInterval(() => {
        setSosCountdown((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            sendSOSAlert();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [sosActivated, sosSent, sosLoading, sosCountdown, sendSOSAlert]);

  // Demo role login
  const loginUser = useCallback(
    async (role) => {
      setAuthLoading(true);
      setAuthError(null);

      const DEMO_DISPLAY = {
        patient: { name: "Rohan Kumar", id: "#8821", dob: "1994-05-14", age: 32 },
        elderly_patient: {
          name: "Anita Sharma",
          id: "#8822",
          dob: "1958-11-03",
          age: 68,
          conditions: ["coronary artery disease", "hypertension", "type 2 diabetes"],
          medications: ["atorvastatin 20mg", "metoprolol 50mg", "aspirin 75mg"],
          allergies: ["sulfa drugs"],
        },
        doctor: { name: "Dr. Ayesha Kapoor", id: "DOC-001" },
        admin: { name: "System Admin", id: "ADM-999" },
      };

      const appRole = role === "elderly_patient" ? "patient" : role;
      const baseIdentity = {
        ...DEFAULT_USER_DATA,
        dob: null,
        age: null,
        conditions: [],
        medications: [],
        allergies: [],
        patientDbId: null,
        ...DEMO_DISPLAY[role],
      };

      setElderlyOverride(null);
      const tokens = await loginDemoAccount(role);

      if (tokens) {
        try {
          const user = await authApi.me();
          setBackendOnline(true);
          setUserData({
            ...baseIdentity,
            name: user.full_name,
            email: user.email,
            backendId: user.id,
          });
          await Promise.all([syncPatients(), syncDoctors()]);
          if (appRole === "patient") {
            await syncPatientRecord(user.full_name);
          }
        } catch {
          setUserData(baseIdentity);
        }
      } else {
        setBackendOnline(false);
        setUserData(baseIdentity);
      }

      setUserRole(appRole);
      setIsAuthenticated(true);
      setAuthLoading(false);
    },
    [syncPatients, syncDoctors, syncPatientRecord]
  );

  // Standard email + password sign in
  const loginWithCredentials = useCallback(
    async (email, password) => {
      setAuthLoading(true);
      setAuthError(null);
      setElderlyOverride(null);
      try {
        const tokens = await authApi.login(email.trim(), password);
        tokenStore.setTokens(tokens.access_token, tokens.refresh_token);
        const user = await authApi.me();
        setBackendOnline(true);
        setUserData({
          ...DEFAULT_USER_DATA,
          dob: null,
          age: null,
          conditions: [],
          medications: [],
          allergies: [],
          patientDbId: null,
          name: user.full_name,
          email: user.email,
          backendId: user.id,
        });
        const role = user.role || "patient";
        setUserRole(role);
        await Promise.all([syncPatients(), syncDoctors()]);
        if (role === "patient") {
          await syncPatientRecord(user.full_name);
        }
        setIsAuthenticated(true);
        return true;
      } catch (err) {
        setAuthError(err.message || "Invalid email or password.");
        return false;
      } finally {
        setAuthLoading(false);
      }
    },
    [syncPatients, syncDoctors, syncPatientRecord]
  );

  const logoutUser = useCallback(async () => {
    if (backendOnline) {
      await authApi.logout().catch(() => null);
    }
    tokenStore.clear();
    setElderlyOverride(null);
    setActiveAgent("symptom");
    setChatTypingByAgent({});
    setChatTaskStatusByAgent({});
    setLastRunByAgent({});
    setAgentStatus({
      symptom: "online",
      cardio: "online",
      pharma: "online",
      triage: "online",
      diet: "online",
      mental: "online",
    });
    setUserData(DEFAULT_USER_DATA);
    setIsAuthenticated(false);
    setUserRole("patient");
  }, [backendOnline]);

  const contextValue = {
    lang,
    setLang,
    T,
    isRTL,
    isAuthenticated,
    userRole,
    loginUser,
    loginWithCredentials,
    logoutUser,
    authLoading,
    authError,
    setAuthError,
    backendOnline,
    ollamaAvailable,
    userData,
    setUserData,
    localDoctors,
    setLocalDoctors,
    syncDoctors,
    localRecords,
    setLocalRecords,
    appointments,
    addAppointment,
    syncAppointments,
    localPatients,
    setLocalPatients,
    syncPatients,
    showSOS,
    setShowSOS,
    sosActivated,
    setSosActivated,
    sosCountdown,
    setSosCountdown,
    cancelSOS,
    sosLoading,
    sosSent,
    sosError,
    sosResult,
    caregiverEmail: caregiverEmailState,
    setCaregiverEmail,
    sendSOSAlert,
    activeAgent,
    setActiveAgent,
    agentStatus,
    setAgentStatus,
    messagesByAgent,
    chatsLoading,
    chatTypingByAgent,
    chatTaskStatusByAgent,
    lastRunByAgent,
    appendChatMessage,
    clearChatSession,
    sendCareAssistantMessage,
    syncChats,
    selSymptoms,
    setSelSymptoms,
    sidebarOpen,
    setSidebarOpen,
    elderlyMode,
    setElderlyMode,
    ageBasedElderly,
    elderlyOverride,
    toasts,
    notify,
    dismissToast,
  };

  return <AppContext.Provider value={contextValue}>{children}</AppContext.Provider>;
}
