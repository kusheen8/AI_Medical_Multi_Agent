import React, { useContext, useState, useEffect, useCallback } from "react";
import {
  AlertTriangle,
  Bell,
  BellOff,
  Check,
  Info,
  RefreshCw,
  Send,
  Siren,
  WifiOff,
} from "lucide-react";
import { AppContext } from "../../context/AppContextDef";
import { COLORS } from "../../constants/theme";
import { alertsApi } from "../../services/apiService";

const SEVERITY_STYLES = {
  critical: { bg: "var(--danger-bg)", color: "var(--danger)", border: "var(--danger-border)", Icon: Siren },
  high: { bg: "var(--warning-bg)", color: "var(--warning)", border: "var(--warning-border)", Icon: AlertTriangle },
  medium: { bg: "var(--info-bg)", color: "var(--info)", border: "var(--info-border)", Icon: Bell },
  low: { bg: COLORS.PL, color: COLORS.P, border: "var(--brand-border)", Icon: Info },
};

const STATUS_LABELS = {
  pending: { label: "Pending", bg: "#EFF8F6", color: "var(--text-secondary)" },
  sent: { label: "Sent", bg: "var(--info-bg)", color: "var(--info)" },
  delivered: { label: "Delivered", bg: "var(--success-bg)", color: "var(--success)" },
  failed: { label: "Failed", bg: "var(--danger-bg)", color: "var(--danger)" },
  acknowledged: { label: "Acknowledged", bg: "var(--success-bg)", color: "var(--success)" },
};

function isAlertAcknowledged(alert) {
  const status = String(alert?.status || "").toLowerCase();
  return Boolean(alert?.acknowledged_by || alert?.acknowledged_at || status === "acknowledged");
}

function getAlertFilterCategory(alert) {
  if (isAlertAcknowledged(alert)) return "acknowledged";
  if (String(alert?.status || "").toLowerCase() === "failed") return "failed";
  return "pending";
}

function deduplicateAlerts(items) {
  const indexByKey = new Map();
  const deduped = [];

  for (const item of items) {
    const triggerKey =
      typeof item?.trigger === "string"
        ? item.trigger.trim()
        : JSON.stringify(item?.trigger || "");
    let timeKey = "";
    if (item?.created_at) {
      const d = new Date(item.created_at);
      timeKey = Number.isNaN(d.getTime())
        ? String(item.created_at)
        : String(Math.floor(d.getTime() / 1000));
    }
    const key = `${item?.patient_id || ""}|${String(item?.severity || "").toLowerCase()}|${triggerKey}|${timeKey}`;

    if (indexByKey.has(key)) {
      const existingIdx = indexByKey.get(key);
      if (!isAlertAcknowledged(deduped[existingIdx]) && isAlertAcknowledged(item)) {
        deduped[existingIdx] = item;
      }
      continue;
    }

    indexByKey.set(key, deduped.length);
    deduped.push(item);
  }

  return deduped;
}

function formatTrigger(trigger) {
  if (!trigger) return "—";
  if (typeof trigger === "string") return trigger;
  if (typeof trigger === "object") {
    return Object.entries(trigger)
      .map(([k, v]) => `${k.replace(/_/g, " ")}: ${v}`)
      .join(" · ");
  }
  return String(trigger);
}

export default function AlertsPanel() {
  const { userData, backendOnline, userRole, notify } = useContext(AppContext);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [acknowledging, setAcknowledging] = useState(null);
  const [filter, setFilter] = useState("all");

  const patientId = userData?.patientDbId || userData?.backendId;

  const loadAlerts = useCallback(async () => {
    if (!backendOnline) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      let data;
      if (userRole === "admin") {
        data = await alertsApi.listFailed();
      } else if (patientId) {
        data = await alertsApi.listForPatient(patientId);
      } else {
        data = [];
      }
      const items = Array.isArray(data) ? data : data?.items || [];
      setAlerts(deduplicateAlerts(items));
    } catch (err) {
      setError("Could not load alerts: " + err.message);
    } finally {
      setLoading(false);
    }
  }, [backendOnline, patientId, userRole]);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  const handleAcknowledge = async (alertId) => {
    setAcknowledging(alertId);
    try {
      await alertsApi.acknowledge(alertId, userData.name || "Care User");
      setAlerts((prev) =>
        prev.map((a) =>
          a.id === alertId
            ? { ...a, status: "acknowledged", acknowledged_by: userData.name || "Care User" }
            : a
        )
      );
      notify("Alert marked as acknowledged.", "success");
    } catch (err) {
      notify("Failed to acknowledge alert: " + err.message, "error");
    } finally {
      setAcknowledging(null);
    }
  };

  const filtered =
    filter === "all" ? alerts : alerts.filter((a) => getAlertFilterCategory(a) === filter);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <h2 style={{ fontSize: 18, fontWeight: 700, color: "var(--text-primary)" }}>
              Alert Center
            </h2>
            {backendOnline && (
              <span className="badge" style={{ background: "var(--success-bg)", color: "var(--success)" }}>
                Live
              </span>
            )}
          </div>
          <p style={{ fontSize: 13, color: "var(--text-muted)", marginTop: 2 }}>
            {userRole === "admin"
              ? "System-wide failed caregiver deliveries requiring review"
              : "Clinical risk notifications and SOS dispatch history"}
          </p>
        </div>

        <button type="button" onClick={loadAlerts} className="btn btn-secondary">
          <RefreshCw size={14} />
          Refresh
        </button>
      </div>

      {/* Filter Tabs */}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {["all", "pending", "failed", "acknowledged"].map((f) => {
          const active = filter === f;
          const count =
            f === "all"
              ? alerts.length
              : alerts.filter((a) => getAlertFilterCategory(a) === f).length;
          return (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`chip-btn${active ? " selected" : ""}`}
              style={{ textTransform: "capitalize" }}
            >
              {f} <span className="tabular-nums">({count})</span>
            </button>
          );
        })}
      </div>

      {/* Content */}
      {!backendOnline ? (
        <div
          className="card"
          style={{
            background: "var(--warning-bg)",
            borderColor: "var(--warning-border)",
            padding: 32,
            textAlign: "center",
          }}
        >
          <WifiOff size={28} color="var(--warning)" style={{ marginBottom: 10 }} />
          <div style={{ fontSize: 16, fontWeight: 700, color: "var(--warning)", marginBottom: 6 }}>
            Backend Disconnected
          </div>
          <p style={{ fontSize: 13, color: "var(--warning)" }}>
            Alert history and delivery tracking require an active backend API connection.
          </p>
        </div>
      ) : loading ? (
        <div className="card" style={{ padding: 40, textAlign: "center", color: "var(--text-muted)", fontSize: 13.5 }}>
          <div className="spinner" style={{ margin: "0 auto 12px" }} />
          <div>Loading alerts...</div>
        </div>
      ) : error ? (
        <div
          role="alert"
          style={{
            background: "var(--danger-bg)",
            border: "1px solid var(--danger-border)",
            borderRadius: 10,
            padding: 18,
            color: "var(--danger)",
            fontSize: 13.5,
          }}
        >
          {error}
        </div>
      ) : filtered.length === 0 ? (
        <div className="card" style={{ padding: 40, textAlign: "center" }}>
          <BellOff size={28} color="var(--text-muted)" style={{ marginBottom: 10 }} />
          <div style={{ fontSize: 15, fontWeight: 600, color: "var(--text-primary)", marginBottom: 4 }}>
            No alerts to display
          </div>
          <p style={{ fontSize: 13, color: "var(--text-muted)" }}>
            {filter === "all"
              ? "No risk alerts or SOS dispatches have been recorded."
              : `No ${filter} alerts at this time.`}
          </p>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {filtered.map((alert) => {
            const sev = SEVERITY_STYLES[alert.severity] || SEVERITY_STYLES.low;
            const SevIcon = sev.Icon;
            const isAcknowledging = acknowledging === alert.id;
            const isAcknowledged = isAlertAcknowledged(alert);
            const rawStatus = String(alert.status || "pending").toLowerCase();
            const stat = isAcknowledged
              ? STATUS_LABELS.acknowledged
              : STATUS_LABELS[rawStatus] || STATUS_LABELS.pending;

            return (
              <div
                key={alert.id}
                className="card"
                style={{
                  borderLeft: `4px solid ${sev.color}`,
                  padding: "16px 18px",
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 14,
                  flexWrap: "wrap",
                }}
              >
                <div
                  style={{
                    width: 40,
                    height: 40,
                    background: sev.bg,
                    borderRadius: 8,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: sev.color,
                    flexShrink: 0,
                  }}
                >
                  <SevIcon size={19} />
                </div>

                <div style={{ flex: 1, minWidth: 220 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6, flexWrap: "wrap" }}>
                    <span
                      className="badge"
                      style={{ background: sev.bg, color: sev.color, textTransform: "uppercase" }}
                    >
                      {alert.severity}
                    </span>
                    <span className="badge" style={{ background: stat.bg, color: stat.color }}>
                      {stat.label}
                    </span>
                    <span className="tabular-nums" style={{ marginLeft: "auto", fontSize: 12, color: "var(--text-muted)" }}>
                      {alert.created_at ? new Date(alert.created_at).toLocaleString() : "—"}
                    </span>
                  </div>

                  <div style={{ fontSize: 13.5, color: "var(--text-primary)", marginBottom: 6, lineHeight: 1.45 }}>
                    <strong>Trigger:</strong> {formatTrigger(alert.trigger)}
                  </div>

                  {alert.channels?.length > 0 && (
                    <div style={{ display: "flex", gap: 6, marginBottom: 6, flexWrap: "wrap" }}>
                      {alert.channels.map((ch) => (
                        <span
                          key={ch}
                          className="badge"
                          style={{ background: "var(--bg-subtle)", color: "var(--text-secondary)", border: "1px solid var(--border-default)" }}
                        >
                          <Send size={10} />
                          {ch}
                        </span>
                      ))}
                    </div>
                  )}

                  {alert.acknowledged_by && (
                    <div style={{ fontSize: 12, color: "var(--text-muted)", display: "flex", alignItems: "center", gap: 4 }}>
                      <Check size={13} color="var(--success)" />
                      Acknowledged by {alert.acknowledged_by}
                    </div>
                  )}
                </div>

                {!isAcknowledged && (
                  <button
                    type="button"
                    onClick={() => handleAcknowledge(alert.id)}
                    disabled={isAcknowledging}
                    className="btn btn-primary"
                    style={{ padding: "7px 14px", fontSize: 12.5 }}
                  >
                    {isAcknowledging ? "Saving..." : "Acknowledge"}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
