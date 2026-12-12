import React, { useContext, useEffect, useRef, useState } from "react";
import { CheckCircle2, Mail, MapPin, Phone, Send, Siren, ShieldAlert } from "lucide-react";
import { AppContext } from "../../context/AppContextDef";
import Modal from "../Common/Modal";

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

  const [draftEmail, setDraftEmail] = useState(null);
  const inputEmail = draftEmail ?? (caregiverEmail || userData?.email || "caregiver@hospital.org");
  const cancelCountdownBtnRef = useRef(null);
  const doneBtnRef = useRef(null);

  useEffect(() => {
    if (!showSOS) return;
    if (sosSent && doneBtnRef.current) {
      doneBtnRef.current.focus();
    } else if (sosActivated && !sosSent && !sosLoading && cancelCountdownBtnRef.current) {
      cancelCountdownBtnRef.current.focus();
    }
  }, [showSOS, sosActivated, sosSent, sosLoading]);

  const handleClose = () => {
    if (sosLoading) return;
    setDraftEmail(null);
    cancelSOS();
  };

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
    <Modal
      open={showSOS}
      onClose={handleClose}
      maxWidth={450}
      borderColor={sosActivated ? "var(--danger)" : undefined}
      title={
        !sosActivated && !sosSent
          ? T.sosTitle || "Emergency SOS"
          : sosSent
          ? "Emergency Alert Dispatched"
          : "SOS Countdown Active"
      }
    >
      {/* State 1: Pre-Confirmation */}
      {!sosActivated && !sosSent && (
        <div>
          <div style={{ display: "flex", gap: 14, alignItems: "flex-start", marginBottom: 18 }}>
            <div
              style={{
                width: 48,
                height: 48,
                background: "var(--danger-bg)",
                border: "1px solid var(--danger-border)",
                borderRadius: 12,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "var(--danger)",
                flexShrink: 0,
              }}
            >
              <Siren size={24} />
            </div>
            <p style={{ fontSize: 13.5, color: "var(--text-secondary)", lineHeight: 1.55 }}>
              This dispatches an urgent de-identified medical alert to your designated caregiver and emergency notification channels.
            </p>
          </div>

          <div
            style={{
              background: "var(--bg-subtle)",
              border: "1px solid var(--border-default)",
              borderRadius: 10,
              padding: "14px 16px",
              marginBottom: 18,
            }}
          >
            <label className="field-label" htmlFor="sos-caregiver-email">
              Caregiver Alert Email
            </label>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Mail size={16} color="var(--text-muted)" style={{ flexShrink: 0 }} />
              <input
                id="sos-caregiver-email"
                type="email"
                className="field-input"
                value={inputEmail}
                onChange={(e) => setDraftEmail(e.target.value)}
                placeholder="caregiver@hospital.org"
              />
            </div>
            <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 6 }}>
              Verified email delivery with automatic retry and audit logging.
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <button
              type="button"
              className="btn btn-danger"
              onClick={handleConfirm}
              style={{ width: "100%", padding: "12px 16px", fontSize: 14 }}
            >
              <Siren size={16} />
              {T.sosConfirm || "Confirm Emergency SOS"}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleClose}
              style={{ width: "100%", padding: "10px 16px" }}
            >
              {T.sosCancel || "Cancel"}
            </button>
          </div>
        </div>
      )}

      {/* State 2: Countdown or Sending */}
      {sosActivated && !sosSent && (
        <div style={{ textAlign: "center" }}>
          <div
            className="sos-pulse"
            style={{
              width: 68,
              height: 68,
              background: "var(--danger)",
              borderRadius: "50%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              margin: "0 auto 14px",
              color: "#FFFFFF",
            }}
          >
            <Siren size={30} />
          </div>

          {sosLoading ? (
            <div style={{ padding: "12px 0 8px" }}>
              <div style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 14, fontWeight: 600, color: "var(--danger)", marginBottom: 6 }}>
                <span className="spinner spinner-sm" />
                Dispatching emergency alert...
              </div>
              <p style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
                Notifying {inputEmail}
              </p>
            </div>
          ) : (
            <>
              <p style={{ fontSize: 13.5, color: "var(--text-secondary)", marginBottom: 8 }}>
                Sending emergency notification to <strong>{inputEmail}</strong> in:
              </p>
              <div
                className="tabular-nums"
                style={{
                  fontSize: 54,
                  fontWeight: 700,
                  color: "var(--danger)",
                  lineHeight: 1.1,
                  margin: "8px 0 18px",
                }}
              >
                {sosCountdown}s
              </div>

              <div style={{ display: "flex", gap: 10, marginBottom: 12 }}>
                <button
                  type="button"
                  onClick={handleInstantSend}
                  className="btn btn-danger"
                  style={{ flex: 1, padding: "10px 14px" }}
                >
                  <Send size={14} />
                  Send Immediately
                </button>
                <button
                  ref={cancelCountdownBtnRef}
                  type="button"
                  onClick={handleClose}
                  className="btn btn-secondary"
                  style={{ flex: 1, padding: "10px 14px" }}
                >
                  Cancel Alert
                </button>
              </div>
            </>
          )}

          {sosError && (
            <div
              role="alert"
              style={{
                background: "var(--danger-bg)",
                border: "1px solid var(--danger-border)",
                borderRadius: 8,
                padding: "10px 12px",
                color: "var(--danger)",
                fontSize: 12.5,
                marginTop: 12,
                textAlign: "left",
                display: "flex",
                gap: 8,
                alignItems: "flex-start",
              }}
            >
              <ShieldAlert size={15} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>Delivery error: {sosError}</span>
            </div>
          )}
        </div>
      )}

      {/* State 3: Dispatched */}
      {sosSent && (
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
            <div
              style={{
                width: 44,
                height: 44,
                background: "var(--success-bg)",
                border: "1px solid var(--success-border)",
                borderRadius: "50%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "var(--success)",
                flexShrink: 0,
              }}
            >
              <CheckCircle2 size={22} />
            </div>
            <div>
              <div style={{ fontSize: 14, fontWeight: 600, color: "var(--text-primary)" }}>
                Caregiver notification transmitted
              </div>
              <div style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
                If this is a life-threatening emergency, call local emergency services directly.
              </div>
            </div>
          </div>

          <div
            style={{
              background: "var(--bg-subtle)",
              border: "1px solid var(--border-default)",
              borderRadius: 10,
              padding: "12px 14px",
              fontSize: 12.5,
              marginBottom: 16,
              display: "flex",
              flexDirection: "column",
              gap: 6,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
              <span style={{ color: "var(--text-muted)" }}>Recipient</span>
              <span style={{ fontWeight: 600, color: "var(--text-primary)" }}>{inputEmail}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
              <span style={{ color: "var(--text-muted)" }}>Severity</span>
              <span className="badge" style={{ background: "var(--danger-bg)", color: "var(--danger)" }}>
                CRITICAL
              </span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
              <span style={{ color: "var(--text-muted)" }}>Reference ID</span>
              <code className="mono" style={{ fontSize: 11.5, color: "var(--text-primary)" }}>
                {sosResult?.id || "N/A"}
              </code>
            </div>
            {!backendOnline && (
              <div style={{ fontSize: 11.5, color: "var(--warning)", fontWeight: 600, marginTop: 4 }}>
                Simulated locally because the backend API is offline.
              </div>
            )}
          </div>

          <div className="sos-actions-grid">
            <a href="tel:108" className="btn btn-danger-soft" style={{ padding: "9px 8px", fontSize: 12 }}>
              <Phone size={13} />
              108 Ambulance
            </a>
            <a href="tel:100" className="btn btn-secondary" style={{ padding: "9px 8px", fontSize: 12 }}>
              <Phone size={13} />
              100 Police
            </a>
            <a
              href="https://www.google.com/maps/search/nearest+emergency+hospital"
              target="_blank"
              rel="noreferrer"
              className="btn btn-soft"
              style={{ padding: "9px 8px", fontSize: 12 }}
            >
              <MapPin size={13} />
              Nearest ER
            </a>
          </div>

          <button
            ref={doneBtnRef}
            type="button"
            onClick={handleClose}
            className="btn btn-primary"
            style={{ width: "100%", padding: "11px 16px" }}
          >
            Done
          </button>
        </div>
      )}
    </Modal>
  );
}
