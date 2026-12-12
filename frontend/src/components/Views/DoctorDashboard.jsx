import React, { useContext, useState, useEffect } from "react";
import { FilePlus2, Video } from "lucide-react";
import { AppContext } from "../../context/AppContextDef";
import { COLORS } from "../../constants/theme";
import { patientsApi, recordsApi } from "../../services/apiService";
import Modal from "../Common/Modal";

const RISK_BADGES = {
  Critical: { bg: "var(--danger-bg)", color: "var(--danger)" },
  Monitoring: { bg: "var(--warning-bg)", color: "var(--warning)" },
  Stable: { bg: "var(--success-bg)", color: "var(--success)" },
};

export default function DoctorDashboard() {
  const {
    userData,
    localPatients,
    setLocalPatients,
    setLocalRecords,
    backendOnline,
    syncPatients,
    notify,
  } = useContext(AppContext);

  const [prescribeModal, setPrescribeModal] = useState(null);
  const [prescriptionText, setPrescriptionText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [videoModalOpen, setVideoModalOpen] = useState(false);
  const [videoPatient, setVideoPatient] = useState("");
  const [rosterScope, setRosterScope] = useState("mine"); // "mine" | "all"

  useEffect(() => {
    if (backendOnline) syncPatients();
  }, [backendOnline, syncPatients]);

  const handleStatusChange = async (patient, newStatus) => {
    setLocalPatients((prev) =>
      prev.map((p) => (p.id === patient.id ? { ...p, status: newStatus } : p))
    );

    if (backendOnline && patient.dbId) {
      try {
        await patientsApi.update(patient.dbId, { risk_level: newStatus.toLowerCase() });
        notify(`Updated ${patient.name} status to ${newStatus}.`, "success");
      } catch {
        notify("Could not persist status change to backend; reverting.", "error");
        syncPatients();
      }
    } else {
      notify(`Updated ${patient.name} status to ${newStatus} (demo mode).`, "info");
    }
  };

  const handlePrescribeSubmit = async (e) => {
    e.preventDefault();
    if (!prescriptionText.trim() || !prescribeModal) return;
    setSubmitting(true);

    const newRecord = {
      kind: "prescription",
      type: `Prescription: ${prescriptionText.trim()}`,
      date: new Date().toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      }),
      doc: userData.name,
      status: "Active",
      sc: "var(--warning-bg)",
      tc: "var(--warning)",
      notes: prescriptionText.trim(),
    };
    setLocalRecords((prev) => [newRecord, ...prev]);

    if (backendOnline && prescribeModal.dbId) {
      const rxText = prescriptionText.trim();
      try {
        await recordsApi.create({
          patient_id: prescribeModal.dbId,
          symptoms: `Prescription order: ${rxText}`,
          analysis_result: rxText,
          risk_level: "low",
          record_type: "prescription",
          title: `Prescription: ${rxText}`,
          physician_name: userData.name,
          notes: rxText,
        });
        notify(`Prescription issued for ${prescribeModal.name}.`, "success");
      } catch (err) {
        notify(`Added locally; backend sync failed (${err.message}).`, "error");
      }
    } else {
      notify(`Prescription recorded for ${prescribeModal.name} (demo mode).`, "info");
    }

    setPrescribeModal(null);
    setPrescriptionText("");
    setSubmitting(false);
  };

  const handleStartConsult = (e) => {
    e.preventDefault();
    const target = videoPatient || localPatients[0]?.name || "Patient";
    notify(`Telehealth consultation room opened for ${target}.`, "success");
    setVideoModalOpen(false);
  };

  const myPatients = localPatients.filter(
    (p) => p.assignedDoctor && p.assignedDoctor === userData.name
  );
  const visiblePatients =
    rosterScope === "mine" && myPatients.length > 0 ? myPatients : localPatients;

  const criticalCount = visiblePatients.filter((p) => p.status === "Critical").length;
  const monitoringCount = visiblePatients.filter((p) => p.status === "Monitoring").length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {/* Write Prescription Modal */}
      <Modal
        open={Boolean(prescribeModal)}
        onClose={() => setPrescribeModal(null)}
        title="Write Prescription"
        subtitle={
          prescribeModal
            ? `Issuing medication order for ${prescribeModal.name}`
            : ""
        }
        maxWidth={430}
      >
        <form onSubmit={handlePrescribeSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div>
            <label className="field-label" htmlFor="rx-text">Medication &amp; Dosage</label>
            <input
              id="rx-text"
              autoFocus
              required
              className="field-input"
              placeholder="e.g. Paracetamol 500mg, twice daily after meals"
              value={prescriptionText}
              onChange={(e) => setPrescriptionText(e.target.value)}
            />
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
            <button type="button" onClick={() => setPrescribeModal(null)} className="btn btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn btn-primary">
              {submitting ? "Saving..." : "Issue Prescription"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Video Consultation Modal */}
      <Modal
        open={videoModalOpen}
        onClose={() => setVideoModalOpen(false)}
        title="Start Video Consultation"
        subtitle="Select a patient from your roster to initiate a telehealth session."
        maxWidth={400}
      >
        <form onSubmit={handleStartConsult} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div>
            <label className="field-label" htmlFor="video-patient">Patient</label>
            <select
              id="video-patient"
              className="field-input"
              value={videoPatient || localPatients[0]?.name || ""}
              onChange={(e) => setVideoPatient(e.target.value)}
            >
              {localPatients.map((p) => (
                <option key={p.id} value={p.name}>
                  {p.name} ({p.status})
                </option>
              ))}
            </select>
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setVideoModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={localPatients.length === 0}>
              <Video size={14} />
              Launch Room
            </button>
          </div>
        </form>
      </Modal>

      {/* Header Card */}
      <div className="clinical-header-card">
        <div>
          <div style={{ fontSize: 12, fontWeight: 600, color: COLORS.P, textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 4 }}>
            Clinician Workspace
          </div>
          <h2 style={{ fontSize: 22, fontWeight: 700, color: "var(--text-primary)" }}>
            {userData.name}
          </h2>
          <p style={{ fontSize: 13.5, color: "var(--text-muted)", marginTop: 4 }}>
            {localPatients.length} patient{localPatients.length !== 1 ? "s" : ""} under active care
          </p>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setVideoModalOpen(true)}
          disabled={localPatients.length === 0}
        >
          <Video size={15} />
          Start Video Consultation
        </button>
      </div>

      {/* KPIs */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 14 }}>
        {[
          { label: rosterScope === "mine" && myPatients.length > 0 ? "My Patients" : "Total Patients", val: visiblePatients.length, color: COLORS.P },
          { label: "Critical Priority", val: criticalCount, color: "var(--danger)" },
          { label: "Under Monitoring", val: monitoringCount, color: "var(--warning)" },
        ].map((v) => (
          <div key={v.label} className="card" style={{ padding: "16px 18px" }}>
            <div className="tabular-nums" style={{ fontSize: 24, fontWeight: 700, color: v.color }}>
              {v.val}
            </div>
            <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text-secondary)", marginTop: 4 }}>
              {v.label}
            </div>
          </div>
        ))}
      </div>

      {/* Patients Directory */}
      <section>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 12, flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <h3 style={{ fontSize: 16, fontWeight: 700, color: "var(--text-primary)" }}>
              Patient Roster
            </h3>
            {backendOnline && (
              <span className="badge" style={{ background: "var(--success-bg)", color: "var(--success)" }}>
                Synced
              </span>
            )}
          </div>
          {myPatients.length > 0 && (
            <div style={{ display: "flex", gap: 6 }}>
              <button
                type="button"
                className={`chip-btn${rosterScope === "mine" ? " selected" : ""}`}
                onClick={() => setRosterScope("mine")}
              >
                My Patients ({myPatients.length})
              </button>
              <button
                type="button"
                className={`chip-btn${rosterScope === "all" ? " selected" : ""}`}
                onClick={() => setRosterScope("all")}
              >
                All Patients ({localPatients.length})
              </button>
            </div>
          )}
        </div>

        <div className="card" style={{ overflow: "hidden" }}>
          {visiblePatients.map((p, i, arr) => {
            const badge = RISK_BADGES[p.status] || RISK_BADGES.Stable;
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
                  padding: "14px 18px",
                  borderBottom: i < arr.length - 1 ? "1px solid var(--border-default)" : "none",
                  display: "flex",
                  alignItems: "center",
                  gap: 14,
                  flexWrap: "wrap",
                }}
              >
                <div
                  style={{
                    width: 38,
                    height: 38,
                    background: COLORS.PL,
                    borderRadius: 8,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 13,
                    fontWeight: 700,
                    color: COLORS.P,
                    flexShrink: 0,
                  }}
                >
                  {initials}
                </div>

                <div style={{ flex: 1, minWidth: 160 }}>
                  <div style={{ fontSize: 14, fontWeight: 600, color: "var(--text-primary)" }}>
                    {p.name}{" "}
                    <span className="mono" style={{ fontSize: 11.5, color: "var(--text-muted)", fontWeight: 400 }}>
                      {p.id}
                    </span>
                  </div>
                  <div style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
                    Last Updated: {p.lastVisit}
                    {p.assignedDoctor && ` · ${p.assignedDoctor}`}
                  </div>
                </div>

                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <select
                    aria-label={`Risk status for ${p.name}`}
                    value={p.status}
                    onChange={(e) => handleStatusChange(p, e.target.value)}
                    style={{
                      fontSize: 12,
                      background: badge.bg,
                      color: badge.color,
                      padding: "6px 10px",
                      borderRadius: 999,
                      border: "1px solid transparent",
                      cursor: "pointer",
                      fontWeight: 600,
                    }}
                  >
                    <option value="Stable">Stable</option>
                    <option value="Monitoring">Monitoring</option>
                    <option value="Critical">Critical</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => setPrescribeModal(p)}
                    className="btn btn-primary"
                    style={{ padding: "6px 12px", fontSize: 12 }}
                  >
                    <FilePlus2 size={13} />
                    Prescribe
                  </button>
                </div>
              </div>
            );
          })}

          {localPatients.length === 0 && (
            <div style={{ padding: 28, textAlign: "center", color: "var(--text-muted)", fontSize: 13.5 }}>
              No patients currently registered.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
