import React, { useContext, useState, useEffect, useCallback } from "react";
import { AppContext } from "../../context/AppContextDef";
import { COLORS } from "../../constants/theme";
import { alertsApi } from "../../services/apiService";

const SEVERITY_STYLES = {
  critical: { bg: "#FEE2E2", color: "#DC2626", border: "#fca5a5", icon: "🚨" },
  high:     { bg: "#FFF3CD", color: "#856404", border: "#fde68a", icon: "⚠️" },
  medium:   { bg: "#EFF6FF", color: "#1e40af", border: "#bfdbfe", icon: "🔔" },
  low:      { bg: COLORS.PL, color: COLORS.P, border: "#b7dfc8", icon: "ℹ️" },
};

const STATUS_LABELS = {
  pending:      { label: "Pending",     bg: "#F3F4F6", color: "#4B5563" },
  sent:         { label: "Sent",        bg: "#D1FAE5", color: "#065F46" },
  failed:       { label: "Failed",      bg: "#FEE2E2", color: "#DC2626" },
  acknowledged: { label: "Acknowledged", bg: "#E0E7FF", color: "#3730A3" },
};

export default function AlertsPanel() {
  const { userData, backendOnline, userRole } = useContext(AppContext);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [acknowledging, setAcknowledging] = useState(null);
  const [filter, setFilter] = useState("all"); // "all" | "pending" | "failed"

  const patientId = userData?.patientDbId || userData?.backendId;

  const loadAlerts = useCallback(async () => {
    if (!backendOnline) { setLoading(false); return; }

    setLoading(true);
    setError(null);
    try {
      let data;
      if (userRole === "admin") {
        // Admins see failed alerts system-wide
        data = await alertsApi.listFailed();
        setAlerts(Array.isArray(data) ? data : []);
      } else if (patientId) {
        data = await alertsApi.listForPatient(patientId);
        setAlerts(Array.isArray(data) ? data : []);
      } else {
        setAlerts([]);
      }
    } catch (err) {
      setError("Could not load alerts. " + err.message);
    } finally {
      setLoading(false);
    }
  }, [backendOnline, patientId, userRole]);

  useEffect(() => { loadAlerts(); }, [loadAlerts]);

  const handleAcknowledge = async (alertId) => {
    setAcknowledging(alertId);
    try {
      await alertsApi.acknowledge(alertId, userData.name || "Unknown");
      setAlerts(prev => prev.map(a => a.id === alertId ? { ...a, status: "acknowledged" } : a));
    } catch (err) {
      alert("Failed to acknowledge: " + err.message);
    } finally {
      setAcknowledging(null);
    }
  };

  const filtered = filter === "all" ? alerts : alerts.filter(a => a.status === filter);

  return (
    <div>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20, flexWrap: "wrap", gap: 12 }}>
        <div>
          <h2 style={{ fontFamily: "'Playfair Display',serif", fontSize: 24, color: "#1a2e25", marginBottom: 4 }}>
            Alert Center
            {backendOnline && <span style={{ fontSize: 11, fontFamily: "'DM Sans',sans-serif", fontWeight: 400, color: "#22c55e", marginLeft: 10 }}>● Live</span>}
          </h2>
          <p style={{ fontSize: 13, color: "#7aaa94", fontFamily: "'DM Sans',sans-serif" }}>
            {userRole === "admin" ? "System-wide failed alerts" : "Your medical alerts and caregiver notifications"}
          </p>
        </div>
        <button onClick={loadAlerts} className="hbtn" style={{ background: COLORS.P, color: "#fff", border: "none", padding: "8px 16px", borderRadius: 10, fontSize: 13, cursor: "pointer", fontWeight: 600 }}>
          ↻ Refresh
        </button>
      </div>

      {/* Filter tabs */}
      <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
        {["all", "pending", "failed", "acknowledged"].map(f => (
          <button key={f} onClick={() => setFilter(f)} className="hbtn" style={{
            padding: "6px 14px", borderRadius: 20, border: `1.5px solid ${filter === f ? COLORS.P : "#E0EDE7"}`,
            background: filter === f ? COLORS.PL : "#fff", color: filter === f ? COLORS.P : "#7aaa94",
            fontFamily: "'DM Sans',sans-serif", fontSize: 12, fontWeight: filter === f ? 600 : 400, cursor: "pointer",
            textTransform: "capitalize",
          }}>
            {f === "all" ? `All (${alerts.length})` : `${f.charAt(0).toUpperCase() + f.slice(1)} (${alerts.filter(a => a.status === f).length})`}
          </button>
        ))}
      </div>

      {/* Body */}
      {!backendOnline ? (
        <div style={{ background: "#FFF3CD", border: "1px solid #fde68a", borderRadius: 16, padding: 32, textAlign: "center" }}>
          <div style={{ fontSize: 32, marginBottom: 12 }}>⚠️</div>
          <div style={{ fontFamily: "'Playfair Display',serif", fontSize: 18, color: "#856404", marginBottom: 8 }}>Backend Offline</div>
          <div style={{ fontFamily: "'DM Sans',sans-serif", fontSize: 13, color: "#856404" }}>
            Alerts require a live backend connection. Running in demo mode — log in to connect.
          </div>
        </div>
      ) : loading ? (
        <div style={{ padding: 48, textAlign: "center", color: "#7aaa94", fontFamily: "'DM Sans',sans-serif" }}>
          <span style={{ display: "inline-block", width: 24, height: 24, border: `3px solid ${COLORS.P}`, borderTopColor: "transparent", borderRadius: "50%", animation: "spin 0.7s linear infinite", marginBottom: 12, verticalAlign: "middle" }} />
          <div style={{ marginTop: 12 }}>Loading alerts…</div>
        </div>
      ) : error ? (
        <div style={{ background: "#FEE2E2", borderRadius: 16, padding: 24, textAlign: "center", color: "#DC2626", fontFamily: "'DM Sans',sans-serif" }}>
          {error}
        </div>
      ) : filtered.length === 0 ? (
        <div style={{ background: "#fff", borderRadius: 20, padding: 48, textAlign: "center", border: "1px solid #E0EDE7" }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>🔕</div>
          <div style={{ fontFamily: "'Playfair Display',serif", fontSize: 18, color: "#1a2e25", marginBottom: 8 }}>No alerts found</div>
          <div style={{ fontFamily: "'DM Sans',sans-serif", fontSize: 13, color: "#7aaa94" }}>
            {filter === "all" ? "You're all clear — no alerts have been triggered." : `No ${filter} alerts at this time.`}
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {filtered.map(alert => {
            const sev = SEVERITY_STYLES[alert.severity] || SEVERITY_STYLES.low;
            const stat = STATUS_LABELS[alert.status] || STATUS_LABELS.pending;
            const isAcknowledging = acknowledging === alert.id;
            const isAcknowledged = alert.status === "acknowledged";

            return (
              <div key={alert.id} style={{
                background: "#fff",
                borderRadius: 18,
                border: `1px solid ${sev.border}`,
                padding: "20px 24px",
                display: "flex",
                alignItems: "flex-start",
                gap: 16,
                boxShadow: "0 2px 12px rgba(0,0,0,0.04)",
              }}>
                {/* Severity icon */}
                <div style={{
                  width: 48, height: 48,
                  background: sev.bg,
                  borderRadius: 14,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: 22, flexShrink: 0,
                }}>
                  {sev.icon}
                </div>

                <div style={{ flex: 1 }}>
                  {/* Top row */}
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6, flexWrap: "wrap" }}>
                    <span style={{
                      fontSize: 11, fontFamily: "'DM Sans',sans-serif", fontWeight: 700,
                      background: sev.bg, color: sev.color,
                      padding: "3px 10px", borderRadius: 20,
                      textTransform: "uppercase", letterSpacing: ".5px",
                    }}>
                      {alert.severity}
                    </span>
                    <span style={{
                      fontSize: 11, fontFamily: "'DM Sans',sans-serif", fontWeight: 600,
                      background: stat.bg, color: stat.color,
                      padding: "3px 10px", borderRadius: 20,
                    }}>
                      {stat.label}
                    </span>
                    <span style={{ marginLeft: "auto", fontSize: 11, color: "#7aaa94", fontFamily: "'DM Sans',sans-serif" }}>
                      {alert.created_at ? new Date(alert.created_at).toLocaleString() : "—"}
                    </span>
                  </div>

                  {/* Trigger */}
                  <div style={{ fontFamily: "'DM Sans',sans-serif", fontSize: 14, color: "#1a2e25", marginBottom: 6 }}>
                    <strong>Trigger:</strong> {typeof alert.trigger === "object" ? JSON.stringify(alert.trigger) : alert.trigger || "—"}
                  </div>

                  {/* Channels */}
                  {alert.channels?.length > 0 && (
                    <div style={{ display: "flex", gap: 6, marginBottom: 8, flexWrap: "wrap" }}>
                      {alert.channels.map(ch => (
                        <span key={ch} style={{ fontSize: 11, fontFamily: "'DM Sans',sans-serif", background: "#F3F4F6", color: "#374151", padding: "2px 8px", borderRadius: 12 }}>
                          📤 {ch}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Acknowledged by */}
                  {alert.acknowledged_by && (
                    <div style={{ fontSize: 12, color: "#7aaa94", fontFamily: "'DM Sans',sans-serif" }}>
                      ✓ Acknowledged by {alert.acknowledged_by}
                    </div>
                  )}
                </div>

                {/* Acknowledge button */}
                {!isAcknowledged && (
                  <button
                    onClick={() => handleAcknowledge(alert.id)}
                    disabled={isAcknowledging}
                    className="hbtn"
                    style={{
                      flexShrink: 0,
                      background: COLORS.P, color: "#fff",
                      border: "none", padding: "8px 16px",
                      borderRadius: 10, fontSize: 12,
                      cursor: isAcknowledging ? "wait" : "pointer",
                      fontWeight: 600, fontFamily: "'DM Sans',sans-serif",
                      opacity: isAcknowledging ? 0.7 : 1,
                    }}>
                    {isAcknowledging ? "…" : "Acknowledge"}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
