import React, { useContext, useState, useEffect } from "react";
import { AppContext } from "../../context/AppContext";

export default function SOSModal() {
  const {
    showSOS,
    cancelSOS,
    sosActivated,
    setSosActivated,
    sosCountdown,
    sosLoading,
    sosSent,
    sosError,
    sosResult,
    caregiverEmail,
    setCaregiverEmail,
    sendSOSAlert,
    userData,
    backendOnline,
    T,
  } = useContext(AppContext);

  const [inputEmail, setInputEmail] = useState("");

  // Sync caregiver email on open
  useEffect(() => {
    if (showSOS) {
      setInputEmail(caregiverEmail || userData?.email || "caregiver@hospital.org");
    }
  }, [showSOS, caregiverEmail, userData]);

  if (!showSOS) return null;

  const handleConfirm = () => {
    const trimmed = inputEmail.trim() || "caregiver@hospital.org";
    setCaregiverEmail(trimmed);
    setSosActivated(true);
  };

  const handleInstantSend = () => {
    const trimmed = inputEmail.trim() || "caregiver@hospital.org";
    setCaregiverEmail(trimmed);
    sendSOSAlert(trimmed);
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(15, 23, 42, 0.78)",
        backdropFilter: "blur(4px)",
        zIndex: 1000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
      }}
    >
      <div
        style={{
          background: "#FFFFFF",
          borderRadius: 24,
          padding: "32px 28px",
          maxWidth: 460,
          width: "100%",
          textAlign: "center",
          border: sosActivated ? "3px solid #DC2626" : "1.5px solid #E2E8F0",
          boxShadow: sosActivated
            ? "0 20px 40px -10px rgba(220, 38, 38, 0.35)"
            : "0 20px 25px -5px rgba(0, 0, 0, 0.1)",
          position: "relative",
          animation: "fadeIn .2s ease-out",
        }}
      >
        {/* Top Dismiss Button */}
        <button
          onClick={cancelSOS}
          style={{
            position: "absolute",
            top: 16,
            right: 16,
            background: "transparent",
            border: "none",
            color: "#94A3B8",
            fontSize: 20,
            cursor: "pointer",
            width: 32,
            height: 32,
            borderRadius: "50%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
          title="Close modal"
        >
          ✕
        </button>

        {/* ── State 1: Pre-Confirmation ── */}
        {!sosActivated && !sosSent && (
          <>
            <div
              style={{
                width: 80,
                height: 80,
                background: "#FEF2F2",
                borderRadius: "50%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                margin: "0 auto 18px",
                fontSize: 38,
                border: "2px solid #FCA5A5",
              }}
            >
              🚨
            </div>

            <h2
              style={{
                fontFamily: "'Playfair Display',serif",
                fontSize: 24,
                color: "#DC2626",
                marginBottom: 8,
                fontWeight: 700,
              }}
            >
              {T.sosTitle || "EMERGENCY SOS"}
            </h2>

            <p
              style={{
                fontSize: 13,
                color: "#64748B",
                fontFamily: "'DM Sans',sans-serif",
                marginBottom: 20,
                lineHeight: 1.6,
              }}
            >
              This will dispatch an urgent medical alert with de-identified patient
              telemetry to your designated caregiver and emergency channels.
            </p>

            {/* Caregiver Email Input */}
            <div
              style={{
                textAlign: "left",
                background: "#F8FAFC",
                border: "1px solid #E2E8F0",
                borderRadius: 14,
                padding: "14px 16px",
                marginBottom: 20,
              }}
            >
              <label
                style={{
                  display: "block",
                  fontSize: 11,
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.5px",
                  color: "#475569",
                  marginBottom: 6,
                  fontFamily: "'DM Sans',sans-serif",
                }}
              >
                Caregiver Alert Recipient (Email)
              </label>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ fontSize: 16 }}>📧</span>
                <input
                  type="email"
                  value={inputEmail}
                  onChange={(e) => setInputEmail(e.target.value)}
                  placeholder="caregiver@hospital.org"
                  style={{
                    flex: 1,
                    border: "1px solid #CBD5E1",
                    borderRadius: 8,
                    padding: "8px 12px",
                    fontSize: 13,
                    fontFamily: "'DM Sans',sans-serif",
                    color: "#0F172A",
                    outline: "none",
                  }}
                />
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: "#64748B",
                  marginTop: 6,
                  display: "flex",
                  alignItems: "center",
                  gap: 4,
                }}
              >
                <span>⚡</span>
                <span>Powered by Gmail SMTP (Google App Passwords / Nodemailer)</span>
              </div>
            </div>

            {/* Confirm & Cancel Buttons */}
            <button
              className="hbtn"
              onClick={handleConfirm}
              style={{
                width: "100%",
                padding: "14px",
                borderRadius: 14,
                background: "#DC2626",
                color: "#FFFFFF",
                border: "none",
                fontSize: 15,
                fontWeight: 700,
                fontFamily: "'DM Sans',sans-serif",
                marginBottom: 10,
                letterSpacing: ".5px",
                cursor: "pointer",
                boxShadow: "0 4px 12px rgba(220, 38, 38, 0.3)",
              }}
            >
              🚨 {T.sosConfirm || "CONFIRM EMERGENCY SOS"}
            </button>

            <button
              className="hbtn"
              onClick={cancelSOS}
              style={{
                width: "100%",
                padding: "11px",
                borderRadius: 14,
                background: "transparent",
                color: "#64748B",
                border: "1px solid #E2E8F0",
                fontSize: 13,
                fontFamily: "'DM Sans',sans-serif",
                cursor: "pointer",
              }}
            >
              {T.sosCancel || "Cancel"}
            </button>
          </>
        )}

        {/* ── State 2: Countdown or Sending ── */}
        {sosActivated && !sosSent && (
          <>
            <div
              className="sos-ring"
              style={{
                width: 90,
                height: 90,
                background: "#DC2626",
                borderRadius: "50%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                margin: "0 auto 18px",
                fontSize: 38,
                animation:
                  "sosPulse 1.2s ease-in-out infinite, sosRing 1.5s ease-in-out infinite",
              }}
            >
              🚨
            </div>

            <h2
              style={{
                fontFamily: "'Playfair Display',serif",
                fontSize: 22,
                color: "#DC2626",
                marginBottom: 8,
                fontWeight: 700,
              }}
            >
              SOS ACTIVATED
            </h2>

            {sosLoading ? (
              <div style={{ margin: "24px 0" }}>
                <div
                  style={{
                    fontSize: 14,
                    color: "#DC2626",
                    fontWeight: 600,
                    marginBottom: 8,
                  }}
                >
                  ⚡ Connecting to Gmail SMTP & Nodemailer Pipeline...
                </div>
                <p style={{ fontSize: 12, color: "#64748B" }}>
                  Dispatching real-time email to {inputEmail}...
                </p>
              </div>
            ) : (
              <>
                <p
                  style={{
                    fontSize: 13,
                    color: "#475569",
                    fontFamily: "'DM Sans',sans-serif",
                    marginBottom: 4,
                  }}
                >
                  Dispatching emergency notification to <strong>{inputEmail}</strong> in:
                </p>
                <div
                  style={{
                    fontSize: 64,
                    fontFamily: "'Playfair Display',serif",
                    color: "#DC2626",
                    margin: "12px 0 16px",
                    fontWeight: 700,
                    lineHeight: 1,
                  }}
                >
                  {sosCountdown}
                </div>

                <div style={{ display: "flex", gap: 10, marginBottom: 16 }}>
                  <button
                    onClick={handleInstantSend}
                    className="hbtn"
                    style={{
                      flex: 1,
                      padding: "11px",
                      borderRadius: 12,
                      background: "#DC2626",
                      color: "#fff",
                      border: "none",
                      fontSize: 13,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    ⚡ Send Immediately
                  </button>
                  <button
                    onClick={cancelSOS}
                    className="hbtn"
                    style={{
                      flex: 1,
                      padding: "11px",
                      borderRadius: 12,
                      background: "#F1F5F9",
                      color: "#475569",
                      border: "1px solid #CBD5E1",
                      fontSize: 13,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    Cancel Alert
                  </button>
                </div>
              </>
            )}

            {sosError && (
              <div
                style={{
                  background: "#FEF2F2",
                  border: "1px solid #FCA5A5",
                  borderRadius: 10,
                  padding: "10px 14px",
                  color: "#991B1B",
                  fontSize: 12,
                  marginBottom: 14,
                  textAlign: "left",
                }}
              >
                ⚠️ Delivery error: {sosError}
              </div>
            )}
          </>
        )}

        {/* ── State 3: Dispatched & Delivered ── */}
        {sosSent && (
          <>
            <div
              style={{
                width: 76,
                height: 76,
                background: "#ECFDF5",
                borderRadius: "50%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                margin: "0 auto 16px",
                fontSize: 34,
                border: "2px solid #A7F3D0",
                color: "#059669",
              }}
            >
              ✓
            </div>

            <h2
              style={{
                fontFamily: "'Playfair Display',serif",
                fontSize: 22,
                color: "#059669",
                marginBottom: 6,
                fontWeight: 700,
              }}
            >
              SOS ALERT DISPATCHED
            </h2>

            <p
              style={{
                fontSize: 13,
                color: "#475569",
                marginBottom: 18,
                lineHeight: 1.5,
              }}
            >
              Caregiver email alert has been transmitted via Google App Passwords
              SMTP.
            </p>

            {/* Receipt Summary Card */}
            <div
              style={{
                background: "#F8FAFC",
                border: "1px solid #E2E8F0",
                borderRadius: 14,
                padding: "14px 16px",
                textAlign: "left",
                fontSize: 12,
                color: "#334155",
                marginBottom: 20,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                <span style={{ color: "#64748B", fontWeight: 600 }}>Recipient:</span>
                <span style={{ fontWeight: 600 }}>{inputEmail}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                <span style={{ color: "#64748B", fontWeight: 600 }}>Channel:</span>
                <span>📧 Email (Gmail SMTP / Nodemailer)</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                <span style={{ color: "#64748B", fontWeight: 600 }}>Severity:</span>
                <span style={{ color: "#DC2626", fontWeight: 700 }}>CRITICAL</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "#64748B", fontWeight: 600 }}>Alert ID:</span>
                <code style={{ fontSize: 11, background: "#E2E8F0", padding: "1px 6px", borderRadius: 4 }}>
                  {sosResult?.id || "N/A"}
                </code>
              </div>
              {!backendOnline && (
                <div style={{ marginTop: 10, fontSize: 11, color: "#D97706", fontWeight: 600 }}>
                  ℹ️ Local Simulation (Backend currently offline)
                </div>
              )}
            </div>

            {/* Quick Emergency Hotlines */}
            <div style={{ display: "flex", gap: 8, marginBottom: 18 }}>
              {[
                { l: "📞 108 Ambulance", c: "#DC2626" },
                { l: "👮 100 Police", c: "#2563EB" },
                { l: "🏥 Nearest ER", c: "#059669" },
              ].map((x) => (
                <div
                  key={x.l}
                  style={{
                    flex: 1,
                    padding: "10px 4px",
                    background: x.c + "12",
                    border: `1px solid ${x.c}30`,
                    borderRadius: 10,
                    fontSize: 10.5,
                    color: x.c,
                    fontFamily: "'DM Sans',sans-serif",
                    fontWeight: 600,
                    textAlign: "center",
                  }}
                >
                  {x.l}
                </div>
              ))}
            </div>

            <button
              onClick={cancelSOS}
              className="hbtn"
              style={{
                width: "100%",
                padding: "12px",
                borderRadius: 12,
                background: "#059669",
                color: "#FFFFFF",
                border: "none",
                fontSize: 13,
                fontFamily: "'DM Sans',sans-serif",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Dismiss
            </button>
          </>
        )}
      </div>
    </div>
  );
}
