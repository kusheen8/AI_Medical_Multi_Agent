import React, { useContext, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  BellRing,
  CheckCircle2,
  Cpu,
  Database,
  Eye,
  EyeOff,
  FileText,
  HeartPulse,
  Lock,
  Mic,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  User,
  UserCog,
  Waves,
} from "lucide-react";
import { AppContext } from "../../context/AppContextDef";
import { AGENT_COLORS, COLORS } from "../../constants/theme";
import AgentIcon from "../Common/AgentIcon";

const ARCHITECTURE_STEPS = [
  {
    id: "privacy",
    step: "01",
    label: "PrivacyFilter",
    title: "De-identification before anything leaves your device",
    summary:
      "Patient identifiers—names, DOB, contact details, and record IDs—are stripped and validated by PrivacyFilter before any reasoning request reaches the cloud.",
    cloudPayload: {
      badge: "Groq Cloud Input (PHI Stripped)",
      items: [
        "Age bracket & generalized symptom cluster",
        "De-identified vitals delta (no patient ID)",
        "Request for structured clinical reasoning trace",
      ],
    },
    localPayload: {
      badge: "Local Vault (Retained On-Device)",
      items: [
        "Full patient profile, DOB & caregiver contacts",
        "Encrypted clinical notes & lab attachments",
        "Longitudinal vitals history & medication list",
      ],
    },
  },
  {
    id: "rag",
    step: "02",
    label: "Parallel RAG + Cloud",
    title: "Local hybrid retrieval runs concurrently with cloud reasoning",
    summary:
      "While Groq generates de-identified reasoning traces, RagRetriever executes local CPU ONNX embeddings (BAAI/bge-small-en-v1.5) and lexical matching over encrypted patient chunks.",
    cloudPayload: {
      badge: "GroqCoordinator (Async)",
      items: [
        "Produces structured diagnostic & triage checklist",
        "Zero access to MongoDB records or PDF uploads",
        "Returns abstract clinical reasoning instructions",
      ],
    },
    localPayload: {
      badge: "Local RagRetriever (CPU ONNX + Lexical)",
      items: [
        "Queries Fernet-encrypted medical_records & vitals",
        "Applies per-patient LRU+TTL cache for low latency",
        "Ranks top-k clinical snippets with source citations",
      ],
    },
  },
  {
    id: "medgemma",
    step: "03",
    label: "MedGemma + Alerts",
    title: "Local medical inference & automated caregiver escalation",
    summary:
      "Ollama + MedGemma 4B synthesizes the reasoning trace with full patient context locally, attaches source citations, and triggers PolicyEngine alerts if risk thresholds breach.",
    cloudPayload: {
      badge: "CaregiverNotifier (De-identified Dispatch)",
      items: [
        "Sends threshold or SOS alerts via SMTP / SMS / Push",
        "Protected by retries, backoff & circuit breakers",
        "Tracks delivery state & dead-letter recovery",
      ],
    },
    localPayload: {
      badge: "Ollama + MedGemma 4B (Local Inference)",
      items: [
        "Evaluates symptoms against actual patient history",
        "Generates patient-friendly guidance & source tags",
        "Logs auditable PHI access event in MongoDB",
      ],
    },
  },
];

const SPECIALIST_SHOWCASE = [
  {
    key: "symptom",
    name: "Symptom Intake",
    role: "General Triage",
    prompt: "I have had a persistent headache and mild dizziness since morning.",
    capability:
      "Collects symptom onset, severity, and vitals context to route multi-agent triage without red-flag blind spots.",
  },
  {
    key: "cardio",
    name: "Cardiology Guide",
    role: "Heart & BP",
    prompt: "My blood pressure read 142/90 today—how does that compare to my baseline?",
    capability:
      "Correlates blood pressure and heart rate trends against longitudinal vitals and cardiovascular history.",
  },
  {
    key: "pharma",
    name: "Medication Guide",
    role: "Prescriptions",
    prompt: "Can I take ibuprofen alongside my current blood pressure prescriptions?",
    capability:
      "Checks active medications, dosage timing, and potential drug interactions grounded in your medication record.",
  },
  {
    key: "triage",
    name: "Urgent Triage",
    role: "Risk Escalation",
    prompt: "Chest tightness with shortness of breath for 15 minutes.",
    capability:
      "Evaluates critical red flags via PolicyEngine and prepares immediate caregiver escalation or SOS dispatch.",
  },
  {
    key: "diet",
    name: "Nutrition Guide",
    role: "Diet & Hydration",
    prompt: "Suggest low-sodium meal adjustments for my hypertension.",
    capability:
      "Tailors hydration and dietary recommendations to chronic conditions, lab reports, and current prescriptions.",
  },
  {
    key: "mental",
    name: "Wellness Support",
    role: "Stress & Sleep",
    prompt: "I have been waking up twice a night and feeling fatigued.",
    capability:
      "Tracks sleep, fatigue, and stress patterns while surfacing gentle behavioral recovery guidance.",
  },
];

const WORKSPACE_HIGHLIGHTS = [
  {
    roleId: "patient",
    badge: "Patient Portal",
    title: "Daily vitals, records & specialist chat",
    points: [
      "Interactive HR, Blood Pressure & SpO₂ trend charts",
      "Persisted 6-agent clinical chat with local RAG citations",
      "One-tap Emergency SOS modal with caregiver notification",
    ],
    cta: "Open Patient Demo",
    Icon: HeartPulse,
  },
  {
    roleId: "doctor",
    badge: "Clinician Portal",
    title: "Cohort risk stratification & case review",
    points: [
      "Filter patients across Critical, Monitoring & Stable tiers",
      "Inspect longitudinal vitals, records & AI risk summaries",
      "Issue clinical updates and review active prescriptions",
    ],
    cta: "Open Clinician Demo",
    Icon: Stethoscope,
  },
  {
    roleId: "admin",
    badge: "Operations & Admin",
    title: "Telemetry, clinicians & alert reliability",
    points: [
      "Monitor MongoDB, Ollama & Groq dependency health",
      "Manage clinician directory and patient onboarding",
      "Audit failed alert deliveries & circuit-breaker states",
    ],
    cta: "Open Admin Demo",
    Icon: UserCog,
  },
];

export default function Login() {
  const {
    loginUser,
    loginWithCredentials,
    T,
    authLoading,
    authError,
    setAuthError,
    backendOnline,
  } = useContext(AppContext);
  const navigate = useNavigate();
  const [activeRole, setActiveRole] = useState(null);
  const [mode, setMode] = useState("demo"); // "demo" | "credentials"
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [activeStepId, setActiveStepId] = useState("privacy");
  const [activeAgentKey, setActiveAgentKey] = useState("symptom");
  const tabRefs = useRef({});
  const signInSectionRef = useRef(null);

  const handleDemoLogin = async (role) => {
    setActiveRole(role);
    await loginUser(role);
    navigate("/");
  };

  const handleCredentialSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setActiveRole("credentials");
    const ok = await loginWithCredentials(email, password);
    if (ok) navigate("/");
  };

  const scrollToSection = (id) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const focusSignIn = () => {
    signInSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    window.setTimeout(() => {
      tabRefs.current[mode]?.focus();
    }, 320);
  };

  const roles = [
    {
      id: "patient",
      Icon: User,
      title: "Patient Portal",
      desc: "Track vitals, review lab records, run symptom intake, and send caregiver alerts.",
      tag: "Standard UI",
    },
    {
      id: "elderly_patient",
      Icon: Mic,
      title: "Elderly Patient (Age 68)",
      desc: "Anita Sharma · Auto-enables persistent Voice Assistant mode based on patient age.",
      tag: "Voice First",
    },
    {
      id: "doctor",
      Icon: Stethoscope,
      title: "Clinician Portal",
      desc: "Monitor patient risk status, review case files, and issue prescriptions.",
      tag: "Clinician",
    },
    {
      id: "admin",
      Icon: UserCog,
      title: "Operations & Admin",
      desc: "Manage clinicians, inspect system telemetry, and review failed alert deliveries.",
      tag: "Admin",
    },
  ];

  const activeStep =
    ARCHITECTURE_STEPS.find((item) => item.id === activeStepId) || ARCHITECTURE_STEPS[0];
  const activeAgent =
    SPECIALIST_SHOWCASE.find((item) => item.key === activeAgentKey) || SPECIALIST_SHOWCASE[0];

  return (
    <div id="landing-top" className="landing-page">
      {/* Top Sticky Navigation */}
      <header className="landing-nav">
        <div className="landing-container landing-nav-inner">
          <a
            href="#landing-top"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection("landing-top");
            }}
            className="landing-brand"
          >
            <span className="landing-brand-mark" aria-hidden="true">
              <Activity size={19} color="#FFFFFF" />
            </span>
            <span>
              <span className="landing-brand-title">{T.appName} Clinical</span>
              <span className="landing-brand-sub">Hybrid Care Coordination</span>
            </span>
          </a>

          <nav className="landing-nav-links" aria-label="Landing sections">
            <a
              href="#architecture"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection("architecture");
              }}
            >
              PHI Architecture
            </a>
            <a
              href="#specialists"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection("specialists");
              }}
            >
              Care Specialists
            </a>
            <a
              href="#portals"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection("portals");
              }}
            >
              Portals
            </a>
          </nav>

          <div className="landing-nav-actions">
            <span
              className="badge landing-status-pill"
              style={{
                background: backendOnline ? "var(--success-bg)" : "var(--warning-bg)",
                color: backendOnline ? "var(--success)" : "var(--warning)",
                border: `1px solid ${backendOnline ? "var(--success-border)" : "var(--warning-border)"}`,
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: "50%",
                  background: backendOnline ? "#10B981" : "#D97706",
                }}
              />
              {backendOnline ? "API Connected" : "Offline Demo Mode"}
            </span>

            <button type="button" className="btn btn-primary" onClick={focusSignIn}>
              Access Portal
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </header>

      {/* Hero + Interactive Workspace Sign-In */}
      <section className="landing-hero">
        <div className="landing-hero-grid-bg" aria-hidden="true" />
        <div className="landing-container landing-hero-inner">
          {/* Left Editorial Pitch */}
          <div className="landing-hero-copy">
            <div className="landing-eyebrow">
              <Sparkles size={13} aria-hidden="true" />
              <span className="mono">HYBRID CLINICAL AI · MEDGEMMA 4B + GROQ</span>
            </div>

            <h1 className="landing-hero-title">
              Privacy-first patient monitoring &amp; multi-agent triage.
            </h1>

            <p className="landing-hero-subtitle">
              Built for elderly and chronically ill care coordination—combining on-device medical
              inference for sensitive patient data with real-time caregiver escalation.
            </p>

            <div className="landing-hero-ctas">
              <button
                type="button"
                className="btn btn-primary landing-cta-lg"
                disabled={authLoading}
                onClick={() => handleDemoLogin("patient")}
              >
                {authLoading && activeRole === "patient" ? (
                  <>
                    <span className="spinner spinner-sm" />
                    Launching Patient Demo...
                  </>
                ) : (
                  <>
                    Enter Patient Demo
                    <ArrowRight size={15} />
                  </>
                )}
              </button>

              <button
                type="button"
                className="btn btn-secondary landing-cta-lg"
                onClick={() => scrollToSection("architecture")}
              >
                Explore PHI Boundary
              </button>
            </div>

            <div className="landing-trust-grid">
              <div className="landing-trust-item">
                <div className="landing-trust-icon">
                  <Lock size={15} color={COLORS.P} />
                </div>
                <div>
                  <div className="landing-trust-label">Local PHI Inference</div>
                  <div className="landing-trust-desc">MedGemma 4B via Ollama</div>
                </div>
              </div>

              <div className="landing-trust-item">
                <div className="landing-trust-icon">
                  <Database size={15} color={COLORS.P} />
                </div>
                <div>
                  <div className="landing-trust-label">Encrypted Local RAG</div>
                  <div className="landing-trust-desc">CPU ONNX + Lexical Cache</div>
                </div>
              </div>

              <div className="landing-trust-item">
                <div className="landing-trust-icon">
                  <Waves size={15} color={COLORS.P} />
                </div>
                <div>
                  <div className="landing-trust-label">Elderly Voice Mode</div>
                  <div className="landing-trust-desc">Auto-enabled from DOB 65+</div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Interactive Sign-In Card */}
          <div id="portal-signin" ref={signInSectionRef} className="landing-signin-card card">
            <div className="landing-signin-accent" aria-hidden="true" />
            <div className="landing-signin-header">
              <div>
                <h2 style={{ fontSize: 22, fontWeight: 700, color: "var(--text-primary)", letterSpacing: "-0.02em" }}>
                  Sign in to workspace
                </h2>
                <p style={{ fontSize: 13.5, color: "var(--text-muted)", marginTop: 3 }}>
                  Choose a quick demo role to explore, or sign in with credentials.
                </p>
              </div>
            </div>

            {/* Mode Tabs */}
            <div
              role="tablist"
              aria-label="Sign in method"
              className="landing-tablist"
            >
              {[
                { id: "demo", label: "Quick Demo Access" },
                { id: "credentials", label: "Email & Password" },
              ].map((tab, idx, tabs) => {
                const selected = mode === tab.id;
                return (
                  <button
                    key={tab.id}
                    id={`login-tab-${tab.id}`}
                    ref={(el) => {
                      tabRefs.current[tab.id] = el;
                    }}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-controls={`login-panel-${tab.id}`}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => {
                      setMode(tab.id);
                      setAuthError(null);
                    }}
                    onKeyDown={(e) => {
                      let nextIdx = null;
                      if (e.key === "ArrowRight") nextIdx = (idx + 1) % tabs.length;
                      else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + tabs.length) % tabs.length;
                      else if (e.key === "Home") nextIdx = 0;
                      else if (e.key === "End") nextIdx = tabs.length - 1;
                      if (nextIdx !== null) {
                        e.preventDefault();
                        const nextTab = tabs[nextIdx];
                        setMode(nextTab.id);
                        setAuthError(null);
                        tabRefs.current[nextTab.id]?.focus();
                      }
                    }}
                    className={`landing-tab-btn${selected ? " active" : ""}`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {authError && (
              <div
                role="alert"
                style={{
                  background: "var(--danger-bg)",
                  border: "1px solid var(--danger-border)",
                  color: "var(--danger)",
                  borderRadius: 8,
                  padding: "10px 12px",
                  fontSize: 13,
                  marginBottom: 14,
                }}
              >
                {authError}
              </div>
            )}

            {mode === "demo" ? (
              <div
                id="login-panel-demo"
                role="tabpanel"
                aria-labelledby="login-tab-demo"
                style={{ display: "flex", flexDirection: "column", gap: 10 }}
              >
                {roles.map((r) => {
                  const isLoading = authLoading && activeRole === r.id;
                  const RoleIcon = r.Icon;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      className="login-role-card"
                      disabled={authLoading}
                      onClick={() => handleDemoLogin(r.id)}
                      style={{
                        opacity: authLoading && activeRole !== r.id ? 0.55 : 1,
                        borderColor: isLoading ? COLORS.P : undefined,
                      }}
                    >
                      <div
                        style={{
                          width: 42,
                          height: 42,
                          borderRadius: 10,
                          background: COLORS.PL,
                          color: COLORS.P,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                        }}
                      >
                        <RoleIcon size={19} />
                      </div>

                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 2 }}>
                          <span style={{ fontSize: 14.5, fontWeight: 600, color: "var(--text-primary)" }}>
                            {r.title}
                          </span>
                          <span
                            className="mono"
                            style={{
                              fontSize: 10.5,
                              fontWeight: 500,
                              padding: "2px 7px",
                              borderRadius: 999,
                              background: "var(--bg-subtle)",
                              color: "var(--text-secondary)",
                              border: "1px solid var(--border-default)",
                            }}
                          >
                            {r.tag}
                          </span>
                        </div>
                        <div style={{ fontSize: 12.5, color: "var(--text-muted)", lineHeight: 1.4 }}>
                          {r.desc}
                        </div>
                      </div>

                      <span className="login-role-arrow">
                        {isLoading ? (
                          <>
                            <span className="spinner spinner-sm" />
                            Signing in
                          </>
                        ) : (
                          <>
                            Enter
                            <ArrowRight size={14} />
                          </>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <form
                id="login-panel-credentials"
                role="tabpanel"
                aria-labelledby="login-tab-credentials"
                onSubmit={handleCredentialSubmit}
                style={{ display: "flex", flexDirection: "column", gap: 14 }}
              >
                <div>
                  <label className="field-label" htmlFor="login-email">Email Address</label>
                  <input
                    id="login-email"
                    type="email"
                    required
                    autoComplete="email"
                    className="field-input"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="patient@demo.com"
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="login-password">Password</label>
                  <div style={{ position: "relative" }}>
                    <input
                      id="login-password"
                      type={showPassword ? "text" : "password"}
                      required
                      autoComplete="current-password"
                      className="field-input"
                      style={{ paddingRight: 44 }}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      aria-pressed={showPassword}
                      className="btn-ghost"
                      style={{
                        position: "absolute",
                        right: 4,
                        top: "50%",
                        transform: "translateY(-50%)",
                        width: 36,
                        height: 36,
                        borderRadius: 6,
                        border: "none",
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        cursor: "pointer",
                        color: "var(--text-secondary)",
                      }}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
                <button type="submit" disabled={authLoading} className="btn btn-primary" style={{ padding: "11px 16px", marginTop: 4 }}>
                  {authLoading ? "Signing in..." : "Sign In"}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* Hybrid PHI Boundary Architecture Section */}
      <section id="architecture" className="landing-arch-band">
        <div className="landing-container">
          <div className="landing-section-head dark">
            <div>
              <div className="landing-section-eyebrow dark mono">
                PHI BOUNDARY ENFORCEMENT
              </div>
              <h2 className="landing-section-title dark">
                Sensitive records stay local. Cloud reasoning stays de-identified.
              </h2>
            </div>
            <p className="landing-section-desc dark">
              Explore the three-stage hybrid pipeline that pairs Groq cloud reasoning with local
              MedGemma 4B inference and encrypted CPU ONNX retrieval.
            </p>
          </div>

          <div className="landing-arch-grid">
            {/* Step Selector Column */}
            <div className="landing-arch-steps" role="tablist" aria-label="Architecture stages">
              {ARCHITECTURE_STEPS.map((item) => {
                const selected = item.id === activeStep.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveStepId(item.id)}
                    className={`landing-arch-step-btn${selected ? " active" : ""}`}
                  >
                    <span className="mono landing-arch-step-num">{item.step}</span>
                    <div style={{ minWidth: 0 }}>
                      <div className="landing-arch-step-label">{item.label}</div>
                      <div className="landing-arch-step-title">{item.title}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Live Stage Inspector */}
            <div className="landing-arch-inspector" role="tabpanel">
              <div className="landing-arch-inspector-top">
                <span className="mono landing-arch-stage-pill">
                  STAGE {activeStep.step} · {activeStep.label.toUpperCase()}
                </span>
                <p className="landing-arch-summary">{activeStep.summary}</p>
              </div>

              <div className="landing-boundary-split">
                <div className="landing-boundary-box cloud">
                  <div className="landing-boundary-box-head">
                    <Cpu size={16} color="#93C5FD" />
                    <span className="mono">{activeStep.cloudPayload.badge}</span>
                  </div>
                  <ul>
                    {activeStep.cloudPayload.items.map((line) => (
                      <li key={line}>
                        <CheckCircle2 size={14} color="#93C5FD" style={{ flexShrink: 0, marginTop: 2 }} />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="landing-boundary-box local">
                  <div className="landing-boundary-box-head">
                    <Lock size={16} color="#6EE7B7" />
                    <span className="mono">{activeStep.localPayload.badge}</span>
                  </div>
                  <ul>
                    {activeStep.localPayload.items.map((line) => (
                      <li key={line}>
                        <ShieldCheck size={14} color="#6EE7B7" style={{ flexShrink: 0, marginTop: 2 }} />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6 Care Specialists & Elderly Voice Companion */}
      <section id="specialists" className="landing-section">
        <div className="landing-container">
          <div className="landing-section-head">
            <div>
              <div className="landing-section-eyebrow mono">MULTI-AGENT CARE TEAM</div>
              <h2 className="landing-section-title">
                Six specialized care agents under one clinical workspace.
              </h2>
            </div>
            <p className="landing-section-desc">
              Select a specialist below to preview how conversations persist per thread and stay
              grounded in patient records.
            </p>
          </div>

          <div className="landing-specialists-layout">
            <div className="landing-agents-grid">
              {SPECIALIST_SHOWCASE.map((agent) => {
                const selected = agent.key === activeAgent.key;
                const color = AGENT_COLORS[agent.key] || COLORS.P;
                return (
                  <button
                    key={agent.key}
                    type="button"
                    onClick={() => setActiveAgentKey(agent.key)}
                    className={`landing-agent-card${selected ? " selected" : ""}`}
                    style={selected ? { borderColor: color } : undefined}
                  >
                    <div
                      className="landing-agent-icon"
                      style={{
                        background: `${color}15`,
                        color,
                      }}
                    >
                      <AgentIcon agentKey={agent.key} size={20} color={color} />
                    </div>
                    <div style={{ minWidth: 0, textAlign: "left" }}>
                      <div style={{ fontSize: 14.5, fontWeight: 600, color: "var(--text-primary)" }}>
                        {agent.name}
                      </div>
                      <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{agent.role}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="landing-agent-preview card">
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <div
                    className="landing-agent-icon"
                    style={{
                      background: `${AGENT_COLORS[activeAgent.key] || COLORS.P}15`,
                      color: AGENT_COLORS[activeAgent.key] || COLORS.P,
                    }}
                  >
                    <AgentIcon
                      agentKey={activeAgent.key}
                      size={20}
                      color={AGENT_COLORS[activeAgent.key] || COLORS.P}
                    />
                  </div>
                  <div>
                    <div style={{ fontSize: 16, fontWeight: 700, color: "var(--text-primary)" }}>
                      {activeAgent.name}
                    </div>
                    <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                      {activeAgent.role} · Local + Cloud Reasoning
                    </div>
                  </div>
                </div>
                <span className="badge" style={{ background: COLORS.PL, color: COLORS.P, border: "1px solid var(--brand-border)" }}>
                  RAG Grounded
                </span>
              </div>

              <div className="landing-prompt-bubble">
                <span className="mono" style={{ fontSize: 11, color: "var(--text-muted)", display: "block", marginBottom: 4 }}>
                  SAMPLE PATIENT PROMPT
                </span>
                &ldquo;{activeAgent.prompt}&rdquo;
              </div>

              <p style={{ fontSize: 13.5, color: "var(--text-secondary)", lineHeight: 1.6 }}>
                {activeAgent.capability}
              </p>

              <div style={{ marginTop: "auto", paddingTop: 6 }}>
                <button
                  type="button"
                  className="btn btn-soft"
                  disabled={authLoading}
                  onClick={() => handleDemoLogin("patient")}
                >
                  Open {activeAgent.name} in Patient Demo
                  <ArrowRight size={14} />
                </button>
              </div>
            </div>
          </div>

          {/* Elderly Voice Companion Spotlight */}
          <div className="landing-voice-banner">
            <div style={{ flex: 1, minWidth: 260 }}>
              <div className="landing-voice-pill">
                <Mic size={13} aria-hidden="true" />
                <span>ELDERLY VOICE CARE COMPANION · AUTO-ENABLED FOR AGE 65+</span>
              </div>
              <h3 style={{ fontSize: 22, fontWeight: 700, color: "var(--text-primary)", marginTop: 10, letterSpacing: "-0.02em" }}>
                Hands-free voice care designed for senior patients.
              </h3>
              <p style={{ fontSize: 14, color: "var(--text-secondary)", lineHeight: 1.6, marginTop: 6, maxWidth: 620 }}>
                When a patient&apos;s date of birth indicates age 65 or older, CareBridge automatically
                switches to an accessible Voice Companion interface for spoken vitals logging,
                medication readouts, medical record summaries, and instant voice SOS.
              </p>
              <div className="landing-voice-chips">
                <span className="mono">&ldquo;Log heart rate 76, BP 128 over 82&rdquo;</span>
                <span className="mono">&ldquo;Read my medications&rdquo;</span>
                <span className="mono">&ldquo;Emergency SOS&rdquo;</span>
              </div>
            </div>

            <div style={{ flexShrink: 0 }}>
              <button
                type="button"
                className="btn btn-primary landing-cta-lg"
                disabled={authLoading}
                onClick={() => handleDemoLogin("elderly_patient")}
              >
                <Mic size={15} />
                Try Anita Sharma (Age 68) Demo
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Role-Tailored Workspaces */}
      <section id="portals" className="landing-section landing-section-alt">
        <div className="landing-container">
          <div className="landing-section-head">
            <div>
              <div className="landing-section-eyebrow mono">ROLE-BASED ACCESS &amp; ALERTS</div>
              <h2 className="landing-section-title">
                Dedicated portals for patients, clinicians, and operations.
              </h2>
            </div>
            <p className="landing-section-desc">
              Every role signs in with JWT authentication, scoped RBAC permissions, and audit-logged
              clinical workflows.
            </p>
          </div>

          <div className="landing-portals-grid">
            {WORKSPACE_HIGHLIGHTS.map((card) => {
              const Icon = card.Icon;
              return (
                <div key={card.roleId} className="landing-portal-card card">
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                    <span className="badge" style={{ background: COLORS.PL, color: COLORS.P }}>
                      {card.badge}
                    </span>
                    <Icon size={18} color={COLORS.P} />
                  </div>

                  <h3 style={{ fontSize: 18, fontWeight: 700, color: "var(--text-primary)", letterSpacing: "-0.015em" }}>
                    {card.title}
                  </h3>

                  <ul className="landing-portal-list">
                    {card.points.map((pt) => (
                      <li key={pt}>
                        <CheckCircle2 size={15} color={COLORS.P} style={{ flexShrink: 0, marginTop: 2 }} />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>

                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ marginTop: "auto", width: "100%" }}
                    disabled={authLoading}
                    onClick={() => handleDemoLogin(card.roleId)}
                  >
                    {card.cta}
                    <ArrowRight size={14} />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Caregiver Alert Reliability Strip */}
          <div className="landing-alert-strip card">
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div className="landing-trust-icon" style={{ width: 40, height: 40 }}>
                <BellRing size={18} color={COLORS.P} />
              </div>
              <div>
                <div style={{ fontSize: 14.5, fontWeight: 700, color: "var(--text-primary)" }}>
                  Fault-Tolerant Caregiver Escalation
                </div>
                <div style={{ fontSize: 13, color: "var(--text-muted)" }}>
                  Threshold &amp; manual SOS alerts dispatch over Gmail SMTP, SendGrid, Twilio, or FCM with retry backoff and circuit-breaker tracking.
                </div>
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <span className="badge" style={{ background: "var(--bg-subtle)", color: "var(--text-secondary)", border: "1px solid var(--border-default)" }}>
                <FileText size={12} />
                Audit Logged
              </span>
              <span className="badge" style={{ background: "var(--bg-subtle)", color: "var(--text-secondary)", border: "1px solid var(--border-default)" }}>
                <ShieldCheck size={12} />
                Fernet Field Encryption
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="landing-footer">
        <div className="landing-container landing-footer-inner">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span className="landing-brand-mark" style={{ width: 30, height: 30 }} aria-hidden="true">
              <Activity size={15} color="#FFFFFF" />
            </span>
            <span style={{ fontSize: 13.5, fontWeight: 600, color: "var(--text-primary)" }}>
              {T.appName} Clinical
            </span>
          </div>

          <p style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
            Educational &amp; research prototype — clinical decisions require a licensed physician.
          </p>

          <button type="button" className="btn btn-ghost" onClick={focusSignIn}>
            Back to Sign In
          </button>
        </div>
      </footer>
    </div>
  );
}
