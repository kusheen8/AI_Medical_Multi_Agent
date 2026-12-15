import React, { useContext, useRef, useEffect, useState, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  FlaskConical,
  Pill,
  Sparkles,
  Upload,
  UserCheck,
} from "lucide-react";
import { AppContext } from "../../context/AppContextDef";
import { COLORS } from "../../constants/theme";
import { recordsApi, analysisApi, patientsApi, exportsApi } from "../../services/apiService";
import PdfExportModal from "../Common/PdfExportModal";
import Modal from "../Common/Modal";
import MarkdownText from "../Common/MarkdownText";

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

function RecordTypeIcon({ kind }) {
  if (kind === "prescription") return <Pill size={17} />;
  if (kind === "lab_report") return <FlaskConical size={17} />;
  return <FileText size={17} />;
}

export default function RecordsArea() {
  const {
    T,
    localRecords,
    setLocalRecords,
    localPatients,
    syncPatients,
    userRole,
    userData,
    backendOnline,
    notify,
  } = useContext(AppContext);
  const [searchParams, setSearchParams] = useSearchParams();
  const fileInputRef = useRef(null);
  const [loading, setLoading] = useState(false);
  const [summaryModal, setSummaryModal] = useState(null);
  const [detailModal, setDetailModal] = useState(null);
  const [pdfRequest, setPdfRequest] = useState(null);
  const [selectedDoctorPatientId, setSelectedDoctorPatientId] = useState(
    () => searchParams.get("patientId") || ""
  );
  const [patientDetailsById, setPatientDetailsById] = useState({});

  const isDoctor = userRole === "doctor";
  const urlPatientId = searchParams.get("patientId") || "";

  useEffect(() => {
    if (isDoctor && backendOnline) {
      syncPatients();
    }
  }, [isDoctor, backendOnline, syncPatients]);

  const activeDoctorPatient = useMemo(() => {
    if (!isDoctor || localPatients.length === 0) return null;
    const candidate = urlPatientId || selectedDoctorPatientId;
    if (candidate) {
      const match = localPatients.find(
        (p) => (p.dbId || p.id) === candidate || p.id === candidate
      );
      if (match) return match;
    }
    return localPatients[0];
  }, [isDoctor, localPatients, urlPatientId, selectedDoctorPatientId]);

  const patientId = isDoctor
    ? activeDoctorPatient?.dbId || activeDoctorPatient?.id || null
    : userData?.patientDbId || userData?.backendId || null;

  // Fetch full patient details (allergies, conditions, etc.) for clinician banner if not already loaded
  useEffect(() => {
    if (!isDoctor || !backendOnline || !activeDoctorPatient?.dbId) return;
    const targetId = activeDoctorPatient.dbId;
    if (Array.isArray(activeDoctorPatient.allergies) || patientDetailsById[targetId]) {
      return;
    }

    let active = true;
    patientsApi
      .get(targetId)
      .then((full) => {
        if (!active || !full) return;
        setPatientDetailsById((prev) => ({ ...prev, [targetId]: full }));
      })
      .catch(() => null);

    return () => {
      active = false;
    };
  }, [isDoctor, backendOnline, activeDoctorPatient, patientDetailsById]);

  useEffect(() => {
    if (!backendOnline || !patientId) return;
    let active = true;

    const load = async () => {
      setLoading(true);
      try {
        const result = await recordsApi.listForPatient(patientId);
        if (active && Array.isArray(result?.items)) {
          const mapped = result.items.map((r) => ({
            kind: r.record_type || "document",
            type: r.title || r.symptoms || r.record_type || "Clinical Record",
            date: r.created_at
              ? new Date(r.created_at).toLocaleDateString("en-GB", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })
              : "—",
            doc: r.physician_name || "Clinical System",
            status: r.analysis_result ? "Analyzed" : "On File",
            sc:
              r.risk_level === "high" || r.risk_level === "critical"
                ? "var(--danger-bg)"
                : r.risk_level === "medium"
                ? "var(--warning-bg)"
                : COLORS.PL,
            tc:
              r.risk_level === "high" || r.risk_level === "critical"
                ? "var(--danger)"
                : r.risk_level === "medium"
                ? "var(--warning)"
                : COLORS.P,
            notes: r.analysis_result || r.notes || "",
            analysis: r.analysis_result || null,
            attachmentName: r.attachment_name || null,
            attachmentMime: r.attachment_mime || null,
            attachmentData: r.attachment_data || null,
            dbId: r.id,
          }));
          setLocalRecords(mapped);
        }
      } catch {
        if (active && isDoctor) {
          setLocalRecords([]);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    load();
    return () => {
      active = false;
    };
  }, [backendOnline, patientId, setLocalRecords, isDoctor]);

  const handleDoctorPatientChange = (e) => {
    const nextId = e.target.value;
    setSelectedDoctorPatientId(nextId);
    if (nextId) {
      setSearchParams({ patientId: nextId }, { replace: true });
    } else {
      setSearchParams({}, { replace: true });
    }
  };

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";

    const todayStr = new Date().toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

    let attachmentData = null;
    if (file.size <= 2 * 1024 * 1024) {
      attachmentData = await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : null);
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(file);
      });
    } else {
      notify("File exceeds 2 MB attachment limit; saving metadata only.", "info");
    }

    const newRecord = {
      kind: "uploaded_document",
      type: file.name,
      date: todayStr,
      doc: "Patient Uploaded",
      status: "Uploaded",
      sc: COLORS.PL,
      tc: COLORS.P,
      notes: `Uploaded (${Math.max(1, Math.round(file.size / 1024))} KB) on ${todayStr}`,
      attachmentName: attachmentData ? file.name : null,
      attachmentMime: attachmentData ? file.type : null,
      attachmentData,
    };

    if (backendOnline && patientId) {
      try {
        const created = await recordsApi.create({
          patient_id: patientId,
          symptoms: `Uploaded document: ${file.name}`,
          record_type: "uploaded_document",
          title: file.name,
          physician_name: "Patient Uploaded",
          notes: newRecord.notes,
          attachment_name: newRecord.attachmentName,
          attachment_mime: newRecord.attachmentMime,
          attachment_data: attachmentData,
        });
        newRecord.dbId = created?.id;
        newRecord.status = "Synced";
        notify("Medical record saved to database.", "success");
      } catch {
        notify("Saved locally; backend sync failed.", "info");
      }
    } else {
      notify("Record added to local demo session.", "info");
    }

    setLocalRecords((prev) => [newRecord, ...prev]);
  };

  const handleViewDetails = async (record) => {
    if (backendOnline && record.dbId) {
      try {
        const full = await recordsApi.get(record.dbId);
        setDetailModal({ ...record, fullData: full });
        return;
      } catch {
        // Fallback to local summary
      }
    }
    setDetailModal(record);
  };

  const handleExport = async (record) => {
    let payload = {
      title: record.type,
      date: record.date,
      clinician: record.doc,
      status: record.status,
      notes: record.notes || "No additional clinical notes attached.",
    };
    let attachmentUrl = record.attachmentData || null;
    let attachmentName = record.attachmentName || record.type;

    if (backendOnline && record.dbId) {
      try {
        payload = await recordsApi.get(record.dbId);
        if (payload?.attachment_data) {
          attachmentUrl = payload.attachment_data;
          attachmentName = payload.attachment_name || attachmentName;
        }
      } catch {
        // Fallback to local payload
      }
    }

    if (attachmentUrl) {
      const link = document.createElement("a");
      link.href = attachmentUrl;
      link.download = attachmentName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      notify(`Downloaded ${attachmentName}`, "success");
      return;
    }

    const fileName = `${record.type.replace(/[^a-zA-Z0-9_-]+/g, "_")}.json`;
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(link.href);
    notify(`Exported ${fileName}`, "success");
  };

  // Records stored on the server export as PDF; local demo entries keep the file download.
  const exportRecord = (record) => {
    if (!backendOnline || !record.dbId) return handleExport(record);
    const data = record.fullData?.attachment_data || record.attachmentData;
    setPdfRequest({
      path: exportsApi.record(record.dbId),
      title: record.type,
      original: data ? { data, name: record.attachmentName || record.type } : null,
    });
  };

  const patientSummaryButton = backendOnline && patientId && (
    <button
      type="button"
      className="btn btn-soft"
      onClick={() => setPdfRequest({ path: exportsApi.patientSummary(patientId), title: "Patient Summary" })}
    >
      <FileText size={15} />
      Patient Summary PDF
    </button>
  );

  const generateHistorySummary = async () => {
    if (!backendOnline || !patientId) {
      notify("Connect to the backend and link a patient profile to generate a clinical summary.", "info");
      return;
    }
    setSummaryModal({ status: "queued", data: null });
    try {
      const { task_id } = await analysisApi.submitHistory(patientId);
      setSummaryModal({ status: "processing", data: null });

      const finalTask = await analysisApi.pollUntilDone(task_id, {
        onProgress: (task) =>
          setSummaryModal({ status: task.status, data: null, currentStatus: task.status }),
        ollamaTimeoutMs: 120000,
        maxMs: 180000,
      });

      if ((finalTask.status === "failed" || finalTask.status === "dead_letter") && finalTask.error) {
        setSummaryModal({ status: "error", data: finalTask.error });
      } else if (
        finalTask.status === "completed" &&
        finalTask.result &&
        (finalTask.result.clinical_context ||
          finalTask.result.summary ||
          finalTask.result.patterns?.length ||
          finalTask.result.key_events?.length)
      ) {
        setSummaryModal({ status: "completed", data: finalTask.result, taskId: task_id });
      } else {
        setSummaryModal({ status: "error", data: "Summary generation did not return content." });
      }
    } catch (err) {
      setSummaryModal({ status: "error", data: err.message });
    }
  };

  const prescriptionCount = localRecords.filter(
    (r) => r.kind === "prescription" || String(r.type).toLowerCase().includes("prescription")
  ).length;
  const analyzedCount = localRecords.filter(
    (r) => r.status === "Analyzed" || r.status === "Reviewed"
  ).length;

  const selectedDetail = activeDoctorPatient?.dbId
    ? patientDetailsById[activeDoctorPatient.dbId]
    : null;
  const selectedAllergies = Array.isArray(selectedDetail?.allergies)
    ? selectedDetail.allergies
    : Array.isArray(activeDoctorPatient?.allergies)
    ? activeDoctorPatient.allergies
    : null;
  const selectedRiskStyle =
    RISK_STYLES[activeDoctorPatient?.status] || RISK_STYLES.Stable;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {/* Summary Modal */}
      <Modal
        open={Boolean(summaryModal)}
        onClose={() => setSummaryModal(null)}
        title="Medical History Summary"
        subtitle={
          isDoctor && activeDoctorPatient
            ? `Synthesized clinical overview for ${activeDoctorPatient.name}`
            : "Synthesized clinical overview from patient records"
        }
        maxWidth={580}
      >
        {summaryModal?.status === "processing" || summaryModal?.status === "queued" ? (
          <div style={{ textAlign: "center", padding: "32px 0" }}>
            <div className="spinner" style={{ margin: "0 auto 14px" }} />
            <p style={{ color: "var(--text-primary)", fontWeight: 600, marginBottom: 6 }}>
              Generating longitudinal summary...
            </p>
            <span className="badge" style={{ background: "var(--bg-subtle)", color: "var(--text-secondary)", textTransform: "capitalize" }}>
              Status: {summaryModal.currentStatus || summaryModal.status}
            </span>
          </div>
        ) : summaryModal?.status === "error" ? (
          <div
            role="alert"
            style={{
              color: "var(--danger)",
              background: "var(--danger-bg)",
              border: "1px solid var(--danger-border)",
              padding: 14,
              borderRadius: 8,
              fontSize: 13.5,
              display: "flex",
              flexDirection: "column",
              gap: 10,
            }}
          >
            <div>{summaryModal.data}</div>
            <div>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={generateHistorySummary}
                style={{ padding: "6px 12px", fontSize: 12 }}
              >
                Retry Summary
              </button>
            </div>
          </div>
        ) : (
          <div style={{ fontSize: 13.5, color: "var(--text-primary)", display: "flex", flexDirection: "column", gap: 14 }}>
            {(summaryModal?.data?.clinical_context || summaryModal?.data?.summary) && (
              <MarkdownText text={summaryModal.data.clinical_context || summaryModal.data.summary} />
            )}
            {summaryModal?.data?.patterns?.length > 0 && (
              <div style={{ paddingTop: 12, borderTop: "1px solid var(--border-default)" }}>
                <h4 style={{ fontSize: 13, fontWeight: 700, color: COLORS.P, marginBottom: 8 }}>
                  Observed Patterns
                </h4>
                <ul style={{ paddingLeft: 18, margin: 0, display: "flex", flexDirection: "column", gap: 4 }}>
                  {summaryModal.data.patterns.map((p, i) => (
                    <li key={i}>{p}</li>
                  ))}
                </ul>
              </div>
            )}
            {summaryModal?.data?.key_events?.length > 0 && (
              <div style={{ paddingTop: 12, borderTop: "1px solid var(--border-default)" }}>
                <h4 style={{ fontSize: 13, fontWeight: 700, color: COLORS.P, marginBottom: 8 }}>
                  Key Clinical Events
                </h4>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {summaryModal.data.key_events.map((ev, i) => (
                    <div
                      key={i}
                      style={{
                        background: "var(--bg-subtle)",
                        border: "1px solid var(--border-default)",
                        borderRadius: 8,
                        padding: "8px 12px",
                        fontSize: 12.5,
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontWeight: 600 }}>
                        <span className="mono">{ev.date || "—"}</span>
                        {ev.significance && (
                          <span style={{ textTransform: "uppercase", fontSize: 11, color: COLORS.P }}>
                            {ev.significance}
                          </span>
                        )}
                      </div>
                      <div style={{ marginTop: 2, color: "var(--text-secondary)" }}>{ev.event}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {summaryModal?.data?.key_findings?.length > 0 && (
              <div style={{ paddingTop: 12, borderTop: "1px solid var(--border-default)" }}>
                <h4 style={{ fontSize: 13, fontWeight: 700, color: COLORS.P, marginBottom: 8 }}>
                  Key Findings
                </h4>
                <ul style={{ paddingLeft: 18, margin: 0, display: "flex", flexDirection: "column", gap: 4 }}>
                  {summaryModal.data.key_findings.map((f, i) => (
                    <li key={i}>{f}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 20 }}>
          {summaryModal?.status === "completed" && summaryModal.taskId && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() =>
                setPdfRequest({ path: exportsApi.analysis(summaryModal.taskId), title: "Medical History Report" })
              }
            >
              <Download size={14} />
              Export PDF
            </button>
          )}
          <button type="button" onClick={() => setSummaryModal(null)} className="btn btn-secondary">
            Close
          </button>
        </div>
      </Modal>

      {/* Record Detail Modal */}
      <Modal
        open={Boolean(detailModal)}
        onClose={() => setDetailModal(null)}
        title={detailModal?.type || "Record Details"}
        subtitle={`${detailModal?.date || "—"} · ${detailModal?.doc || "Clinical System"}`}
        maxWidth={520}
      >
        {detailModal && (
          <div style={{ display: "flex", flexDirection: "column", gap: 14, fontSize: 13.5 }}>
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <span className="badge" style={{ background: detailModal.sc, color: detailModal.tc }}>
                {detailModal.status}
              </span>
              {detailModal.dbId && (
                <code
                  className="mono"
                  title={detailModal.dbId}
                  style={{ fontSize: 11.5, color: "var(--text-muted)" }}
                >
                  ID: {formatShortId(detailModal.dbId)}
                </code>
              )}
            </div>

            <div
              style={{
                background: "var(--bg-subtle)",
                border: "1px solid var(--border-default)",
                borderRadius: 8,
                padding: 14,
                color: "var(--text-primary)",
                lineHeight: 1.55,
              }}
            >
              {detailModal.fullData?.notes || detailModal.notes || "No clinical notes recorded for this entry."}
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => handleExport(detailModal)}
              >
                <Download size={14} />
                {detailModal.attachmentData || detailModal.fullData?.attachment_data ? "Original file" : "Export JSON"}
              </button>
              {backendOnline && detailModal.dbId && (
                <button type="button" className="btn btn-soft" onClick={() => exportRecord(detailModal)}>
                  <FileText size={14} />
                  Export PDF
                </button>
              )}
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setDetailModal(null)}
              >
                Done
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Clinician Patient Selector & Banner */}
      {isDoctor && (
        <div
          className="clinical-header-card"
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: 16,
            flexWrap: "wrap",
          }}
        >
          <div style={{ flex: 1, minWidth: 240 }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                fontSize: 12,
                fontWeight: 600,
                color: COLORS.P,
                textTransform: "uppercase",
                letterSpacing: "0.05em",
                marginBottom: 4,
              }}
            >
              <UserCheck size={14} />
              Viewing Patient Case Files
            </div>

            {activeDoctorPatient ? (
              <>
                <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                  <h2 style={{ fontSize: 21, fontWeight: 700, color: "var(--text-primary)" }}>
                    {activeDoctorPatient.name}
                  </h2>
                  <span
                    className="mono"
                    title={patientId || ""}
                    style={{
                      fontSize: 11.5,
                      color: "var(--text-muted)",
                      background: "var(--bg-subtle)",
                      border: "1px solid var(--border-default)",
                      borderRadius: 4,
                      padding: "2px 7px",
                    }}
                  >
                    {formatShortId(patientId)}
                  </span>
                  <span
                    className="badge"
                    style={{
                      background: selectedRiskStyle.bg,
                      color: selectedRiskStyle.color,
                      border: `1px solid ${selectedRiskStyle.border}`,
                    }}
                  >
                    {activeDoctorPatient.status}
                  </span>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
                  {selectedAllergies === null ? (
                    <span style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
                      Allergies: Not loaded
                    </span>
                  ) : selectedAllergies.length > 0 ? (
                    <span
                      role="alert"
                      className="badge"
                      style={{
                        background: "var(--danger-bg)",
                        color: "var(--danger)",
                        border: "1px solid var(--danger-border)",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 5,
                        fontSize: 12,
                      }}
                    >
                      <AlertTriangle size={12} />
                      Allergies: {selectedAllergies.join(", ")}
                    </span>
                  ) : (
                    <span
                      className="badge"
                      style={{
                        background: "var(--success-bg)",
                        color: "var(--success)",
                        border: "1px solid var(--success-border)",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 5,
                        fontSize: 12,
                      }}
                    >
                      <CheckCircle2 size={12} />
                      No known drug allergies (NKDA)
                    </span>
                  )}

                  {activeDoctorPatient.assignedDoctor && (
                    <span style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
                      · Assigned: {activeDoctorPatient.assignedDoctor}
                    </span>
                  )}
                </div>
              </>
            ) : (
              <p style={{ fontSize: 13.5, color: "var(--text-muted)" }}>
                No patients available in the roster.
              </p>
            )}
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 8, minWidth: 240, flex: "0 1 300px" }}>
            <label className="field-label" htmlFor="clinician-patient-select" style={{ marginBottom: 0 }}>
              Switch Patient Case
            </label>
            <select
              id="clinician-patient-select"
              className="field-input"
              value={patientId || ""}
              onChange={handleDoctorPatientChange}
              disabled={localPatients.length === 0}
            >
              {localPatients.length === 0 ? (
                <option value="">No patients available</option>
              ) : (
                localPatients.map((p) => {
                  const idVal = p.dbId || p.id;
                  return (
                    <option key={idVal} value={idVal}>
                      {p.name} ({p.status}) · {formatShortId(idVal)}
                    </option>
                  );
                })
              )}
            </select>

            {patientSummaryButton}
            {backendOnline && patientId && (
              <button type="button" className="btn btn-soft" onClick={generateHistorySummary}>
                <Sparkles size={15} />
                Summarize History
              </button>
            )}
          </div>
        </div>
      )}

      {/* Summary Stats */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 14 }}>
        {[
          { label: "Total Records", val: localRecords.length, sub: backendOnline ? "Synced" : "Demo dataset" },
          { label: "Prescriptions", val: prescriptionCount, sub: "Medication orders" },
          { label: "Reviewed / Analyzed", val: analyzedCount, sub: "Clinician or AI reviewed" },
        ].map((s) => (
          <div key={s.label} className="card" style={{ padding: "16px 18px" }}>
            <div className="tabular-nums" style={{ fontSize: 24, fontWeight: 700, color: COLORS.P }}>
              {s.val}
            </div>
            <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text-primary)", marginTop: 2 }}>
              {s.label}
            </div>
            <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 2 }}>{s.sub}</div>
          </div>
        ))}
      </div>

      {/* Actions & Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <h2 style={{ fontSize: 17, fontWeight: 700, color: "var(--text-primary)" }}>
            {isDoctor ? "Patient Case Files" : T.recordsTitle}
          </h2>
          {backendOnline && (
            <span className="badge" style={{ background: "var(--success-bg)", color: "var(--success)" }}>
              Synced
            </span>
          )}
        </div>

        {userRole === "patient" && (
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            {patientSummaryButton}
            {backendOnline && (
              <button type="button" className="btn btn-soft" onClick={generateHistorySummary}>
                <Sparkles size={15} />
                Summarize History
              </button>
            )}
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              ref={fileInputRef}
              onChange={handleUpload}
              style={{ display: "none" }}
            />
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={15} />
              Upload Record
            </button>
          </div>
        )}
      </div>

      {/* Records List */}
      <div className="card" style={{ overflow: "hidden" }}>
        {loading ? (
          <div style={{ padding: 32, textAlign: "center", color: "var(--text-muted)", fontSize: 13.5 }}>
            <span className="spinner spinner-sm" style={{ marginRight: 8, verticalAlign: "middle" }} />
            Loading medical records...
          </div>
        ) : localRecords.length === 0 ? (
          <div style={{ padding: 36, textAlign: "center", color: "var(--text-muted)", fontSize: 13.5 }}>
            {isDoctor
              ? "No medical records on file for this patient yet."
              : "No records on file yet. Upload a lab report or prescription to get started."}
          </div>
        ) : (
          localRecords.map((r, i, arr) => (
            <div
              key={r.dbId || `${r.type}-${i}`}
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
                  color: COLORS.P,
                  flexShrink: 0,
                }}
              >
                <RecordTypeIcon kind={r.kind} />
              </div>

              <div style={{ flex: 1, minWidth: 180 }}>
                <div style={{ fontSize: 14, fontWeight: 600, color: "var(--text-primary)" }}>
                  {r.type}
                </div>
                <div style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
                  {r.date} · {r.doc}
                </div>
              </div>

              <span className="badge" style={{ background: r.sc, color: r.tc }}>
                {r.status}
              </span>

              <div style={{ display: "flex", gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => handleViewDetails(r)}
                  style={{ padding: "6px 10px", fontSize: 12 }}
                >
                  <Eye size={13} />
                  View
                </button>
                <button
                  type="button"
                  className="btn btn-soft"
                  onClick={() => exportRecord(r)}
                  style={{ padding: "6px 10px", fontSize: 12 }}
                >
                  <Download size={13} />
                  Export
                </button>
              </div>
            </div>
          ))
        )}
      </div>
      <PdfExportModal request={pdfRequest} onClose={() => setPdfRequest(null)} />
    </div>
  );
}
