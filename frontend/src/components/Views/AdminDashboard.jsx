import React, { useContext, useState, useEffect } from "react";
import { UserPlus } from "lucide-react";
import { AppContext } from "../../context/AppContextDef";
import { COLORS } from "../../constants/theme";
import { patientsApi, healthApi, adminApi, alertsApi, doctorsApi } from "../../services/apiService";
import ConfirmModal from "../Common/ConfirmModal";

export default function AdminDashboard() {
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
  const [confirmAction, setConfirmAction] = useState(null);

  useEffect(() => {
    if (!backendOnline) return;
    let active = true;

    syncPatients();
    syncDoctors();
    healthApi.check().then((d) => active && setHealthData(d)).catch(() => null);
    adminApi.healthSummary().then((d) => active && setMetrics(d)).catch(() => null);
    alertsApi
      .listFailed()
      .then((res) => {
        if (!active) return;
        if (Array.isArray(res)) setFailedAlerts(res);
        else if (res?.items) setFailedAlerts(res.items);
      })
      .catch(() => null);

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
      const doc = localDoctors[confirmAction.index];
      setLocalDoctors((prev) => prev.filter((_, i) => i !== confirmAction.index));
      if (backendOnline && doc?.dbId) {
        doctorsApi.delete(doc.dbId).catch(() => null);
      }
      notify(`Removed ${doc?.name || "clinician"} from directory.`, "info");
    } else if (confirmAction.type === "patient") {
      const patient = localPatients[confirmAction.index];
      setLocalPatients((prev) => prev.filter((_, i) => i !== confirmAction.index));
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
          <div style={{ fontSize: 12, fontWeight: 600, color: COLORS.P, textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 4 }}>
            Operations Hub
          </div>
          <h2 style={{ fontSize: 22, fontWeight: 700, color: "var(--text-primary)" }}>
            System Administration
          </h2>
          <p style={{ fontSize: 13.5, color: "var(--text-muted)", marginTop: 4 }}>
            Signed in as {userData.name} · API status: {systemHealthLabel}
          </p>
        </div>

        <button type="button" className="btn btn-primary" onClick={() => setShowAddDoc((v) => !v)}>
          <UserPlus size={15} />
          Add Clinician
        </button>
      </div>

      {/* Stats */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 14 }}>
        {[
          { label: "Clinicians", val: localDoctors.length },
          { label: "Active Patients", val: localPatients.length },
          { label: "API Health", val: systemHealthLabel },
          ...(metrics
            ? [
                { label: "Tasks Queued", val: metrics.queue_length ?? "0" },
                { label: "Total Alerts", val: metrics.total_alerts ?? "0" },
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

      {/* Add Clinician Form */}
      {showAddDoc && (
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

      {/* Clinicians & Patients */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 20 }}>
        <section>
          <h3 style={{ fontSize: 16, fontWeight: 700, color: "var(--text-primary)", marginBottom: 10 }}>
            Clinician Directory
          </h3>
          <div className="card" style={{ overflow: "hidden" }}>
            {localDoctors.map((d, i, arr) => (
              <div
                key={`${d.name}-${i}`}
                style={{
                  padding: "13px 16px",
                  borderBottom: i < arr.length - 1 ? "1px solid var(--border-default)" : "none",
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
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
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 600, color: "var(--text-primary)" }}>{d.name}</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{d.spec}</div>
                </div>
                <button
                  type="button"
                  onClick={() => setConfirmAction({ type: "doctor", index: i, name: d.name })}
                  className="btn btn-danger-soft"
                  style={{ padding: "5px 10px", fontSize: 11.5 }}
                >
                  Revoke
                </button>
              </div>
            ))}
            {localDoctors.length === 0 && (
              <div style={{ padding: 24, textAlign: "center", color: "var(--text-muted)", fontSize: 13 }}>
                No clinicians registered.
              </div>
            )}
          </div>
        </section>

        <section>
          <h3 style={{ fontSize: 16, fontWeight: 700, color: "var(--text-primary)", marginBottom: 10 }}>
            Patient Registry
          </h3>
          <div className="card" style={{ overflow: "hidden" }}>
            {localPatients.map((p, i, arr) => {
              const initials = (p.name || "?")
                .split(" ")
                .filter(Boolean)
                .map((n) => n[0])
                .join("")
                .slice(0, 2);
              return (
                <div
                  key={p.id || i}
                  style={{
                    padding: "13px 16px",
                    borderBottom: i < arr.length - 1 ? "1px solid var(--border-default)" : "none",
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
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
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 600, color: "var(--text-primary)" }}>{p.name}</div>
                    <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                      <span className="mono">{p.id}</span> · {p.status}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setConfirmAction({ type: "patient", index: i, name: p.name })}
                    className="btn btn-danger-soft"
                    style={{ padding: "5px 10px", fontSize: 11.5 }}
                  >
                    Delete
                  </button>
                </div>
              );
            })}
            {localPatients.length === 0 && (
              <div style={{ padding: 24, textAlign: "center", color: "var(--text-muted)", fontSize: 13 }}>
                No patients registered.
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Live Metrics */}
      {backendOnline && metrics && (
        <section className="card" style={{ padding: 20 }}>
          <h3 style={{ fontSize: 16, fontWeight: 700, color: "var(--text-primary)", marginBottom: 14 }}>
            Backend Telemetry
          </h3>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12 }}>
            {Object.entries(metrics).map(
              ([key, val]) =>
                typeof val !== "object" && (
                  <div
                    key={key}
                    style={{
                      background: "var(--bg-subtle)",
                      borderRadius: 8,
                      padding: "12px 14px",
                      border: "1px solid var(--border-default)",
                    }}
                  >
                    <div className="tabular-nums" style={{ fontSize: 20, fontWeight: 700, color: COLORS.P }}>
                      {val ?? "—"}
                    </div>
                    <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 2, textTransform: "capitalize" }}>
                      {key.replace(/_/g, " ")}
                    </div>
                  </div>
                )
            )}
          </div>

          {failedAlerts.length > 0 && (
            <div style={{ marginTop: 18 }}>
              <h4 style={{ fontSize: 14, fontWeight: 700, color: "var(--danger)", marginBottom: 10 }}>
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
                        Patient: <span className="mono">{al.patient_id}</span> · Attempts: {al.delivery_attempts ?? 0}
                      </div>
                    </div>
                    <span className="badge" style={{ background: "#FFFFFF", color: "var(--danger)", border: "1px solid var(--danger-border)" }}>
                      {al.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
