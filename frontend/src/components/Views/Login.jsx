import React, { useContext, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Mic,
  ShieldCheck,
  Stethoscope,
  User,
  UserCog,
} from "lucide-react";
import { AppContext } from "../../context/AppContextDef";
import { COLORS } from "../../constants/theme";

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
  const tabRefs = useRef({});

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

  const roles = [
    {
      id: "patient",
      Icon: User,
      title: "Patient Portal",
      desc: "Track vitals, review lab records, run symptom intake, and send caregiver alerts.",
    },
    {
      id: "elderly_patient",
      Icon: Mic,
      title: "Elderly Patient Demo (Age 68)",
      desc: "Anita Sharma · Auto-enables persistent Voice Assistant mode from patient DOB.",
    },
    {
      id: "doctor",
      Icon: Stethoscope,
      title: "Clinician Portal",
      desc: "Monitor patient risk status, review case files, and issue prescriptions.",
    },
    {
      id: "admin",
      Icon: UserCog,
      title: "Operations & Admin",
      desc: "Manage clinicians, inspect system telemetry, and review failed alert deliveries.",
    },
  ];

  return (
    <div className="login-shell">
      {/* Left Architectural Brand Pane */}
      <div className="login-brand-pane">
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 40 }}>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 10,
                background: COLORS.P,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Activity size={20} color="#FFFFFF" />
            </div>
            <div>
              <div style={{ fontSize: 18, fontWeight: 700, letterSpacing: "-0.02em" }}>
                {T.appName} Clinical
              </div>
              <div style={{ fontSize: 12, color: "#9CC2B3" }}>
                Hybrid Care Coordination
              </div>
            </div>
          </div>

          <h1
            style={{
              fontSize: 34,
              fontWeight: 700,
              lineHeight: 1.2,
              letterSpacing: "-0.025em",
              marginBottom: 16,
              maxWidth: 420,
            }}
          >
            Privacy-first patient monitoring and triage.
          </h1>
          <p style={{ fontSize: 14.5, color: "#B8D3C8", lineHeight: 1.65, maxWidth: 420, marginBottom: 32 }}>
            Designed for elderly and chronically ill care coordination—combining local medical inference for sensitive patient data with automated caregiver escalation.
          </p>

          <div style={{ display: "flex", flexDirection: "column", gap: 14, maxWidth: 400 }}>
            {[
              {
                Icon: Lock,
                title: "PHI Boundary Enforcement",
                text: "Patient records and clinical analysis stay routed through local inference.",
              },
              {
                Icon: ShieldCheck,
                title: "Risk-Based Caregiver Alerts",
                text: "Threshold triggers and manual SOS dispatch notifications with delivery tracking.",
              },
            ].map((item) => (
              <div
                key={item.title}
                style={{
                  display: "flex",
                  gap: 12,
                  alignItems: "flex-start",
                  padding: "12px 14px",
                  borderRadius: 10,
                  background: "rgba(255, 255, 255, 0.05)",
                  border: "1px solid rgba(255, 255, 255, 0.1)",
                }}
              >
                <item.Icon size={17} color="#6EE7B7" style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: "#FFFFFF" }}>{item.title}</div>
                  <div style={{ fontSize: 12, color: "#A9C8BC", marginTop: 2, lineHeight: 1.45 }}>
                    {item.text}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div style={{ fontSize: 12, color: "#8FB2A4", marginTop: 32 }}>
          Educational &amp; research prototype — clinical decisions require a licensed physician.
        </div>
      </div>

      {/* Right Sign-In Pane */}
      <div className="login-form-pane">
        <div style={{ maxWidth: 500, width: "100%", margin: "0 auto" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 8, flexWrap: "wrap" }}>
            <h2 style={{ fontSize: 24, fontWeight: 700, color: "var(--text-primary)", letterSpacing: "-0.02em" }}>
              Sign in to workspace
            </h2>
            <span
              className="badge"
              style={{
                background: backendOnline ? "var(--success-bg)" : "var(--warning-bg)",
                color: backendOnline ? "var(--success)" : "var(--warning)",
                border: `1px solid ${backendOnline ? "var(--success-border)" : "var(--warning-border)"}`,
              }}
            >
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: "50%",
                  background: backendOnline ? "#10B981" : "#D97706",
                }}
              />
              {backendOnline ? "API Connected" : "Offline Demo Mode"}
            </span>
          </div>

          <p style={{ fontSize: 14, color: "var(--text-muted)", marginBottom: 22 }}>
            Choose a quick demo role to explore, or sign in with account credentials.
          </p>

          {/* Mode Tabs */}
          <div
            role="tablist"
            aria-label="Sign in method"
            style={{
              display: "inline-flex",
              background: "#E9EFEC",
              padding: 3,
              borderRadius: 8,
              marginBottom: 20,
            }}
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
                  style={{
                    border: "none",
                    borderRadius: 6,
                    padding: "7px 14px",
                    fontSize: 12.5,
                    fontWeight: 600,
                    cursor: "pointer",
                    background: selected ? "#FFFFFF" : "transparent",
                    color: selected ? "var(--text-primary)" : "var(--text-secondary)",
                    boxShadow: selected ? "var(--shadow-sm)" : "none",
                  }}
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
                marginBottom: 16,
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
              style={{ display: "flex", flexDirection: "column", gap: 12 }}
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
                        width: 44,
                        height: 44,
                        borderRadius: 10,
                        background: COLORS.PL,
                        color: COLORS.P,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                      }}
                    >
                      <RoleIcon size={20} />
                    </div>

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 15, fontWeight: 600, color: "var(--text-primary)", marginBottom: 2 }}>
                        {r.title}
                      </div>
                      <div style={{ fontSize: 12.5, color: "var(--text-muted)", lineHeight: 1.45 }}>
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
              className="card"
              style={{ padding: 22, display: "flex", flexDirection: "column", gap: 14 }}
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
    </div>
  );
}
