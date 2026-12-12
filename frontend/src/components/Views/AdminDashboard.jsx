import React, { useContext, useState, useEffect, useMemo } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Search,
  Server,
  ShieldAlert,
  UserPlus,
  XCircle,
} from "lucide-react";
import { AppContext } from "../../context/AppContextDef";
import { COLORS } from "../../constants/theme";
import { patientsApi, healthApi, adminApi, alertsApi, doctorsApi } from "../../services/apiService";
import ConfirmModal from "../Common/ConfirmModal";

const RISK_STYLES = {
  Critical: { bg: "var(--danger-bg)", color: "var(--danger)", border: "var(--danger-border)" },
  Monitoring: { bg: "var(--warning-bg)", color: "var(--warning)", border: "var(--warning-border)" },
  Stable: { bg: "var(--success-bg)", color: "var(--success)", border: "var(--success-border)" },
};

function formatShortId(id) {
  if (!id) return "—";
  const str = String(id);
  if (/^[a-f0-9]{24}$/i.test(str)) {
    return `${str.slice(0, 6)}…${str.slice(-4)}`;
  }
  return str;
}

function formatUptime(seconds) {
  if (seconds === null || seconds === undefined || Number.isNaN(Number(seconds))) return "—";
  const total = Math.max(0, Math.floor(Number(seconds)));
  if (total < 60) return `${total}s`;
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (days > 0) return `${days}d ${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m ${secs}s`;
}

function getStatusBadgeStyle(status) {
  const s = String(status || "").toLowerCase();
  if (s === "healthy" || s === "ok" || s === "closed") {
    return { bg: "var(--success-bg)", color: "var(--success)", border: "var(--success-border)" };
  }
  if (s === "degraded" || s === "half_open") {
    return { bg: "var(--warning-bg)", color: "var(--warning)", border: "var(--warning-border)" };
  }
  if (s === "unhealthy" || s === "open" || s === "error") {
    return { bg: "var(--danger-bg)", color: "var(--danger)", border: "var(--danger-border)" };
  }
  return { bg: "var(--bg-subtle)", color: "var(--text-secondary)", border: "var(--border-default)" };
}

export default function AdminDashboard({ viewMode = "overview", section }) {
  const activeView = section || viewMode || "overview";

  const {
    localDoctors,
    setLocalDoctors,
    syncDoctors,
    localPatients,
    setLocalPatients,
    userData,
    backendOnline,
    syncPatients,
    notify,
  } = useContext(AppContext);

  const [showAddDoc, setShowAddDoc] = useState(false);
  const [newDoc, setNewDoc] = useState({ name: "", spec: "", avail: "Available" });
  const [healthData, setHealthData] = useState(null);
  const [metrics, setMetrics] = useState(null);
  const [failedAlerts, setFailedAlerts] = useState([]);
  const [telemetryLoading, setTelemetryLoading] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null);

  const [doctorQuery, setDoctorQuery] = useState("");
  const [patientQuery, setPatientQuery] = useState("");
  const [patientStatusFilter, setPatientStatusFilter] = useState("all");
  const [patientPage, setPatientPage] = useState(1);

  useEffect(() => {
    if (!backendOnline) return;
    let active = true;

    const loadAdminData = async () => {
      setTelemetryLoading(true);
      syncPatients();
      syncDoctors();

      await Promise.all([
        healthApi.check().then((d) => active && setHealthData(d)).catch(() => null),
        adminApi.healthSummary().then((d) => active && setMetrics(d)).catch(() => null),
        alertsApi
          .listFailed()
          .then((res) => {
            if (!active) return;
            if (Array.isArray(res)) setFailedAlerts(res);
            else if (res?.items) setFailedAlerts(res.items);
          })
          .catch(() => null),
      ]);

      if (active) setTelemetryLoading(false);
    };

    loadAdminData();

    return () => {
      active = false;
    };
  }, [backendOnline, syncPatients, syncDoctors]);

  const handleAddDoctor = async (e) => {
    e.preventDefault();
    const trimmedName = newDoc.name.trim();
    const trimmedSpec = newDoc.spec.trim();
    if (!trimmedName || !trimmedSpec) return;

    const fullName = trimmedName.startsWith("Dr.") ? trimmedName : `Dr. ${trimmedName}`;
    const initials = trimmedName
      .replace(/^Dr\.\s*/i, "")
      .split(" ")
      .filter(Boolean)
      .map((n) => n[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();

    if (backendOnline) {
      try {
        const created = await doctorsApi.create({
          name: fullName,
          specialty: trimmedSpec,
          availability: newDoc.avail || "Available",
          initials: initials || "DR",
          color: COLORS.P,
        });
        setLocalDoctors((prev) => [
          ...prev,
          {
            dbId: created.id,
            name: created.name,
            spec: created.specialty,
            rating: created.rating ?? 5.0,
            avail: created.availability || "Available",
            img: created.initials || "DR",
            color: created.color || COLORS.P,
          },
        ]);
        notify(`${fullName} registered in database.`, "success");
      } catch (err) {
        notify(`Failed to register clinician: ${err.message}`, "error");
        return;
      }
    } else {
      setLocalDoctors((prev) => [
        ...prev,
        {
          name: fullName,
          spec: trimmedSpec,
          rating: 5.0,
          avail: newDoc.avail,
          img: initials || "DR",
          color: COLORS.P,
        },
      ]);
      notify(`${fullName} added (demo mode).`, "info");
    }

    setShowAddDoc(false);
    setNewDoc({ name: "", spec: "", avail: "Available" });
  };

  const handleConfirmDelete = async () => {
    if (!confirmAction) return;
    if (confirmAction.type === "doctor") {
      const idx = localDoctors.findIndex((d, i) => (d.dbId || `${d.name}-${i}`) === confirmAction.key);
      const targetIdx = idx >= 0 ? idx : confirmAction.index;
      const doc = localDoctors[targetIdx];
      setLocalDoctors((prev) => prev.filter((_, i) => i !== targetIdx));
      if (backendOnline && doc?.dbId) {
        doctorsApi.delete(doc.dbId).catch(() => null);
      }
      notify(`Removed ${doc?.name || "clinician"} from directory.`, "info");
    } else if (confirmAction.type === "patient") {
      const idx = localPatients.findIndex((p, i) => (p.dbId || p.id || i) === confirmAction.key);
      const targetIdx = idx >= 0 ? idx : confirmAction.index;
      const patient = localPatients[targetIdx];
      setLocalPatients((prev) => prev.filter((_, i) => i !== targetIdx));
      if (backendOnline && patient?.dbId) {
        patientsApi.delete(patient.dbId).catch(() => null);
      }
      notify(`Removed patient ${patient?.name || "record"}.`, "info");
    }
    setConfirmAction(null);
  };

  const systemHealthLabel = healthData
    ? healthData.status === "ok" || healthData.status === "healthy"
      ? "Healthy"
      : "Degraded"
    : backendOnline
    ? "Online"
    : "Demo Mode";

  // Extract structured telemetry from GET /api/v1/admin/health/summary
  const telemetryMetrics = metrics?.metrics || metrics || null;
  const uptimeSeconds = metrics?.uptime_seconds ?? telemetryMetrics?.uptime_seconds;
  const queueLength = telemetryMetrics?.queue?.length ?? metrics?.queue_length ?? 0;
  const sessionAlertsCreated = telemetryMetrics?.alerts?.total_created ?? 0;
  const alertRetries = telemetryMetrics?.alerts?.retry_total ?? 0;
  const dlqPendingRaw = metrics?.dlq?.pending_count;
  const dlqCount = Math.max(
    failedAlerts.length,
    typeof dlqPendingRaw === "number" && dlqPendingRaw >= 0 ? dlqPendingRaw : 0
  );

  const depPayload = metrics?.dependencies;
  const depList = useMemo(() => {
    if (!depPayload) return [];
    if (Array.isArray(depPayload.dependencies)) return depPayload.dependencies;
    if (Array.isArray(depPayload)) return depPayload;
    if (typeof depPayload === "object") {
      return Object.entries(depPayload)
        .filter(([k]) => k !== "status" && k !== "msg")
        .map(([name, val]) => ({
          name,
          ...(typeof val === "object" && val !== null ? val : { status: String(val) }),
        }));
    }
    return [];
  }, [depPayload]);

  const circuitBreakers = useMemo(
    () => metrics?.circuit_breakers || telemetryMetrics?.circuit_breakers || {},
    [metrics, telemetryMetrics]
  );
  const cbEntries = Object.entries(circuitBreakers);
  const deliveryEntries = telemetryMetrics?.delivery ? Object.entries(telemetryMetrics.delivery) : [];
  const severityBreakdown = telemetryMetrics?.alerts?.by_severity || null;

  const filteredDoctors = useMemo(() => {
    const q = doctorQuery.trim().toLowerCase();
    if (!q) return localDoctors;
    return localDoctors.filter(
      (d) =>
        (d.name || "").toLowerCase().includes(q) ||
        (d.spec || "").toLowerCase().includes(q) ||
        (d.avail || "").toLowerCase().includes(q)
    );
  }, [localDoctors, doctorQuery]);

  const filteredPatients = useMemo(() => {
    const q = patientQuery.trim().toLowerCase();
    return localPatients.filter((p) => {
      const matchesStatus = patientStatusFilter === "all" || p.status === patientStatusFilter;
      if (!matchesStatus) return false;
      if (!q) return true;
      return (
        (p.name || "").toLowerCase().includes(q) ||
        String(p.id || "").toLowerCase().includes(q) ||
        (p.status || "").toLowerCase().includes(q) ||
        (p.assignedDoctor || "").toLowerCase().includes(q)
      );
    });
  }, [localPatients, patientQuery, patientStatusFilter]);

  const pageSize = 10;
  const totalPatientPages = Math.max(1, Math.ceil(filteredPatients.length / pageSize));
  const safePatientPage = Math.min(patientPage, totalPatientPages);
  const visiblePatients =
    activeView === "patients"
      ? filteredPatients.slice((safePatientPage - 1) * pageSize, safePatientPage * pageSize)
      : filteredPatients;

  const headerMeta =
    activeView === "clinicians"
      ? {
          eyebrow: "Clinician Management",
          title: "Manage Clinicians",
          subtitle: `${localDoctors.length} registered clinician${localDoctors.length !== 1 ? "s" : ""} · Register new providers or revoke portal access`,
        }
      : activeView === "patients"
      ? {
          eyebrow: "Patient Management",
          title: "Patient Registry",
          subtitle: `${localPatients.length} active patient record${localPatients.length !== 1 ? "s" : ""} · Search, audit risk levels, and manage records`,
        }
      : {
          eyebrow: "Operations Hub",
          title: "System Administration",
          subtitle: `Signed in as ${userData.name} · API status: ${systemHealthLabel}`,
        };

  const renderClinicianDirectory = (fullWidth = false) => (
    <section>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
          marginBottom: 10,
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <h3 style={{ fontSize: 16, fontWeight: 700, color: "var(--text-primary)" }}>
            Clinician Directory
          </h3>
          <span
            className="badge tabular-nums"
            style={{ background: COLORS.PL, color: COLORS.P, fontSize: 11.5 }}
          >
            {filteredDoctors.length}
          </span>
        </div>
        <div style={{ position: "relative", minWidth: fullWidth ? 260 : 190, flex: fullWidth ? "0 1 320px" : "0 1 210px" }}>
          <Search
            size={14}
            style={{
              position: "absolute",
              left: 10,
              top: "50%",
              transform: "translateY(-50%)",
              color: "var(--text-muted)",
              pointerEvents: "none",
            }}
          />
          <input
            type="search"
            aria-label="Search clinicians"
            className="field-input"
            placeholder="Filter clinicians..."
            value={doctorQuery}
            onChange={(e) => setDoctorQuery(e.target.value)}
            style={{ paddingLeft: 30, paddingTop: 6, paddingBottom: 6, fontSize: 12.5 }}
          />
        </div>
      </div>

      <div
        className="card"
        style={{
          overflow: "hidden",
          ...(fullWidth ? {} : { maxHeight: 440, overflowY: "auto" }),
        }}
      >
        {filteredDoctors.map((d, i, arr) => {
          const docKey = d.dbId || `${d.name}-${i}`;
          return (
            <div
              key={docKey}
              style={{
                padding: "13px 16px",
                borderBottom: i < arr.length - 1 ? "1px solid var(--border-default)" : "none",
                display: "flex",
                alignItems: "center",
                gap: 12,
                flexWrap: "wrap",
              }}
            >
              <div
                style={{
                  width: 36,
                  height: 36,
                  background: `${d.color || COLORS.P}18`,
                  borderRadius: 8,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 12.5,
                  fontWeight: 700,
                  color: d.color || COLORS.P,
                  flexShrink: 0,
                }}
              >
                {d.img}
              </div>
              <div style={{ flex: 1, minWidth: 160 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <span style={{ fontSize: 13.5, fontWeight: 600, color: "var(--text-primary)" }}>
                    {d.name}
                  </span>
                  {d.dbId && (
                    <span
                      className="mono"
                      title={d.dbId}
                      style={{
                        fontSize: 11,
                        color: "var(--text-muted)",
                        background: "var(--bg-subtle)",
                        border: "1px solid var(--border-default)",
                        borderRadius: 4,
                        padding: "1px 5px",
                      }}
                    >
                      {formatShortId(d.dbId)}
                    </span>
                  )}
                </div>
                <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>
                  {d.spec}
                  {d.avail ? ` · ${d.avail}` : ""}
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  setConfirmAction({ type: "doctor", index: i, key: docKey, name: d.name })
                }
                className="btn btn-danger-soft"
                style={{ padding: "5px 10px", fontSize: 11.5 }}
              >
                Revoke
              </button>
            </div>
          );
        })}
        {filteredDoctors.length === 0 && (
          <div style={{ padding: 24, textAlign: "center", color: "var(--text-muted)", fontSize: 13 }}>
            {localDoctors.length === 0
              ? "No clinicians registered."
              : "No clinicians match your search."}
          </div>
        )}
      </div>
    </section>
  );

  const renderPatientRegistry = (fullWidth = false) => (
    <section>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
          marginBottom: 10,
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <h3 style={{ fontSize: 16, fontWeight: 700, color: "var(--text-primary)" }}>
            Patient Registry
          </h3>
          <span
            className="badge tabular-nums"
            style={{ background: COLORS.PL, color: COLORS.P, fontSize: 11.5 }}
          >
            {filteredPatients.length}
            {filteredPatients.length !== localPatients.length ? ` / ${localPatients.length}` : ""}
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <div style={{ position: "relative", minWidth: fullWidth ? 240 : 180 }}>
            <Search
              size={14}
              style={{
                position: "absolute",
                left: 10,
                top: "50%",
                transform: "translateY(-50%)",
                color: "var(--text-muted)",
                pointerEvents: "none",
              }}
            />
            <input
              type="search"
              aria-label="Search patients"
              className="field-input"
              placeholder="Search name, ID, doctor..."
              value={patientQuery}
              onChange={(e) => {
                setPatientQuery(e.target.value);
                setPatientPage(1);
              }}
              style={{ paddingLeft: 30, paddingTop: 6, paddingBottom: 6, fontSize: 12.5 }}
            />
          </div>
          <select
            aria-label="Filter patients by risk status"
            className="field-input"
            value={patientStatusFilter}
            onChange={(e) => {
              setPatientStatusFilter(e.target.value);
              setPatientPage(1);
            }}
            style={{ width: "auto", paddingTop: 6, paddingBottom: 6, fontSize: 12.5 }}
          >
            <option value="all">All statuses</option>
            <option value="Critical">Critical</option>
            <option value="Monitoring">Monitoring</option>
            <option value="Stable">Stable</option>
          </select>
        </div>
      </div>

      <div
        className="card"
        style={{
          overflow: "hidden",
          ...(fullWidth ? {} : { maxHeight: 440, overflowY: "auto" }),
        }}
      >
        {visiblePatients.map((p, i, arr) => {
          const patientKey = p.dbId || p.id || i;
          const initials = (p.name || "?")
            .split(" ")
            .filter(Boolean)
            .map((n) => n[0])
            .join("")
            .slice(0, 2);
          const riskStyle = RISK_STYLES[p.status] || RISK_STYLES.Stable;
          return (
            <div
              key={patientKey}
              style={{
                padding: "13px 16px",
                borderBottom: i < arr.length - 1 ? "1px solid var(--border-default)" : "none",
                display: "flex",
                alignItems: "center",
                gap: 12,
                flexWrap: "wrap",
              }}
            >
              <div
                style={{
                  width: 36,
                  height: 36,
                  background: COLORS.PL,
                  borderRadius: 8,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 12.5,
                  fontWeight: 700,
                  color: COLORS.P,
                  flexShrink: 0,
                }}
              >
                {initials}
              </div>
              <div style={{ flex: 1, minWidth: 160 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <span style={{ fontSize: 13.5, fontWeight: 600, color: "var(--text-primary)" }}>
                    {p.name}
                  </span>
                  <span
                    className="mono"
                    title={p.id}
                    style={{
                      fontSize: 11,
                      color: "var(--text-muted)",
                      background: "var(--bg-subtle)",
                      border: "1px solid var(--border-default)",
                      borderRadius: 4,
                      padding: "1px 5px",
                    }}
                  >
                    {formatShortId(p.id)}
                  </span>
                </div>
                <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>
                  {p.assignedDoctor ? `${p.assignedDoctor} · ` : ""}
                  Updated {p.lastVisit || "—"}
                </div>
              </div>
              <span
                className="badge"
                style={{
                  background: riskStyle.bg,
                  color: riskStyle.color,
                  border: `1px solid ${riskStyle.border}`,
                  fontSize: 11.5,
                }}
              >
                {p.status}
              </span>
              <button
                type="button"
                onClick={() =>
                  setConfirmAction({ type: "patient", index: i, key: patientKey, name: p.name })
                }
                className="btn btn-danger-soft"
                style={{ padding: "5px 10px", fontSize: 11.5 }}
              >
                Delete
              </button>
            </div>
          );
        })}
        {visiblePatients.length === 0 && (
          <div style={{ padding: 24, textAlign: "center", color: "var(--text-muted)", fontSize: 13 }}>
            {localPatients.length === 0
              ? "No patients registered."
              : "No patients match your filters."}
          </div>
        )}
      </div>

      {fullWidth && totalPatientPages > 1 && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginTop: 12,
            gap: 10,
            flexWrap: "wrap",
          }}
        >
          <span style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
            Page {safePatientPage} of {totalPatientPages} ({filteredPatients.length} patients)
          </span>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={safePatientPage <= 1}
              onClick={() => setPatientPage((p) => Math.max(1, p - 1))}
              style={{ padding: "6px 12px", fontSize: 12.5 }}
            >
              Previous
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={safePatientPage >= totalPatientPages}
              onClick={() => setPatientPage((p) => Math.min(totalPatientPages, p + 1))}
              style={{ padding: "6px 12px", fontSize: 12.5 }}
            >
              Next
            </button>
          </div>
        </div>
      )}
    </section>
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <ConfirmModal
        open={Boolean(confirmAction)}
        title={confirmAction?.type === "doctor" ? "Revoke Clinician Access" : "Delete Patient Record"}
        message={
          confirmAction?.type === "doctor"
            ? `Remove ${confirmAction?.name} from the clinician directory?`
            : `Permanently delete ${confirmAction?.name} from the patient registry?`
        }
        confirmLabel={confirmAction?.type === "doctor" ? "Revoke Access" : "Delete Patient"}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmAction(null)}
      />

      {/* Header */}
      <div className="clinical-header-card">
        <div>
          <div
            style={{
              fontSize: 12,
              fontWeight: 600,
              color: COLORS.P,
              textTransform: "uppercase",
              letterSpacing: "0.05em",
              marginBottom: 4,
            }}
          >
            {headerMeta.eyebrow}
          </div>
          <h2 style={{ fontSize: 22, fontWeight: 700, color: "var(--text-primary)" }}>
            {headerMeta.title}
          </h2>
          <p style={{ fontSize: 13.5, color: "var(--text-muted)", marginTop: 4 }}>
            {headerMeta.subtitle}
          </p>
        </div>

        {(activeView === "overview" || activeView === "clinicians") && (
          <button type="button" className="btn btn-primary" onClick={() => setShowAddDoc((v) => !v)}>
            <UserPlus size={15} />
            Add Clinician
          </button>
        )}
      </div>

      {/* Add Clinician Form */}
      {showAddDoc && (activeView === "overview" || activeView === "clinicians") && (
        <div className="card" style={{ padding: 20 }}>
          <h3 style={{ fontSize: 16, fontWeight: 700, color: "var(--text-primary)", marginBottom: 14 }}>
            Register Clinician
          </h3>
          <form onSubmit={handleAddDoctor} style={{ display: "flex", gap: 12, alignItems: "flex-end", flexWrap: "wrap" }}>
            <div style={{ flex: 1, minWidth: 200 }}>
              <label className="field-label" htmlFor="doc-name">Full Name</label>
              <input
                id="doc-name"
                autoFocus
                required
                value={newDoc.name}
                onChange={(e) => setNewDoc({ ...newDoc, name: e.target.value })}
                className="field-input"
                placeholder="e.g. Ayesha Kapoor"
              />
            </div>
            <div style={{ flex: 1, minWidth: 200 }}>
              <label className="field-label" htmlFor="doc-spec">Specialization</label>
              <input
                id="doc-spec"
                required
                value={newDoc.spec}
                onChange={(e) => setNewDoc({ ...newDoc, spec: e.target.value })}
                className="field-input"
                placeholder="e.g. Cardiologist"
              />
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button type="submit" className="btn btn-primary">
                Save Clinician
              </button>
              <button type="button" onClick={() => setShowAddDoc(false)} className="btn btn-secondary">
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {activeView === "clinicians" ? (
        renderClinicianDirectory(true)
      ) : activeView === "patients" ? (
        renderPatientRegistry(true)
      ) : (
        <>
          {/* Stats */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 14 }}>
            {[
              { label: "Clinicians", val: localDoctors.length },
              { label: "Active Patients", val: localPatients.length },
              { label: "API Health", val: systemHealthLabel },
              ...(backendOnline
                ? [
                    { label: "Tasks Queued", val: queueLength },
                    { label: "Failed Alerts (DLQ)", val: dlqCount },
                    { label: "Session Alerts", val: sessionAlertsCreated },
                  ]
                : []),
            ].map((v) => (
              <div key={v.label} className="card" style={{ padding: "16px 18px" }}>
                <div className="tabular-nums" style={{ fontSize: 22, fontWeight: 700, color: "var(--text-primary)" }}>
                  {v.val}
                </div>
                <div style={{ fontSize: 12.5, fontWeight: 600, color: "var(--text-muted)", marginTop: 4 }}>
                  {v.label}
                </div>
              </div>
            ))}
          </div>

          {/* Clinicians & Patients */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 20, alignItems: "start" }}>
            {renderClinicianDirectory(false)}
            {renderPatientRegistry(false)}
          </div>

          {/* Live Backend Telemetry */}
          {backendOnline && (
            <section className="card" style={{ padding: 20 }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                  marginBottom: 16,
                  flexWrap: "wrap",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <Server size={18} color={COLORS.P} />
                  <h3 style={{ fontSize: 16, fontWeight: 700, color: "var(--text-primary)" }}>
                    Backend Telemetry
                  </h3>
                  {depPayload?.status && (
                    <span
                      className="badge"
                      style={{
                        ...getStatusBadgeStyle(depPayload.status),
                        border: `1px solid ${getStatusBadgeStyle(depPayload.status).border}`,
                        textTransform: "capitalize",
                      }}
                    >
                      {depPayload.status}
                    </span>
                  )}
                </div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    fontSize: 12.5,
                    fontWeight: 600,
                    color: "var(--text-secondary)",
                  }}
                >
                  <Clock size={14} color={COLORS.P} />
                  <span>Uptime:</span>
                  <span className="tabular-nums mono" style={{ color: "var(--text-primary)" }}>
                    {formatUptime(uptimeSeconds)}
                  </span>
                </div>
              </div>

              {telemetryLoading && !metrics ? (
                <div style={{ padding: 20, textAlign: "center", color: "var(--text-muted)", fontSize: 13 }}>
                  <span className="spinner spinner-sm" style={{ marginRight: 8, verticalAlign: "middle" }} />
                  Loading backend telemetry...
                </div>
              ) : metrics ? (
                <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                  {/* Operational Counters */}
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10 }}>
                    {[
                      { label: "Uptime", val: formatUptime(uptimeSeconds) },
                      { label: "Queue Length", val: queueLength },
                      { label: "DLQ Pending", val: dlqCount },
                      { label: "Alerts Created (Session)", val: sessionAlertsCreated },
                      { label: "Alert Retries", val: alertRetries },
                    ].map((item) => (
                      <div
                        key={item.label}
                        style={{
                          background: "var(--bg-subtle)",
                          borderRadius: 8,
                          padding: "11px 13px",
                          border: "1px solid var(--border-default)",
                        }}
                      >
                        <div className="tabular-nums" style={{ fontSize: 18, fontWeight: 700, color: COLORS.P }}>
                          {item.val}
                        </div>
                        <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 2 }}>
                          {item.label}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Dependencies */}
                  {depList.length > 0 && (
                    <div>
                      <h4 style={{ fontSize: 13, fontWeight: 700, color: "var(--text-secondary)", marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.04em" }}>
                        Dependencies
                      </h4>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 10 }}>
                        {depList.map((dep) => {
                          const st = getStatusBadgeStyle(dep.status);
                          const isHealthy = String(dep.status).toLowerCase() === "healthy";
                          return (
                            <div
                              key={dep.name}
                              style={{
                                background: "var(--bg-subtle)",
                                border: "1px solid var(--border-default)",
                                borderRadius: 8,
                                padding: "11px 14px",
                                display: "flex",
                                flexDirection: "column",
                                gap: 6,
                              }}
                            >
                              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                                <span style={{ fontSize: 13.5, fontWeight: 700, color: "var(--text-primary)", textTransform: "capitalize" }}>
                                  {dep.name}
                                </span>
                                <span
                                  className="badge"
                                  style={{
                                    background: st.bg,
                                    color: st.color,
                                    border: `1px solid ${st.border}`,
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: 4,
                                    textTransform: "capitalize",
                                  }}
                                >
                                  {isHealthy ? <CheckCircle2 size={11} /> : <AlertTriangle size={11} />}
                                  {dep.status || "unknown"}
                                </span>
                              </div>
                              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5, color: "var(--text-muted)" }}>
                                <span>Latency</span>
                                <span className="tabular-nums mono">
                                  {dep.latency_ms !== undefined && dep.latency_ms !== null
                                    ? `${dep.latency_ms} ms`
                                    : "—"}
                                </span>
                              </div>
                              {dep.details?.model && (
                                <div style={{ fontSize: 11.5, color: "var(--text-secondary)" }}>
                                  Model: <span className="mono">{dep.details.model}</span>
                                </div>
                              )}
                              {dep.error && (
                                <div style={{ fontSize: 11.5, color: "var(--danger)", wordBreak: "break-word" }}>
                                  {dep.error}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Circuit Breakers */}
                  {cbEntries.length > 0 && (
                    <div>
                      <h4 style={{ fontSize: 13, fontWeight: 700, color: "var(--text-secondary)", marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.04em" }}>
                        Circuit Breakers
                      </h4>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(185px, 1fr))", gap: 10 }}>
                        {cbEntries.map(([name, cb]) => {
                          const cbState = typeof cb === "object" ? cb.state : cb;
                          const st = getStatusBadgeStyle(cbState);
                          const isClosed = String(cbState).toLowerCase() === "closed";
                          return (
                            <div
                              key={name}
                              style={{
                                background: "var(--bg-subtle)",
                                border: "1px solid var(--border-default)",
                                borderRadius: 8,
                                padding: "11px 14px",
                                display: "flex",
                                flexDirection: "column",
                                gap: 6,
                              }}
                            >
                              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                                <span style={{ fontSize: 13, fontWeight: 700, color: "var(--text-primary)", textTransform: "capitalize" }}>
                                  {cb?.name || name}
                                </span>
                                <span
                                  className="badge"
                                  style={{
                                    background: st.bg,
                                    color: st.color,
                                    border: `1px solid ${st.border}`,
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: 4,
                                    textTransform: "capitalize",
                                  }}
                                >
                                  {isClosed ? <Activity size={11} /> : <XCircle size={11} />}
                                  {String(cbState || "unknown").replace(/_/g, " ")}
                                </span>
                              </div>
                              {typeof cb === "object" && cb !== null && (
                                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5, color: "var(--text-muted)" }}>
                                  <span>Failures: {cb.failure_count ?? 0}/{cb.failure_threshold ?? 5}</span>
                                  <span>OK: {cb.success_count ?? 0}</span>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Delivery & Severity Summary */}
                  {(deliveryEntries.length > 0 || severityBreakdown) && (
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12 }}>
                      {deliveryEntries.length > 0 && (
                        <div
                          style={{
                            background: "var(--bg-subtle)",
                            border: "1px solid var(--border-default)",
                            borderRadius: 8,
                            padding: "12px 14px",
                          }}
                        >
                          <div style={{ fontSize: 12, fontWeight: 700, color: "var(--text-secondary)", marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.04em" }}>
                            Notification Channels
                          </div>
                          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                            {deliveryEntries.map(([channel, stats]) => (
                              <div
                                key={channel}
                                style={{
                                  display: "flex",
                                  justifyContent: "space-between",
                                  fontSize: 12.5,
                                  color: "var(--text-primary)",
                                }}
                              >
                                <span style={{ fontWeight: 600, textTransform: "uppercase" }}>{channel}</span>
                                <span className="tabular-nums" style={{ color: "var(--text-muted)" }}>
                                  {stats.success ?? 0}/{stats.attempts ?? 0} sent
                                  {stats.failure ? ` · ${stats.failure} failed` : ""}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {severityBreakdown && (
                        <div
                          style={{
                            background: "var(--bg-subtle)",
                            border: "1px solid var(--border-default)",
                            borderRadius: 8,
                            padding: "12px 14px",
                          }}
                        >
                          <div style={{ fontSize: 12, fontWeight: 700, color: "var(--text-secondary)", marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.04em" }}>
                            Session Alerts by Severity
                          </div>
                          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                            {Object.entries(severityBreakdown).map(([sev, count]) => (
                              <div
                                key={sev}
                                style={{
                                  background: "var(--bg-surface)",
                                  border: "1px solid var(--border-default)",
                                  borderRadius: 6,
                                  padding: "6px 10px",
                                  fontSize: 12,
                                }}
                              >
                                <span style={{ textTransform: "capitalize", color: "var(--text-muted)" }}>{sev}: </span>
                                <span className="tabular-nums" style={{ fontWeight: 700, color: "var(--text-primary)" }}>
                                  {count ?? 0}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Failed Alert Deliveries */}
                  {failedAlerts.length > 0 && (
                    <div>
                      <h4 style={{ fontSize: 14, fontWeight: 700, color: "var(--danger)", marginBottom: 10, display: "flex", alignItems: "center", gap: 6 }}>
                        <ShieldAlert size={15} />
                        Failed Alert Deliveries ({failedAlerts.length})
                      </h4>
                      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                        {failedAlerts.map((al, idx) => (
                          <div
                            key={al.id || idx}
                            style={{
                              background: "var(--danger-bg)",
                              border: "1px solid var(--danger-border)",
                              borderRadius: 8,
                              padding: "10px 14px",
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              gap: 10,
                              flexWrap: "wrap",
                            }}
                          >
                            <div>
                              <div style={{ fontSize: 13, fontWeight: 600, color: "var(--danger)" }}>
                                {al.message || al.trigger || "Alert delivery failed"}
                              </div>
                              <div style={{ fontSize: 11.5, color: "var(--text-secondary)", marginTop: 2 }}>
                                Patient:{" "}
                                <span className="mono" title={al.patient_id}>
                                  {formatShortId(al.patient_id)}
                                </span>{" "}
                                · Attempts: {al.delivery_attempts ?? 0}
                              </div>
                            </div>
                            <span
                              className="badge"
                              style={{
                                background: "#FFFFFF",
                                color: "var(--danger)",
                                border: "1px solid var(--danger-border)",
                              }}
                            >
                              {al.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div style={{ padding: 14, fontSize: 13, color: "var(--text-muted)" }}>
                  Telemetry summary is currently unavailable.
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
