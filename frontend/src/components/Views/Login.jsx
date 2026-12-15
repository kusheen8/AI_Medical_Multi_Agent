import React, { useContext, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Activity,
  ArrowDown,
  ArrowRight,
  Eye,
  EyeOff,
  Mic,
  Stethoscope,
  User,
  UserCog,
} from "lucide-react";
import { AppContext } from "../../context/AppContextDef";
import { COLORS } from "../../constants/theme";
import Modal from "../Common/Modal";
import Reveal from "../Common/Reveal";
import IntelligenceCore from "../Graphics/IntelligenceCore";
import AgentConstellation from "../Graphics/AgentConstellation";
import AgentTeam from "../Graphics/AgentTeam";
import { FlowLines, Rings, Wave } from "../Graphics/Organic";
import useParallax from "../../utils/useParallax";

const SPECIALIST_PROMPTS = {
  symptom: "I have had a headache since this morning.",
  cardio: "How does today's blood pressure compare?",
  pharma: "Can I take ibuprofen with my prescriptions?",
  triage: "Chest tightness for 15 minutes.",
  diet: "Low-sodium meals for hypertension?",
  mental: "I keep waking up at night.",
};

const PORTALS = [
  { roleId: "patient", name: "Patient", line: "Vitals, records, care chat", Icon: User },
  { roleId: "doctor", name: "Clinician", line: "Risk tiers and case review", Icon: Stethoscope },
  { roleId: "admin", name: "Operations", line: "Health, alerts, directory", Icon: UserCog },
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
  const location = useLocation();
  const [activeRole, setActiveRole] = useState(null);
  const [mode, setMode] = useState("demo"); // "demo" | "credentials"
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [activeAgentKey, setActiveAgentKey] = useState("symptom");
  // The /login route (and protected-route redirects) open the sign-in panel directly.
  const [signInOpen, setSignInOpen] = useState(location.pathname === "/login");
  const tabRefs = useRef({});
  const homeRef = useRef(null);
  useParallax(homeRef);
  const [seenPath, setSeenPath] = useState(location.pathname);
  if (seenPath !== location.pathname) {
    setSeenPath(location.pathname);
    if (location.pathname === "/login") setSignInOpen(true);
  }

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

  const openSignIn = () => {
    setAuthError(null);
    setSignInOpen(true);
  };
  const spinner = (role) => authLoading && activeRole === role && <span className="spinner spinner-sm" />;

  return (
    <div id="landing-top" className="home" ref={homeRef}>
      <header className="home-nav">
        <a
          href="#landing-top"
          className="home-brand"
          onClick={(e) => {
            e.preventDefault();
            scrollToSection("landing-top");
          }}
        >
          <span className="home-mark" aria-hidden="true"><Activity size={17} /></span>
          {T.appName}
        </a>

        <nav aria-label="Landing sections">
          {[
            ["specialists", "Agents"],
            ["ai-team", "AI team"],
            ["portals", "Portals"],
          ].map(([id, label]) => (
            <a
              key={id}
              href={`#${id}`}
              onClick={(e) => {
                e.preventDefault();
                scrollToSection(id);
              }}
            >
              {label}
            </a>
          ))}
        </nav>

        <div className="home-actions">
          <span className={`home-status${backendOnline ? " on" : ""}`}>
            {backendOnline ? "Connected" : "Offline demo"}
          </span>
          <button type="button" className="btn btn-primary" onClick={openSignIn}>
            Sign in
          </button>
        </div>
      </header>

      <main>
        <section className="home-hero">
          <span className="home-blob one" aria-hidden="true" />
          <span className="home-blob two" aria-hidden="true" />
          <FlowLines />

          <div className="home-hero-art">
            <Rings />
            <IntelligenceCore />
            <span className="home-tag a" aria-hidden="true">Local inference</span>
            <span className="home-tag b" aria-hidden="true">Your records</span>
            <span className="home-tag c" aria-hidden="true">Caregiver alerts</span>
          </div>

          <div className="home-hero-copy">
            <h1>
              Intelligence,<br />
              <em>close to care.</em>
            </h1>
            <p>Multi-agent support for patients and the people who look after them.</p>
            <div className="home-ctas">
              <button type="button" className="btn btn-primary" disabled={authLoading} onClick={() => handleDemoLogin("patient")}>
                {spinner("patient")}
                Enter patient demo <ArrowRight size={15} />
              </button>
              <button type="button" className="btn btn-ghost" onClick={openSignIn}>
                Other roles
              </button>
            </div>
          </div>

          <button type="button" className="home-scroll" onClick={() => scrollToSection("specialists")} aria-label="Scroll to agents">
            <ArrowDown size={16} />
          </button>
        </section>

        <Reveal as="section" id="specialists" className="home-agents">
          <Wave tone="mint" edge="top" />
          <AgentConstellation
            label="Care specialists"
            agents={T.agents}
            selected={activeAgentKey}
            onSelect={setActiveAgentKey}
          />
          <div className="home-agent-panel" key={activeAgentKey} aria-live="polite">
            <span className="home-kicker">Six specialists · one pipeline</span>
            <h2>{T.agents[activeAgentKey].name}</h2>
            <p className="home-role">{T.agents[activeAgentKey].role}</p>
            <blockquote>&ldquo;{SPECIALIST_PROMPTS[activeAgentKey]}&rdquo;</blockquote>
            <button type="button" className="home-link" disabled={authLoading} onClick={() => handleDemoLogin("patient")}>
              Open in patient demo <ArrowRight size={15} />
            </button>
          </div>
        </Reveal>

        <Reveal as="section" id="ai-team" className="home-flow">
          <Wave tone="deep" edge="top" />
          <Wave tone="deep" edge="bottom" />
          <h2>
            Meet your<br />
            <em>medical AI team.</em>
          </h2>
          <p className="home-note">Specialized intelligence. Working together.</p>
          <AgentTeam />
        </Reveal>

        <Reveal as="section" className="home-voice">
          <Rings />
          <div className="home-wave" aria-hidden="true">
            {Array.from({ length: 36 }, (_, i) => (
              <span key={i} style={{ animationDelay: `${(i % 9) * -0.17}s`, height: `${22 + Math.abs(Math.sin(i * 0.55)) * 78}%` }} />
            ))}
          </div>
          <h2>Just say it.</h2>
          <p className="home-note">A voice-first view, switched on automatically at 65+.</p>
          <button type="button" className="btn btn-secondary" disabled={authLoading} onClick={() => handleDemoLogin("elderly_patient")}>
            {spinner("elderly_patient") || <Mic size={15} />}
            Try voice demo · Anita, 68
          </button>
        </Reveal>

        <Reveal as="section" id="portals" className="home-portals">
          {PORTALS.map(({ roleId, name, line, Icon }) => {
            const PortalIcon = Icon;
            return (
            <button key={roleId} type="button" className="home-portal" disabled={authLoading} onClick={() => handleDemoLogin(roleId)}>
              <span className="home-portal-art" aria-hidden="true"><PortalIcon size={26} /></span>
              <span className="home-portal-name">{name}</span>
              <span className="home-portal-line">{line}</span>
              <span className="home-portal-go" aria-hidden="true">{spinner(roleId) || <ArrowRight size={18} />}</span>
            </button>
            );
          })}
        </Reveal>
      </main>

      <footer className="home-footer">
        <Wave tone="deep" edge="top" />
        <span>{T.appName} Clinical</span>
        <span>Educational and research prototype. Clinical decisions require a licensed physician.</span>
      </footer>

      <Modal
        open={signInOpen}
        onClose={() => setSignInOpen(false)}
        title="Sign in to workspace"
        subtitle="Pick a demo role or use your credentials."
        maxWidth={480}
      >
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
      </Modal>
    </div>
  );
}
