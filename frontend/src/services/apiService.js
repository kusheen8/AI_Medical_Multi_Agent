/**
 * Central API service for the AI Medical Multi-Agent backend.
 *
 * Handles:
 *  - Base URL configuration from VITE_API_BASE_URL
 *  - JWT Bearer token attachment from localStorage
 *  - Automatic 401 → token-clear handling
 *  - Typed helpers for every backend route group
 */

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000";

const GET_DEDUP_TTL_MS = 1500;
const inFlightGets = new Map();
const recentGetCache = new Map();

function pruneRecentGetCache(now) {
  if (recentGetCache.size <= 50) return;
  for (const [key, entry] of recentGetCache.entries()) {
    if (now - entry.ts >= GET_DEDUP_TTL_MS) {
      recentGetCache.delete(key);
    }
  }
}

// ── Token Management ─────────────────────────────────────────────────────

export const tokenStore = {
  getAccess: () => localStorage.getItem("jwt_access"),
  getRefresh: () => localStorage.getItem("jwt_refresh"),
  setTokens: (access, refresh) => {
    localStorage.setItem("jwt_access", access);
    if (refresh) localStorage.setItem("jwt_refresh", refresh);
    recentGetCache.clear();
    inFlightGets.clear();
  },
  clear: () => {
    localStorage.removeItem("jwt_access");
    localStorage.removeItem("jwt_refresh");
    recentGetCache.clear();
    inFlightGets.clear();
  },
};

// ── Core Fetch Wrapper ───────────────────────────────────────────────────

async function apiFetch(path, options = {}) {
  const method = (options.method || "GET").toUpperCase();
  const isGet = method === "GET" && !options.signal && options.dedup !== false;
  const shouldUseTtl = isGet && !path.startsWith("/api/v1/analysis/");
  const token = tokenStore.getAccess();
  const cacheKey = `${token || "anon"}::${path}`;

  if (isGet) {
    if (shouldUseTtl) {
      const cached = recentGetCache.get(cacheKey);
      if (cached && Date.now() - cached.ts < GET_DEDUP_TTL_MS) {
        return cached.data;
      }
      if (cached) {
        recentGetCache.delete(cacheKey);
      }
    }
    if (inFlightGets.has(cacheKey)) {
      return inFlightGets.get(cacheKey);
    }
  } else {
    // Invalidate GET cache after mutations so subsequent reads see fresh data
    recentGetCache.clear();
  }

  const execute = async () => {
    const currentToken = tokenStore.getAccess();
    const headers = {
      "Content-Type": "application/json",
      ...(currentToken ? { Authorization: `Bearer ${currentToken}` } : {}),
      ...options.headers,
    };

    const res = await fetch(`${BASE_URL}${path}`, {
      ...options,
      method,
      headers,
    });

    // On 401, clear stale tokens
    if (res.status === 401) {
      tokenStore.clear();
    }

    // 204 No Content — return null
    if (res.status === 204) return null;

    const data = await res.json().catch(() => null);

    if (!res.ok) {
      const msg = data?.detail || `HTTP ${res.status}`;
      throw Object.assign(new Error(msg), { status: res.status, data });
    }

    if (shouldUseTtl) {
      const now = Date.now();
      recentGetCache.set(cacheKey, { data, ts: now });
      pruneRecentGetCache(now);
    }

    return data;
  };

  if (!isGet) {
    return execute();
  }

  const promise = execute().finally(() => {
    inFlightGets.delete(cacheKey);
  });
  inFlightGets.set(cacheKey, promise);
  return promise;
}

// ── Auth API ─────────────────────────────────────────────────────────────

export const authApi = {
  /**
   * Register a new demo user.
   * Returns UserResponse or throws on conflict (409).
   */
  register: (email, password, fullName, role) =>
    apiFetch("/api/v1/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, password, full_name: fullName, role }),
    }),

  /**
   * Login with email + password.
   * Returns TokenPair { access_token, refresh_token, expires_in }.
   */
  login: (email, password) =>
    apiFetch("/api/v1/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),

  /** Logout — revokes current access token. */
  logout: () =>
    apiFetch("/api/v1/auth/logout", { method: "POST" }).catch(() => null),

  /** Get current user profile. */
  me: () => apiFetch("/api/v1/auth/me"),
};

// ── Patients API ─────────────────────────────────────────────────────────

export const patientsApi = {
  list: (page = 1, pageSize = 50, name = null) => {
    const qs = new URLSearchParams({ page, page_size: pageSize });
    if (name) qs.set("name", name);
    return apiFetch(`/api/v1/patients?${qs}`);
  },
  get: (patientId) => apiFetch(`/api/v1/patients/${patientId}`),
  create: (data) =>
    apiFetch("/api/v1/patients", { method: "POST", body: JSON.stringify(data) }),
  update: (patientId, data) =>
    apiFetch(`/api/v1/patients/${patientId}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),
  delete: (patientId) =>
    apiFetch(`/api/v1/patients/${patientId}`, { method: "DELETE" }),
};

// ── Records API ──────────────────────────────────────────────────────────

export const recordsApi = {
  listForPatient: (patientId, page = 1, pageSize = 50) =>
    apiFetch(
      `/api/v1/patients/${patientId}/records?page=${page}&page_size=${pageSize}`
    ),
  get: (recordId) => apiFetch(`/api/v1/records/${recordId}`),
  create: (data) =>
    apiFetch("/api/v1/records", { method: "POST", body: JSON.stringify(data) }),
  update: (recordId, data) =>
    apiFetch(`/api/v1/records/${recordId}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),
};

// ── Vitals API ───────────────────────────────────────────────────────────

export const vitalsApi = {
  create: (data) =>
    apiFetch("/api/v1/vitals", { method: "POST", body: JSON.stringify(data) }),
  listByPatient: (patientId, page = 1, pageSize = 20) =>
    apiFetch(`/api/v1/patients/${patientId}/vitals?page=${page}&page_size=${pageSize}`),
};

// ── Doctors API ──────────────────────────────────────────────────────────

export const doctorsApi = {
  list: (page = 1, pageSize = 50, q = null) => {
    const qs = new URLSearchParams({ page, page_size: pageSize });
    if (q) qs.set("q", q);
    return apiFetch(`/api/v1/doctors?${qs}`);
  },
  create: (data) =>
    apiFetch("/api/v1/doctors", { method: "POST", body: JSON.stringify(data) }),
  delete: (doctorId) =>
    apiFetch(`/api/v1/doctors/${doctorId}`, { method: "DELETE" }),
};

// ── Appointments API ─────────────────────────────────────────────────────

export const appointmentsApi = {
  listAll: (page = 1, pageSize = 50) =>
    apiFetch(`/api/v1/appointments?page=${page}&page_size=${pageSize}`),
  listForPatient: (patientId, page = 1, pageSize = 50) =>
    apiFetch(`/api/v1/patients/${patientId}/appointments?page=${page}&page_size=${pageSize}`),
  create: (data) =>
    apiFetch("/api/v1/appointments", { method: "POST", body: JSON.stringify(data) }),
  update: (appointmentId, data) =>
    apiFetch(`/api/v1/appointments/${appointmentId}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),
  delete: (appointmentId) =>
    apiFetch(`/api/v1/appointments/${appointmentId}`, { method: "DELETE" }),
};

// ── Care Assistant Chats API ─────────────────────────────────────────────

export const chatsApi = {
  listForPatient: (patientId, agentKey = null, page = 1, pageSize = 100) => {
    const qs = new URLSearchParams({ page, page_size: pageSize });
    if (agentKey) qs.set("agent_key", agentKey);
    return apiFetch(`/api/v1/patients/${patientId}/chats?${qs}`);
  },
  listAllForPatient: async (patientId, agentKey = null) => {
    const first = await chatsApi.listForPatient(patientId, agentKey, 1, 100);
    const items = [...(first?.items || [])];
    const totalPages = first?.pages || 1;
    for (let page = 2; page <= totalPages; page += 1) {
      const next = await chatsApi.listForPatient(patientId, agentKey, page, 100);
      if (Array.isArray(next?.items)) {
        items.push(...next.items);
      }
    }
    return items;
  },
  create: (data) =>
    apiFetch("/api/v1/chats", { method: "POST", body: JSON.stringify(data) }),
  clearForPatient: (patientId, agentKey = null) => {
    const qs = new URLSearchParams();
    if (agentKey) qs.set("agent_key", agentKey);
    const suffix = qs.toString() ? `?${qs}` : "";
    return apiFetch(`/api/v1/patients/${patientId}/chats${suffix}`, {
      method: "DELETE",
    });
  },
};

// ── Analysis API ─────────────────────────────────────────────────────────

// ── PDF exports ──────────────────────────────────────────────────────────

async function refreshSession() {
  const refresh = tokenStore.getRefresh();
  if (!refresh) return false;
  const res = await fetch(`${BASE_URL}/api/v1/auth/refresh`, {
    method: "POST",
    headers: { Authorization: `Bearer ${refresh}` },
  });
  if (!res.ok) return false;
  const tokens = await res.json();
  tokenStore.setTokens(tokens.access_token, tokens.refresh_token);
  return true;
}

/** Renew the access token if it is about to expire, so the server can tell who is acting. */
export async function ensureFreshSession() {
  try {
    const payload = tokenStore.getAccess().split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    if (JSON.parse(atob(payload)).exp * 1000 - Date.now() > 60_000) return;
  } catch {
    // No readable token: try the refresh token below.
  }
  await refreshSession().catch(() => false);
}

export const exportsApi = {
  record: (recordId) => `/api/v1/exports/records/${recordId}`,
  patientSummary: (patientId) => `/api/v1/exports/patients/${patientId}`,
  analysis: (taskId) => `/api/v1/exports/analysis/${taskId}`,

  /** Returns { blob, filename } or throws with a message fit to show. */
  async fetchPdf(path) {
    await ensureFreshSession();
    let res;
    try {
      const token = tokenStore.getAccess();
      res = await fetch(`${BASE_URL}${path}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
    } catch {
      throw new Error("The server could not be reached.");
    }
    if (res.status === 401) throw new Error("Your session has expired. Sign out and sign in again.");
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      throw new Error(typeof data?.detail === "string" ? data.detail : `HTTP ${res.status}`);
    }
    const blob = await res.blob();
    if (blob.type !== "application/pdf") throw new Error("The server did not return a PDF.");
    const filename = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") || "")?.[1];
    return { blob, filename: filename || "Document.pdf" };
  },
};

export const analysisApi = {
  /**
   * Submit a symptom analysis task.
   * Returns { task_id, status, message }.
   */
  submitSymptoms: (patientId, symptoms, priority = 1, specialistFocus = null, language = "en") =>
    apiFetch("/api/v1/analyze/symptoms", {
      method: "POST",
      body: JSON.stringify({
        patient_id: patientId,
        symptoms,
        priority,
        language,
        ...(specialistFocus ? { specialist_focus: specialistFocus } : {}),
      }),
    }),

  /**
   * Submit a vitals trend analysis task.
   * Returns { task_id, status, message }.
   */
  submitVitals: (patientId, { question = null, specialistFocus = null, priority = 1, language = "en" } = {}) =>
    apiFetch("/api/v1/analyze/vitals", {
      method: "POST",
      body: JSON.stringify({
        patient_id: patientId,
        priority,
        language,
        ...(question ? { question } : {}),
        ...(specialistFocus ? { specialist_focus: specialistFocus } : {}),
      }),
    }),

  /**
   * Submit a history summarization task.
   * Returns { task_id, status, message }.
   */
  submitHistory: (patientId, dateRange = null, language = "en") =>
    apiFetch("/api/v1/analyze/history", {
      method: "POST",
      body: JSON.stringify({ patient_id: patientId, date_range: dateRange, language }),
    }),

  /** Poll task status. Returns TaskResponse. */
  getStatus: (taskId) => apiFetch(`/api/v1/analysis/${taskId}`),

  /**
   * Poll until task is completed, failed, or timeout.
   * Calls onProgress(taskDoc) each poll cycle.
   * Returns final task document or throws on timeout.
   *
   * @param {string} taskId
   * @param {object} opts
   * @param {function} [opts.onProgress]       - called each poll with the task doc
   * @param {number}   [opts.intervalMs]        - ms between polls (default 1500)
   * @param {number}   [opts.maxMs]             - hard upper timeout (default 180000)
   * @param {number}   [opts.ollamaTimeoutMs]   - give up on Ollama and throw so the
   *                                              caller falls back to Groq (default 10000)
   */
  pollUntilDone: async (
    taskId,
    {
      onProgress,
      intervalMs = 1500,
      maxMs = 180000,
      ollamaTimeoutMs = 60000,
      timeoutMessage,
    } = {}
  ) => {
    const start = Date.now();
    // Cap at ollamaTimeoutMs so an unresponsive local model fails fast.
    const effectiveMax = Math.min(maxMs, ollamaTimeoutMs);
    while (Date.now() - start < effectiveMax) {
      const task = await analysisApi.getStatus(taskId);
      if (onProgress) onProgress(task);
      if (task.status === "completed" || task.status === "failed" || task.status === "dead_letter") {
        return task;
      }
      await new Promise((r) => setTimeout(r, intervalMs));
    }
    throw new Error(
      timeoutMessage || `Local analysis timed out after ${effectiveMax / 1000}s.`
    );
  },
};

// ── Alerts API ───────────────────────────────────────────────────────────

export const alertsApi = {
  listForPatient: (patientId, page = 1, pageSize = 20) =>
    apiFetch(
      `/api/v1/patients/${patientId}/alerts?page=${page}&page_size=${pageSize}`
    ),
  get: (alertId) => apiFetch(`/api/v1/alerts/${alertId}`),
  listFailed: () => apiFetch("/api/v1/admin/alerts/failed"),
  create: (data) =>
    apiFetch("/api/v1/alerts", { method: "POST", body: JSON.stringify(data) }),
  acknowledge: (alertId, acknowledgedBy) =>
    apiFetch(`/api/v1/alerts/${alertId}/acknowledge`, {
      method: "PUT",
      body: JSON.stringify({ acknowledged_by: acknowledgedBy }),
    }),
  getDeliveryStatus: (alertId) =>
    apiFetch(`/api/v1/alerts/${alertId}/delivery-status`),
};

// ── Health & Metrics API ─────────────────────────────────────────────────

export const healthApi = {
  check: () => apiFetch("/api/v1/health"),
  dependencies: () => apiFetch("/api/v1/health/dependencies"),
  metricsSummary: () => apiFetch("/api/v1/metrics/summary"),
};

// ── Admin API ────────────────────────────────────────────────────────────

export const adminApi = {
  healthSummary: () => apiFetch("/api/v1/admin/health/summary"),
  listQueueTasks: () => apiFetch("/api/v1/admin/queue/tasks"),
};

// ── Demo Account Bootstrapper ─────────────────────────────────────────────

const DEMO_ACCOUNTS = {
  patient: {
    email: "patient@demo.com",
    password: "DemoPass1",
    full_name: "Rohan Kumar",
    role: "patient",
  },
  elderly_patient: {
    email: "elderly@demo.com",
    password: "DemoPass1",
    full_name: "Anita Sharma",
    role: "patient",
  },
  doctor: {
    email: "doctor@demo.com",
    password: "DemoPass1",
    full_name: "Dr. Ayesha Kapoor",
    role: "doctor",
  },
  admin: {
    email: "admin@demo.com",
    password: "DemoPass1",
    full_name: "System Admin",
    role: "admin",
  },
};

/**
 * Ensure demo account exists and log in.
 * Returns TokenPair on success, null on failure (backend unreachable).
 */
export async function loginDemoAccount(role) {
  const acct = DEMO_ACCOUNTS[role];
  if (!acct) return null;

  tokenStore.clear();

  try {
    // 1. Try login first to avoid 409 Conflict when demo account already exists
    try {
      const tokens = await authApi.login(acct.email, acct.password);
      tokenStore.setTokens(tokens.access_token, tokens.refresh_token);
      return tokens;
    } catch (err) {
      if (err.status !== 401 && err.status !== 404) throw err;
    }

    // 2. Account not registered yet — register once, then login
    try {
      await authApi.register(acct.email, acct.password, acct.full_name, acct.role);
    } catch (err) {
      if (err.status !== 409) throw err;
    }

    const tokens = await authApi.login(acct.email, acct.password);
    tokenStore.setTokens(tokens.access_token, tokens.refresh_token);
    return tokens;
  } catch (err) {
    console.warn("[apiService] Demo login failed — running in offline mode:", err.message);
    return null;
  }
}
