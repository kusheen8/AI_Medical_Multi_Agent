import React, { useState, useEffect, useCallback } from "react";
import { LANGS } from "../constants/i18n";
import { DOCTORS, RECORDS } from "../data/mockData";
import { authApi, patientsApi, alertsApi, healthApi, tokenStore, loginDemoAccount } from "../services/apiService";
import { AppContext } from "./AppContextDef";

const getLS = (key, def) => {
  try {
    const val = localStorage.getItem(key);
    return val ? JSON.parse(val) : def;
  } catch {
    return def;
  }
};

const setLS = (key, val) => {
  localStorage.setItem(key, JSON.stringify(val));
};

export function AppProvider({ children }) {
  const [lang, setLang] = useState("en");

  // Auth State
  const [isAuthenticated, setIsAuthenticated] = useState(() => getLS("auth_stat", false));
  const [userRole, setUserRole] = useState(() => getLS("auth_role", "patient"));
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState(null);
  // Whether we are connected to the real backend (false → offline/mock mode)
  const [backendOnline, setBackendOnline] = useState(false);

  // User Data State
  const [userData, setUserData] = useState(() => getLS("auth_user", {
    name: "Rohan Kumar",
    id: "#8821",
    email: "rohan.kumar@email.com",
    phone: "+91 9876543210",
    age: 32,
    bloodGroup: "O+",
    weight: "72kg",
    height: "178cm",
    patientDbId: null, // real MongoDB patient _id
  }));

  // App Master Data — starts from mock, gets overwritten by API data
  const [localDoctors, setLocalDoctors] = useState(() => getLS("data_docs", DOCTORS));
  const [localRecords, setLocalRecords] = useState(() => getLS("data_recs", RECORDS));
  const [localPatients, setLocalPatients] = useState(() => getLS("data_pats", [
    { name: "Rohan Kumar", id: "#8821", status: "Stable", lastVisit: "12 Apr 2026" },
    { name: "Anita Sharma", id: "#8822", status: "Critical", lastVisit: "10 Apr 2026" },
    { name: "Vikram Singh", id: "#8823", status: "Monitoring", lastVisit: "05 Apr 2026" },
  ]));

  // SOS State
  const [showSOS, setShowSOS] = useState(false);
  const [sosActivated, setSosActivated] = useState(false);
  const [sosCountdown, setSosCountdown] = useState(5);
  const [sosLoading, setSosLoading] = useState(false);
  const [sosSent, setSosSent] = useState(false);
  const [sosError, setSosError] = useState(null);
  const [sosResult, setSosResult] = useState(null);
  const [caregiverEmail, setCaregiverEmail] = useState(() => {
    try {
      return localStorage.getItem("caregiver_email") || "caregiver@hospital.org";
    } catch {
      return "caregiver@hospital.org";
    }
  });

  // Chat/AI State
  const [activeAgent, setActiveAgent] = useState("symptom");
  const [agentStatus, setAgentStatus] = useState({
    symptom: "online", cardio: "online", pharma: "online",
    triage: "online", diet: "online", mental: "online"
  });

  // Dashboard state
  const [selSymptoms, setSelSymptoms] = useState([]);

  // Sidebar Layout
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Persistence Effects
  useEffect(() => { setLS("auth_stat", isAuthenticated); }, [isAuthenticated]);
  useEffect(() => { setLS("auth_role", userRole); }, [userRole]);
  useEffect(() => { setLS("auth_user", userData); }, [userData]);
  useEffect(() => { setLS("data_docs", localDoctors); }, [localDoctors]);
  useEffect(() => { setLS("data_recs", localRecords); }, [localRecords]);
  useEffect(() => { setLS("data_pats", localPatients); }, [localPatients]);

  const T = LANGS[lang].t;
  const isRTL = LANGS[lang].rtl;

  // ── Fetch real patients list from backend ──────────────────────────────
  const syncPatients = useCallback(async () => {
    try {
      const result = await patientsApi.list(1, 50);
      if (result?.items?.length) {
        const mapped = result.items.map(p => ({
          name: p.full_name || p.name,
          id: p.id,
          status: p.risk_level || "Stable",
          lastVisit: p.updated_at ? new Date(p.updated_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—",
          dbId: p.id,
        }));
        setLocalPatients(mapped);
      }
    } catch {
      // Backend unreachable — keep mock data
    }
  }, []);

  // ── Look up patient record by name after login ──────────────────────────
  const syncPatientRecord = useCallback(async (userName) => {
    if (!userName) return null;
    try {
      const result = await patientsApi.list(1, 10, userName);
      if (result?.items?.length) {
        const match = result.items[0];
        setUserData(prev => ({ ...prev, patientDbId: match.id }));
        return match.id;
      } else {
        // If no match found by name, check if existing patientDbId is valid
        setUserData(prev => {
          if (prev.patientDbId) {
            patientsApi.get(prev.patientDbId).catch(err => {
              if (err.status === 404 || err.message?.toLowerCase().includes("not found")) {
                setUserData(p => ({ ...p, patientDbId: null }));
              }
            });
          }
          return prev;
        });
      }
    } catch {
      // Non-fatal
    }
    return null;
  }, []);

  // ── Rehydrate session on mount (if token in localStorage) ──────────────
  useEffect(() => {
    const token = tokenStore.getAccess();
    if (token && isAuthenticated) {
      authApi.me()
        .then(async user => {
          setBackendOnline(true);
          setUserData(prev => ({
            ...prev,
            name: user.full_name,
            email: user.email,
            backendId: user.id,
          }));
          await syncPatients();
          // Try to auto-link existing patient record
          await syncPatientRecord(user.full_name);
        })
        .catch(() => {
          // Token expired or backend down — keep local state
        });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Probe backend health on mount ───────────────────────────────────────
  useEffect(() => {
    healthApi.check()
      .then(() => setBackendOnline(true))
      .catch(() => setBackendOnline(false));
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

  const sendSOSAlert = useCallback(async (customEmail) => {
    setSosLoading(true);
    setSosError(null);

    const targetEmail = (customEmail || caregiverEmail || "caregiver@hospital.org").trim();
    if (targetEmail) {
      try {
        localStorage.setItem("caregiver_email", targetEmail);
      } catch {
        // Non-fatal
      }
    }

    // Resolving patient ID: prefer linked MongoDB _id, fallback to demo patient ObjectId
    const patientId = userData?.patientDbId || userData?.backendId || "507f1f77bcf86cd799439011";

    const payload = {
      patient_id: patientId,
      severity: "critical",
      trigger: `EMERGENCY SOS: Patient ${userData?.name || "Rohan Kumar"} pressed the SOS emergency alert button from portal`,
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
      console.warn("Backend alert dispatch failed, checking error:", err);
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
  }, [caregiverEmail, userData]);

  // Countdown timer when SOS is activated
  useEffect(() => {
    let timer = null;
    if (sosActivated && !sosSent && !sosLoading && sosCountdown > 0) {
      timer = setInterval(() => {
        setSosCountdown(prev => {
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

  // ── Login: tries real backend, falls back to local mode ───────────────
  const loginUser = useCallback(async (role) => {
    setAuthLoading(true);
    setAuthError(null);

    // Demo display names / IDs
    const DEMO_DISPLAY = {
      patient: { name: "Rohan Kumar", id: "#8821" },
      doctor:  { name: "Dr. Ayesha Kapoor", id: "DOC-001" },
      admin:   { name: "System Admin", id: "ADM-999" },
    };

    // Try real backend first
    const tokens = await loginDemoAccount(role);

    if (tokens) {
      // Backend is online — fetch real user profile
      try {
        const user = await authApi.me();
        setBackendOnline(true);
        setUserData(prev => ({
          ...prev,
          name: user.full_name,
          email: user.email,
          backendId: user.id,
        }));
        await syncPatients();
        // Auto-link existing patient record by name
        await syncPatientRecord(user.full_name);
      } catch {
        // Could not fetch profile; proceed anyway
        setUserData(prev => ({ ...prev, ...DEMO_DISPLAY[role] }));
      }
    } else {
      // Backend offline → local mock mode
      setBackendOnline(false);
      setUserData(prev => ({ ...prev, ...DEMO_DISPLAY[role] }));
    }

    setUserRole(role);
    setIsAuthenticated(true);
    setAuthLoading(false);
  }, [syncPatients, syncPatientRecord]);

  const logoutUser = useCallback(async () => {
    if (backendOnline) {
      await authApi.logout().catch(() => null);
    }
    tokenStore.clear();
    setIsAuthenticated(false);
    setBackendOnline(false);
    setUserRole("patient");
  }, [backendOnline]);

  const contextValue = {
    lang, setLang, T, isRTL,
    isAuthenticated, userRole, loginUser, logoutUser,
    authLoading, authError, backendOnline,
    userData, setUserData,
    localDoctors, setLocalDoctors,
    localRecords, setLocalRecords,
    localPatients, setLocalPatients,
    syncPatients,
    showSOS, setShowSOS, sosActivated, setSosActivated,
    sosCountdown, setSosCountdown, cancelSOS,
    sosLoading, sosSent, sosError, sosResult,
    caregiverEmail, setCaregiverEmail, sendSOSAlert,
    activeAgent, setActiveAgent, agentStatus, setAgentStatus,
    selSymptoms, setSelSymptoms,
    sidebarOpen, setSidebarOpen,
  };

  return (
    <AppContext.Provider value={contextValue}>
      {children}
    </AppContext.Provider>
  );
}
