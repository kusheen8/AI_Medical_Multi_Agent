import React, { useContext, useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, CheckCircle2, FilePlus2, FileText, Search, Video } from "lucide-react";
import { AppContext } from "../../context/AppContextDef";
import { COLORS } from "../../constants/theme";
import { patientsApi, recordsApi, ensureFreshSession } from "../../services/apiService";
import Modal from "../Common/Modal";

const RISK_BADGES = {
  Critical: { bg: "var(--danger-bg)", color: "var(--danger)" },
  Monitoring: { bg: "var(--warning-bg)", color: "var(--warning)" },
  Stable: { bg: "var(--success-bg)", color: "var(--success)" },
};

const FREQUENCY_OPTIONS = [
  "Once daily",
  "Twice daily",
  "Three times daily",
  "Every 6 hours",
  "Every 8 hours",
  "At bedtime",
  "As needed (PRN)",
];

const INITIAL_RX_FORM = {
  medicationName: "",
  dosage: "",
  frequency: "Twice daily",
  duration: "",
  instructions: "",
};

function formatShortId(id) {
  if (!id) return "—";
  const str = String(id);
  if (/^[a-f0-9]{24}$/i.test(str)) {
    return `${str.slice(0, 6)}…${str.slice(-4)}`;
  }
  return str;
}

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
  const navigate = useNavigate();

  const [prescribeModal, setPrescribeModal] = useState(null);
  const [rxForm, setRxForm] = useState(INITIAL_RX_FORM);
  const [allergiesLoading, setAllergiesLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [videoModalOpen, setVideoModalOpen] = useState(false);
  const [videoPatient, setVideoPatient] = useState("");
  const [rosterScope, setRosterScope] = useState("mine"); // "mine" | "all"
  const [searchQuery, setSearchQuery] = useState("");
  const [riskFilter, setRiskFilter] = useState("all");

  useEffect(() => {
    if (backendOnline) syncPatients();
  }, [backendOnline, syncPatients]);

  const openPrescribeModal = async (patient) => {
    setRxForm(INITIAL_RX_FORM);
    setPrescribeModal(patient);

    if (backendOnline && patient.dbId && !Array.isArray(patient.allergies)) {
      setAllergiesLoading(true);
      try {
        const full = await patientsApi.get(patient.dbId);
        const allergies = Array.isArray(full?.allergies) ? full.allergies : [];
        const medications = Array.isArray(full?.medications) ? full.medications : [];
        const conditions = Array.isArray(full?.conditions) ? full.conditions : patient.conditions || [];
        setPrescribeModal((prev) =>
          prev && prev.dbId === patient.dbId
            ? { ...prev, allergies, medications, conditions }
            : prev
        );
        setLocalPatients((prev) =>
          prev.map((p) =>
            p.dbId === patient.dbId ? { ...p, allergies, medications, conditions } : p
          )
        );
      } catch {
        // Non-fatal; fallback to empty allergies
      } finally {
        setAllergiesLoading(false);
      }
    }
  };

  const closePrescribeModal = () => {
    setPrescribeModal(null);
    setRxForm(INITIAL_RX_FORM);
    setAllergiesLoading(false);
  };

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
    const medName = rxForm.medicationName.trim();
    const dosage = rxForm.dosage.trim();
    const frequency = rxForm.frequency.trim();
    const duration = rxForm.duration.trim();
    const instructions = rxForm.instructions.trim();

    if (!medName || !dosage || !frequency || !duration || !prescribeModal) return;
    setSubmitting(true);

    const rxSummary = `${medName} ${dosage} — ${frequency}, for ${duration}${
      instructions ? ` (${instructions})` : ""
    }`;

    const newRecord = {
      kind: "prescription",
      type: `Prescription: ${medName} ${dosage}`,
      date: new Date().toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      }),
      doc: userData.name,
      status: "Active",
      sc: "var(--warning-bg)",
      tc: "var(--warning)",
      notes: rxSummary,
    };
    setLocalRecords((prev) => [newRecord, ...prev]);

    if (backendOnline && prescribeModal.dbId) {
      try {
        await ensureFreshSession();
        await recordsApi.create({
          patient_id: prescribeModal.dbId,
          symptoms: `Prescription order: ${rxSummary}`,
          analysis_result: rxSummary,
          risk_level: "low",
          record_type: "prescription",
          title: `Prescription: ${medName} ${dosage}`,
          physician_name: userData.name,
          notes: rxSummary,
          entities: {
            medication: medName,
            dosage,
            frequency,
            duration,
            ...(instructions ? { instructions } : {}),
          },
        });
        notify(`Prescription issued for ${prescribeModal.name}.`, "success");
      } catch (err) {
        notify(`Added locally; backend sync failed (${err.message}).`, "error");
      }
    } else {
      notify(`Prescription recorded for ${prescribeModal.name} (demo mode).`, "info");
    }

    closePrescribeModal();
    setSubmitting(false);
  };

  const handleStartConsult = (e) => {
    e.preventDefault();
    const target = videoPatient || localPatients[0]?.name || "Patient";
    notify(`Telehealth consultation room opened for ${target}.`, "success");
    setVideoModalOpen(false);
  };

  const myPatients = useMemo(
    () => localPatients.filter((p) => p.assignedDoctor && p.assignedDoctor === userData.name),
    [localPatients, userData.name]
  );

  const scopedPatients =
    rosterScope === "mine" && myPatients.length > 0 ? myPatients : localPatients;

  const visiblePatients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedPatients.filter((p) => {
      if (riskFilter !== "all" && p.status !== riskFilter) return false;
      if (!q) return true;
      const condText = Array.isArray(p.conditions) ? p.conditions.join(" ").toLowerCase() : "";
      return (
        (p.name || "").toLowerCase().includes(q) ||
        String(p.id || "").toLowerCase().includes(q) ||
        (p.assignedDoctor || "").toLowerCase().includes(q) ||
        condText.includes(q)
      );
    });
  }, [scopedPatients, searchQuery, riskFilter]);

  const criticalCount = scopedPatients.filter((p) => p.status === "Critical").length;
  const monitoringCount = scopedPatients.filter((p) => p.status === "Monitoring").length;

  const modalAllergies = Array.isArray(prescribeModal?.allergies)
    ? prescribeModal.allergies.filter(Boolean)
    : [];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {/* Write Prescription Modal */}
      <Modal
        open={Boolean(prescribeModal)}
        onClose={closePrescribeModal}
        title="Write Prescription"
        subtitle={
          prescribeModal
            ? `Issuing medication order for ${prescribeModal.name}`
            : ""
        }
        maxWidth={480}
      >
        <form onSubmit={handlePrescribeSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {/* Clinical Allergy Warning */}
          {allergiesLoading ? (
            <div
              style={{
                padding: "10px 12px",
                borderRadius: 8,
                background: "var(--bg-subtle)",
                border: "1px solid var(--border-default)",
                fontSize: 12.5,
                color: "var(--text-muted)",
              }}
            >
              Checking patient allergy profile...
            </div>
          ) : modalAllergies.length > 0 ? (
            <div
              role="alert"
              style={{
                padding: "11px 14px",
                borderRadius: 8,
                background: "var(--danger-bg)",
                border: "1px solid var(--danger-border)",
                display: "flex",
                alignItems: "flex-start",
                gap: 10,
              }}
            >
              <AlertTriangle size={17} color="var(--danger)" style={{ flexShrink: 0, marginTop: 1 }} />
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: "var(--danger)" }}>
                  Known Allergies: {modalAllergies.join(", ")}
                </div>
                <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 2 }}>
                  Verify drug compatibility and cross-reactivity before prescribing.
                </div>
              </div>
            </div>
          ) : (
            <div
              style={{
                padding: "9px 12px",
                borderRadius: 8,
                background: "var(--success-bg)",
                border: "1px solid var(--success-border)",
                display: "flex",
                alignItems: "center",
                gap: 8,
                fontSize: 12.5,
                fontWeight: 600,
                color: "var(--success)",
              }}
            >
              <CheckCircle2 size={15} style={{ flexShrink: 0 }} />
              No known drug allergies (NKDA) on file
            </div>
          )}

          <div>
            <label className="field-label" htmlFor="rx-med-name">Medication Name</label>
            <input
              id="rx-med-name"
              autoFocus
              required
              className="field-input"
              placeholder="e.g. Paracetamol"
              value={rxForm.medicationName}
              onChange={(e) => setRxForm({ ...rxForm, medicationName: e.target.value })}
            />
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div>
              <label className="field-label" htmlFor="rx-dosage">Dosage</label>
              <input
                id="rx-dosage"
                required
                className="field-input"
                placeholder="e.g. 500mg"
                value={rxForm.dosage}
                onChange={(e) => setRxForm({ ...rxForm, dosage: e.target.value })}
              />
            </div>

            <div>
              <label className="field-label" htmlFor="rx-frequency">Frequency</label>
              <select
                id="rx-frequency"
                required
                className="field-input"
                value={rxForm.frequency}
                onChange={(e) => setRxForm({ ...rxForm, frequency: e.target.value })}
              >
                {FREQUENCY_OPTIONS.map((freq) => (
                  <option key={freq} value={freq}>
                    {freq}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div>
              <label className="field-label" htmlFor="rx-duration">Duration</label>
              <input
                id="rx-duration"
                required
                className="field-input"
                placeholder="e.g. 7 days"
                value={rxForm.duration}
                onChange={(e) => setRxForm({ ...rxForm, duration: e.target.value })}
              />
            </div>

            <div>
              <label className="field-label" htmlFor="rx-notes">Instructions (Optional)</label>
              <input
                id="rx-notes"
                className="field-input"
                placeholder="e.g. After meals"
                value={rxForm.instructions}
                onChange={(e) => setRxForm({ ...rxForm, instructions: e.target.value })}
              />
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 4 }}>
            <button type="button" onClick={closePrescribeModal} className="btn btn-secondary">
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
          { label: rosterScope === "mine" && myPatients.length > 0 ? "My Patients" : "Total Patients", val: scopedPatients.length, color: COLORS.P },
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

          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <div style={{ position: "relative", minWidth: 200 }}>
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
                aria-label="Search patient roster"
                className="field-input"
                placeholder="Search name, ID, condition..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{ paddingLeft: 30, paddingTop: 6, paddingBottom: 6, fontSize: 12.5 }}
              />
            </div>

            <select
              aria-label="Filter roster by risk level"
              className="field-input"
              value={riskFilter}
              onChange={(e) => setRiskFilter(e.target.value)}
              style={{ width: "auto", paddingTop: 6, paddingBottom: 6, fontSize: 12.5 }}
            >
              <option value="all">All risks</option>
              <option value="Critical">Critical</option>
              <option value="Monitoring">Monitoring</option>
              <option value="Stable">Stable</option>
            </select>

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
            const patientTargetId = p.dbId || p.id;
            const hasConditions = Array.isArray(p.conditions) && p.conditions.length > 0;
            const hasAllergies = Array.isArray(p.allergies) && p.allergies.length > 0;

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

                <div style={{ flex: 1, minWidth: 180 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <span style={{ fontSize: 14, fontWeight: 600, color: "var(--text-primary)" }}>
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
                        padding: "1px 6px",
                        fontWeight: 500,
                      }}
                    >
                      {formatShortId(p.id)}
                    </span>
                    {hasAllergies && (
                      <span
                        className="badge"
                        title={`Allergies: ${p.allergies.join(", ")}`}
                        style={{
                          background: "var(--danger-bg)",
                          color: "var(--danger)",
                          fontSize: 11,
                        }}
                      >
                        Allergy: {p.allergies[0]}
                        {p.allergies.length > 1 ? ` +${p.allergies.length - 1}` : ""}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 12.5, color: "var(--text-muted)", marginTop: 2 }}>
                    Updated {p.lastVisit}
                    {p.assignedDoctor ? ` · ${p.assignedDoctor}` : ""}
                    {hasConditions ? ` · ${p.conditions.slice(0, 2).join(", ")}` : ""}
                  </div>
                </div>

                <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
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
                    onClick={() =>
                      navigate(`/records?patientId=${encodeURIComponent(patientTargetId)}`)
                    }
                    className="btn btn-secondary"
                    style={{ padding: "6px 11px", fontSize: 12 }}
                  >
                    <FileText size={13} />
                    Records
                  </button>

                  <button
                    type="button"
                    onClick={() => openPrescribeModal(p)}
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

          {visiblePatients.length === 0 && (
            <div style={{ padding: 28, textAlign: "center", color: "var(--text-muted)", fontSize: 13.5 }}>
              {localPatients.length === 0
                ? "No patients currently registered."
                : "No patients match the selected filters."}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
