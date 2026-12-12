import React, { useContext } from "react";
import { Link, Routes, Route, useLocation, useNavigate } from "react-router-dom";
import { AlertCircle, ArrowLeft, Mic } from "lucide-react";
import { AppContext } from "../../context/AppContextDef";
import Sidebar from "./Sidebar";
import Header from "./Header";
import SOSModal from "./SOSModal";
import Dashboard from "../Views/Dashboard";
import VoiceAssistantView from "../Views/VoiceAssistantView";
import DoctorDashboard from "../Views/DoctorDashboard";
import AdminDashboard from "../Views/AdminDashboard";
import ChatArea from "../Views/ChatArea";
import DoctorsList from "../Views/DoctorsList";
import RecordsArea from "../Views/RecordsArea";
import Profile from "../Views/Profile";
import AlertsPanel from "../Views/AlertsPanel";

function NotFoundView({ pathname }) {
  return (
    <div
      className="card"
      style={{
        maxWidth: 480,
        margin: "48px auto",
        padding: "36px 28px",
        textAlign: "center",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 12,
      }}
    >
      <div
        style={{
          width: 48,
          height: 48,
          borderRadius: 12,
          background: "var(--warning-bg)",
          color: "var(--warning)",
          border: "1px solid var(--warning-border)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <AlertCircle size={22} />
      </div>
      <div
        className="mono"
        style={{
          fontSize: 12,
          fontWeight: 600,
          color: "var(--text-muted)",
          letterSpacing: "0.06em",
          textTransform: "uppercase",
        }}
      >
        404 · Page Not Found
      </div>
      <h2 style={{ fontSize: 20, fontWeight: 700, color: "var(--text-primary)" }}>
        We couldn&apos;t find that page
      </h2>
      <p style={{ fontSize: 13.5, color: "var(--text-muted)", lineHeight: 1.5 }}>
        The route{" "}
        <span className="mono" style={{ color: "var(--text-secondary)", fontWeight: 500 }}>
          {pathname}
        </span>{" "}
        does not exist or is not available for your current portal role.
      </p>
      <Link to="/" className="btn btn-primary" style={{ marginTop: 8 }}>
        <ArrowLeft size={15} />
        Back to Dashboard
      </Link>
    </div>
  );
}

export default function MainLayout() {
  const { isRTL, sidebarOpen, setSidebarOpen, userRole, elderlyMode } =
    useContext(AppContext);
  const location = useLocation();
  const navigate = useNavigate();

  let DashboardComponent = elderlyMode ? VoiceAssistantView : Dashboard;
  if (userRole === "doctor") DashboardComponent = DoctorDashboard;
  if (userRole === "admin") DashboardComponent = AdminDashboard;

  return (
    <div
      dir={isRTL ? "rtl" : "ltr"}
      style={{
        width: "100%",
        maxWidth: "100vw",
        overflowX: "hidden",
        background: "var(--bg-canvas)",
        minHeight: "100vh",
        display: "flex",
        position: "relative",
      }}
    >
      <SOSModal />
      {!elderlyMode && (
        <>
          <Sidebar />
          <div
            className={`overlay${sidebarOpen ? " open" : ""}`}
            onClick={() => setSidebarOpen(false)}
          />
        </>
      )}

      <main
        className="main-content"
        style={{
          flex: 1,
          width: "100%",
          overflow: "auto",
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <Header />

        <div className="page-body">
          {elderlyMode && location.pathname !== "/" && (
            <div style={{ marginBottom: 16 }}>
              <button
                type="button"
                className="btn btn-soft"
                onClick={() => navigate("/")}
              >
                <ArrowLeft size={15} />
                <Mic size={15} />
                Back to Voice Assistant
              </button>
            </div>
          )}

          <Routes location={location}>
            <Route path="/" element={<DashboardComponent />} />
            {userRole === "patient" && <Route path="/chat" element={<ChatArea />} />}
            {userRole === "patient" && <Route path="/doctors" element={<DoctorsList />} />}
            {userRole === "admin" && (
              <Route path="/doctors" element={<AdminDashboard viewMode="clinicians" />} />
            )}
            {(userRole === "patient" || userRole === "doctor") && (
              <Route path="/records" element={<RecordsArea />} />
            )}
            {userRole === "admin" && (
              <Route path="/patients" element={<AdminDashboard viewMode="patients" />} />
            )}
            <Route path="/alerts" element={<AlertsPanel />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="*" element={<NotFoundView pathname={location.pathname} />} />
          </Routes>
        </div>
      </main>
    </div>
  );
}
