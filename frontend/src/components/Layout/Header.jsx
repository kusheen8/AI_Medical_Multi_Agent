import React, { useContext, useState, useRef, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Check,
  ChevronDown,
  Globe,
  LayoutGrid,
  LogOut,
  Menu,
  Mic,
  Siren,
} from "lucide-react";
import { AppContext } from "../../context/AppContextDef";
import { LANGS } from "../../constants/i18n";
import { COLORS } from "../../constants/theme";

export default function Header() {
  const {
    lang,
    setLang,
    T,
    setShowSOS,
    sidebarOpen,
    setSidebarOpen,
    userData,
    userRole,
    elderlyMode,
    setElderlyMode,
    logoutUser,
  } = useContext(AppContext);
  const [langOpen, setLangOpen] = useState(false);
  const langRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (!langOpen) return;
    const handleClick = (e) => {
      if (langRef.current && !langRef.current.contains(e.target)) {
        setLangOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === "Escape") setLangOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [langOpen]);

  const dateOptions = { weekday: "short", year: "numeric", month: "short", day: "numeric" };
  const todayStr = new Date().toLocaleDateString(lang === "en" ? "en-US" : lang, dateOptions);

  const routeTitles = {
    "/":
      userRole === "admin"
        ? "Operations Hub"
        : userRole === "doctor"
        ? "Clinician Workspace"
        : elderlyMode
        ? "Voice Care Assistant"
        : T.nav.dashboard,
    "/chat": T.nav.chat,
    "/doctors": userRole === "admin" ? "Manage Clinicians" : T.nav.doctors,
    "/patients": "Manage Patients",
    "/records": userRole === "doctor" ? "Patient Case Files" : T.nav.records,
    "/alerts": T.nav.alerts || "Alert Center",
    "/profile": "Profile & Settings",
  };
  const title = routeTitles[location.pathname] || "Profile & Settings";

  const initials = (userData?.name || "U")
    .split(" ")
    .filter(Boolean)
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <header
      className="app-header"
      style={{
        background: "var(--bg-surface)",
        borderBottom: "1px solid var(--border-default)",
        padding: "12px 24px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        position: "sticky",
        top: 0,
        zIndex: 50,
        gap: 12,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
        {!elderlyMode && (
          <button
            type="button"
            className="menu-toggle btn btn-secondary"
            aria-label={sidebarOpen ? "Close navigation" : "Open navigation"}
            onClick={() => setSidebarOpen(!sidebarOpen)}
            style={{ width: 36, height: 36, padding: 0 }}
          >
            <Menu size={18} />
          </button>
        )}
        <div style={{ minWidth: 0 }}>
          <h1
            style={{
              fontWeight: 700,
              fontSize: 18,
              color: "var(--text-primary)",
              letterSpacing: "-0.015em",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {title}
          </h1>
          <p className="app-header-date" style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
            {todayStr}
          </p>
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        {userRole === "patient" && (
          <>
            <button
              type="button"
              className={`btn ${elderlyMode ? "btn-secondary" : "btn-soft"}`}
              onClick={() => {
                const next = !elderlyMode;
                setElderlyMode(next);
                if (next) navigate("/");
              }}
              title={elderlyMode ? "Switch to standard portal view" : "Switch to Elderly Voice Mode"}
              style={{ padding: "8px 12px" }}
            >
              {elderlyMode ? <LayoutGrid size={15} /> : <Mic size={15} />}
              <span className="hide-mobile">
                {elderlyMode ? "Standard View" : "Voice Mode"}
              </span>
            </button>

            <button
              type="button"
              className="btn btn-danger sos-pulse"
              onClick={() => setShowSOS(true)}
              aria-label="Open Emergency SOS"
              style={{ borderRadius: 999, padding: "8px 14px" }}
            >
              <Siren size={15} />
              <span className="hide-mobile">Emergency SOS</span>
            </button>
          </>
        )}

        <div ref={langRef} style={{ position: "relative" }}>
          <button
            type="button"
            className="btn btn-secondary"
            aria-expanded={langOpen}
            aria-haspopup="menu"
            onClick={() => setLangOpen((o) => !o)}
            style={{ padding: "8px 10px", gap: 6 }}
          >
            <Globe size={15} color="var(--text-secondary)" />
            <span className="tabular-nums" style={{ fontSize: 12 }}>
              {LANGS[lang].short}
            </span>
            <ChevronDown size={13} color="var(--text-muted)" />
          </button>

          {langOpen && (
            <div className="langmenu" role="menu">
              {Object.values(LANGS).map((l) => {
                const active = lang === l.code;
                return (
                  <button
                    key={l.code}
                    type="button"
                    role="menuitemradio"
                    aria-checked={active}
                    className={`lang-opt${active ? " active" : ""}`}
                    onClick={() => {
                      setLang(l.code);
                      setLangOpen(false);
                    }}
                  >
                    <span
                      className="mono"
                      style={{
                        fontSize: 11,
                        fontWeight: 600,
                        padding: "2px 6px",
                        borderRadius: 4,
                        background: active ? "var(--brand)" : "#E9EFEC",
                        color: active ? "#FFFFFF" : "var(--text-secondary)",
                      }}
                    >
                      {l.short}
                    </span>
                    <span style={{ flex: 1 }}>{l.label}</span>
                    {active && <Check size={14} color={COLORS.P} />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => navigate("/profile")}
          aria-label="Open profile and settings"
          title={userData?.name || "Profile"}
          style={{
            width: 34,
            height: 34,
            background: COLORS.P,
            borderRadius: "50%",
            border: "none",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#FFFFFF",
            fontSize: 12,
            fontWeight: 600,
            cursor: "pointer",
            flexShrink: 0,
          }}
        >
          {initials}
        </button>

        {elderlyMode && (
          <button
            type="button"
            className="btn btn-secondary"
            aria-label="Sign out"
            onClick={async () => {
              await logoutUser();
              navigate("/login");
            }}
            style={{ padding: "8px 10px" }}
          >
            <LogOut size={15} />
          </button>
        )}
      </div>
    </header>
  );
}
