import React, { useContext, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Activity,
  Bell,
  ChevronDown,
  ChevronRight,
  FileText,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Settings,
  Stethoscope,
  Users,
  X,
} from "lucide-react";
import { AppContext } from "../../context/AppContextDef";
import { AGENT_KEYS, AGENT_COLORS, COLORS } from "../../constants/theme";
import AgentIcon from "../Common/AgentIcon";

const NAV_ICONS = {
  dashboard: LayoutDashboard,
  chat: MessageSquare,
  doctors: Stethoscope,
  records: FileText,
  patients: Users,
  alerts: Bell,
  profile: Settings,
};

export default function Sidebar() {
  const {
    T,
    activeAgent,
    setActiveAgent,
    agentStatus,
    sidebarOpen,
    setSidebarOpen,
    userData,
    userRole,
    backendOnline,
    logoutUser,
  } = useContext(AppContext);
  const location = useLocation();
  const navigate = useNavigate();
  const [specialistsOpen, setSpecialistsOpen] = useState(false);

  useEffect(() => {
    if (!sidebarOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setSidebarOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [sidebarOpen, setSidebarOpen]);

  const routeMapPatient = {
    dashboard: "/",
    chat: "/chat",
    doctors: "/doctors",
    records: "/records",
    alerts: "/alerts",
  };
  const routeMapDoctor = {
    dashboard: "/",
    records: "/records",
    alerts: "/alerts",
    profile: "/profile",
  };
  const routeMapAdmin = {
    dashboard: "/",
    doctors: "/doctors",
    patients: "/patients",
    alerts: "/alerts",
    profile: "/profile",
  };

  let currentRouteMap = routeMapPatient;
  let navLabels = T.nav;

  if (userRole === "doctor") {
    currentRouteMap = routeMapDoctor;
    navLabels = {
      dashboard: "Clinician Workspace",
      records: "Patient Case Files",
      alerts: "Alert Center",
      profile: "Profile & Settings",
    };
  } else if (userRole === "admin") {
    currentRouteMap = routeMapAdmin;
    navLabels = {
      dashboard: "Operations Hub",
      doctors: "Manage Clinicians",
      patients: "Manage Patients",
      alerts: "Alert Center",
      profile: "Settings",
    };
  }

  const normalizedPath =
    location.pathname.length > 1
      ? location.pathname.replace(/\/+$/, "")
      : location.pathname;

  const currentTab =
    Object.keys(currentRouteMap).find((key) => currentRouteMap[key] === normalizedPath) ||
    null;

  const initials = (userData?.name || "U")
    .split(" ")
    .filter(Boolean)
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const handleLogout = async () => {
    setSidebarOpen(false);
    await logoutUser();
    navigate("/login");
  };

  return (
    <aside
      className={`sidebar${sidebarOpen ? " open" : ""}`}
      style={{
        width: 256,
        minWidth: 256,
        background: "var(--bg-surface)",
        borderRight: "1px solid var(--border-default)",
        display: "flex",
        flexDirection: "column",
        position: "sticky",
        top: 0,
        height: "100vh",
        flexShrink: 0,
      }}
    >
      {/* Brand */}
      <div style={{ padding: "14px 12px 14px 16px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
          <div
            style={{
              width: 34,
              height: 34,
              background: COLORS.P,
              borderRadius: 8,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <Activity size={18} color="#FFFFFF" />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: 15.5, color: "var(--text-primary)", letterSpacing: "-0.015em" }}>
              {T.appName}
            </div>
            <div style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 500 }}>
              {userRole === "patient"
                ? T.appSub
                : userRole === "doctor"
                ? "Clinician Portal"
                : "Admin Portal"}
            </div>
          </div>
        </div>
        <button
          type="button"
          className="sidebar-close-btn btn btn-ghost"
          aria-label="Close navigation"
          onClick={() => setSidebarOpen(false)}
        >
          <X size={20} />
        </button>
      </div>

      {/* Navigation */}
      <nav aria-label="Primary navigation" style={{ padding: "12px 10px", flex: 1, overflowY: "auto" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
          {Object.entries(navLabels).map(([id, label]) => {
            const isActive = currentTab === id;
            const Icon = NAV_ICONS[id] || LayoutDashboard;
            return (
              <button
                key={id}
                type="button"
                className={`nav-item${isActive ? " active" : ""}`}
                onClick={() => {
                  navigate(currentRouteMap[id]);
                  setSidebarOpen(false);
                }}
              >
                <Icon size={17} style={{ flexShrink: 0 }} />
                <span style={{ flex: 1 }}>{label}</span>
              </button>
            );
          })}
        </div>

        {userRole === "patient" && (
          <div style={{ marginTop: 14 }}>
            <button
              type="button"
              aria-expanded={specialistsOpen}
              onClick={() => setSpecialistsOpen((open) => !open)}
              className="btn-ghost"
              style={{
                width: "100%",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
                padding: "8px 10px",
                minHeight: 40,
                border: "none",
                borderRadius: "var(--radius-sm)",
                cursor: "pointer",
                fontSize: 10.5,
                fontWeight: 700,
                letterSpacing: "0.06em",
                color: "var(--text-muted)",
                textTransform: "uppercase",
              }}
            >
              <span>{T.agentsTitle} ({AGENT_KEYS.length})</span>
              {specialistsOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            </button>
            {specialistsOpen && (
              <div style={{ display: "flex", flexDirection: "column", gap: 2, marginTop: 4 }}>
                {AGENT_KEYS.map((key) => {
                  const ag = T.agents[key];
                  const isAct = activeAgent === key && location.pathname === "/chat";
                  const st = agentStatus[key];
                  const color = AGENT_COLORS[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      className="agent-nav-item"
                      onClick={() => {
                        setActiveAgent(key);
                        navigate("/chat");
                        setSidebarOpen(false);
                      }}
                      style={{
                        background: isAct ? `${color}12` : undefined,
                        borderColor: isAct ? `${color}40` : undefined,
                      }}
                    >
                      <div
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: 7,
                          background: `${color}15`,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                        }}
                      >
                        <AgentIcon agentKey={key} size={15} color={color} />
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: 12.5,
                            fontWeight: isAct ? 600 : 500,
                            color: "var(--text-primary)",
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                        >
                          {ag.name}
                        </div>
                        <div
                          style={{
                            fontSize: 11,
                            color: "var(--text-muted)",
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                        >
                          {ag.role}
                        </div>
                      </div>
                      <span
                        title={st === "processing" ? "Processing" : "Ready"}
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: "50%",
                          background: st === "processing" ? "#D97706" : color,
                          flexShrink: 0,
                        }}
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </nav>

      {/* Footer */}
      <div style={{ padding: "12px 14px 16px", borderTop: "1px solid var(--border-default)" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 7,
            marginBottom: 12,
            padding: "6px 10px",
            borderRadius: 8,
            background: backendOnline ? "var(--success-bg)" : "var(--warning-bg)",
            border: `1px solid ${backendOnline ? "var(--success-border)" : "var(--warning-border)"}`,
          }}
        >
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: "50%",
              background: backendOnline ? "#20B8AE" : "#D97706",
              flexShrink: 0,
            }}
          />
          <span
            style={{
              fontSize: 11.5,
              fontWeight: 600,
              color: backendOnline ? "var(--success)" : "var(--warning)",
            }}
          >
            {backendOnline ? "Backend Connected" : "Demo Mode (Offline)"}
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
          <button
            type="button"
            onClick={() => {
              navigate("/profile");
              setSidebarOpen(false);
            }}
            style={{
              width: 44,
              height: 44,
              minWidth: 44,
              minHeight: 44,
              padding: 0,
              borderRadius: "50%",
              border: "none",
              background: "transparent",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              flexShrink: 0,
            }}
            aria-label="Open profile"
          >
            <span
              style={{
                width: 34,
                height: 34,
                borderRadius: "50%",
                background: COLORS.PM,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#FFFFFF",
                fontSize: 12,
                fontWeight: 600,
              }}
            >
              {initials}
            </span>
          </button>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div
              style={{
                fontSize: 13,
                fontWeight: 600,
                color: "var(--text-primary)",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {userData.name}
            </div>
            <div
              className="mono"
              style={{
                fontSize: 11,
                color: "var(--text-muted)",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {userData.id}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="btn btn-secondary"
          style={{ width: "100%", padding: "8px 12px", fontSize: 12.5 }}
        >
          <LogOut size={14} />
          Sign Out
        </button>
      </div>
    </aside>
  );
}
