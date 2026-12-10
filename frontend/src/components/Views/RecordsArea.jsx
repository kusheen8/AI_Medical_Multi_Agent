import React, { useContext, useRef, useEffect, useState } from "react";
import { AppContext } from "../../context/AppContextDef";
import { COLORS } from "../../constants/theme";
import { recordsApi, analysisApi } from "../../services/apiService";

export default function RecordsArea() {
  const { T, localRecords, setLocalRecords, userRole, userData, backendOnline } = useContext(AppContext);
  const fileInputRef = useRef(null);
  const [loading, setLoading] = useState(false);
  const [summaryModal, setSummaryModal] = useState(null); // { status: "processing", data: null }

  // Sync records from backend on mount when online
  useEffect(() => {
    const patientId = userData?.patientDbId || userData?.backendId;
    if (!backendOnline || !patientId) return;

    setLoading(true);
    recordsApi.listForPatient(patientId)
      .then(result => {
        if (result?.items?.length) {
          const mapped = result.items.map(r => ({
            icon: r.record_type === "prescription" ? "◫" : r.record_type === "lab_report" ? "🧪" : "📄",
            type: r.title || r.record_type,
            date: r.created_at
              ? new Date(r.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
              : "—",
            doc: r.physician_name || "System",
            status: r.analysis_result ? "Analyzed" : "On File",
            sc: r.risk_level === "high" ? "#FEE2E2" : r.risk_level === "medium" ? "#FFF3CD" : COLORS.PL,
            tc: r.risk_level === "high" ? "#DC2626" : r.risk_level === "medium" ? "#856404" : COLORS.P,
            dbId: r.id,
          }));
          setLocalRecords(mapped);
        }
      })
      .catch(() => { /* keep mock data on error */ })
      .finally(() => setLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [backendOnline, userData?.patientDbId, userData?.backendId]);

  const handleUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const newRecord = {
      icon: "📄",
      type: file.name,
      date: new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }),
      doc: "Self Uploaded",
      status: "Processing",
      sc: "#FFF3CD",
      tc: "#856404",
    };
    setLocalRecords([newRecord, ...localRecords]);

    // If backend is online, persist the record
    if (backendOnline && (userData?.patientDbId || userData?.backendId)) {
      try {
        await recordsApi.create({
          patient_id: userData.patientDbId || userData.backendId,
          record_type: "uploaded_document",
          title: file.name,
          physician_name: "Self Uploaded",
          notes: `Uploaded by patient on ${newRecord.date}`,
        });
      } catch {
        // Non-fatal: record still shows locally
      }
    }
  };

  const handleDownload = async (record) => {
    let content = "Simulated PDF Content for " + record.type;
    let fileName = record.type.replace(/\s+/g, "_") + ".pdf";
    let mimeType = "application/pdf";
    
    if (backendOnline && record.dbId) {
      try {
        const fullRecord = await recordsApi.get(record.dbId);
        content = JSON.stringify(fullRecord, null, 2);
        fileName = record.type.replace(/\s+/g, "_") + ".json";
        mimeType = "application/json";
      } catch (err) {
        console.warn("Could not fetch record details, falling back to mock", err);
      }
    }

    const blob = new Blob([content], { type: mimeType });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const generateHistorySummary = async () => {
    const patientId = userData?.patientDbId || userData?.backendId;
    if (!backendOnline || !patientId) {
      alert("Backend connection required for History Summarization.");
      return;
    }
    setSummaryModal({ status: "queued", data: null });
    try {
      const { task_id } = await analysisApi.submitHistory(patientId);
      setSummaryModal({ status: "processing", data: null });
      
      const finalTask = await analysisApi.pollUntilDone(task_id, {
        onProgress: (task) => setSummaryModal({ status: task.status, data: null, currentStatus: task.status }),
        maxMs: 180000, // 3 minutes for history summarization
      });

      if ((finalTask.status === "failed" || finalTask.status === "dead_letter") && finalTask.error) {
        setSummaryModal({ status: "error", data: finalTask.error });
        return;
      } else if (finalTask.status === "completed" && finalTask.result?.summary) {
        setSummaryModal({ status: "completed", data: finalTask.result });
      } else {
        setSummaryModal({ status: "error", data: "Failed to generate summary." });
      }
    } catch (err) {
      setSummaryModal({ status: "error", data: err.message });
    }
  };

  return (
    <div style={{ position: "relative" }}>
      {summaryModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
          <div style={{ background: "#fff", borderRadius: 20, padding: 30, width: "100%", maxWidth: 600, maxHeight: "80vh", overflowY: "auto" }}>
            <h3 style={{ fontFamily: "'Playfair Display',serif", fontSize: 22, color: "#1a2e25", marginBottom: 16 }}>Medical History Summary</h3>
            
            {summaryModal.status === "processing" || summaryModal.status === "queued" ? (
              <div style={{ textAlign: "center", padding: "40px 0" }}>
                <div className="spinner" style={{ margin: "0 auto 20px" }} />
                <p style={{ color: "#1a2e25", fontWeight: 600, marginBottom: 8 }}>AI is analyzing your history...</p>
                <div style={{ display: "inline-block", padding: "4px 12px", background: "#f0f5f3", borderRadius: 20, fontSize: 12, color: "#7aaa94", textTransform: "capitalize" }}>
                  Status: {summaryModal.currentStatus || summaryModal.status}
                </div>
                <p style={{ fontSize: 13, color: "#7aaa94", marginTop: 16 }}>This usually takes 1-3 minutes on CPU hardware.</p>
              </div>
            ) : summaryModal.status === "error" ? (
              <div style={{ color: "#DC2626", background: "#FEE2E2", padding: 16, borderRadius: 10, fontFamily: "'DM Sans',sans-serif" }}>
                Error: {summaryModal.data}
              </div>
            ) : (
              <div style={{ fontFamily: "'DM Sans',sans-serif", fontSize: 14, color: "#1a2e25", lineHeight: 1.6 }}>
                <div style={{ whiteSpace: "pre-wrap" }}>{summaryModal.data?.summary}</div>
                {summaryModal.data?.key_findings?.length > 0 && (
                  <div style={{ marginTop: 16 }}>
                    <h4 style={{ color: COLORS.P, marginBottom: 8 }}>Key Findings</h4>
                    <ul style={{ paddingLeft: 20, margin: 0 }}>
                      {summaryModal.data.key_findings.map((f, i) => <li key={i} style={{ marginBottom: 4 }}>{f}</li>)}
                    </ul>
                  </div>
                )}
              </div>
            )}
            
            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 24 }}>
              <button onClick={() => setSummaryModal(null)} className="hbtn" style={{ background: "#F3F4F6", color: "#374151", border: "none", padding: "8px 16px", borderRadius: 10, cursor: "pointer", fontWeight: 600 }}>Close</button>
            </div>
          </div>
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(130px,1fr))", gap: 14, marginBottom: 26 }}>
        {[
          { label: "Total Visits", val: "24", sub: "Since 2022" },
          { label: "Prescriptions", val: "8", sub: "Active: 2" },
          { label: "Lab Reports", val: localRecords.length, sub: backendOnline ? "From backend" : "Updated now" },
          { label: "Vaccinations", val: "6", sub: "Up to date" },
        ].map(s => (
          <div key={s.label} style={{ background: "#fff", borderRadius: 14, padding: "18px 16px", border: "1px solid #E0EDE7" }}>
            <div style={{ fontFamily: "'Playfair Display',serif", fontSize: 26, fontWeight: 600, color: COLORS.P, marginBottom: 2 }}>{s.val}</div>
            <div style={{ fontSize: 13, color: "#1a2e25", fontFamily: "'DM Sans',sans-serif", fontWeight: 500 }}>{s.label}</div>
            <div style={{ fontSize: 11, color: "#7aaa94", fontFamily: "'DM Sans',sans-serif", marginTop: 2 }}>{s.sub}</div>
          </div>
        ))}
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
        <h3 style={{ fontFamily: "'Playfair Display',serif", fontSize: 18, color: "#1a2e25" }}>
          {userRole === "doctor" ? "Patient Case Files" : T.recordsTitle}
          {backendOnline && <span style={{ fontSize: 11, fontFamily: "'DM Sans',sans-serif", fontWeight: 400, color: "#22c55e", marginLeft: 10 }}>● Live</span>}
        </h3>
        {userRole === "patient" && (
          <div style={{ display: "flex", gap: 10 }}>
            {backendOnline && (
              <button className="hbtn" onClick={generateHistorySummary} style={{ background: "#E6F5EE", color: COLORS.P, border: `1px solid ${COLORS.P}`, padding: "8px 16px", borderRadius: 10, fontSize: 13, cursor: "pointer", fontWeight: 600 }}>Generate Summary</button>
            )}
            <input type="file" accept=".pdf,.jpg,.png" ref={fileInputRef} onChange={handleUpload} style={{ display: "none" }} />
            <button className="hbtn" onClick={() => fileInputRef.current.click()} style={{ background: COLORS.P, color: "#fff", border: "none", padding: "8px 16px", borderRadius: 10, fontSize: 13, cursor: "pointer", fontWeight: 600 }}>+ Upload Report</button>
          </div>
        )}
      </div>

      <div style={{ background: "#fff", borderRadius: 16, border: "1px solid #E0EDE7", overflow: "hidden" }}>
        {loading ? (
          <div style={{ padding: 32, textAlign: "center", color: "#7aaa94", fontFamily: "'DM Sans',sans-serif", fontSize: 13 }}>
            <span style={{ display: "inline-block", width: 18, height: 18, border: `2px solid ${COLORS.P}`, borderTopColor: "transparent", borderRadius: "50%", animation: "spin 0.7s linear infinite", marginRight: 8, verticalAlign: "middle" }} />
            Loading records from backend…
          </div>
        ) : localRecords.length === 0 ? (
          <div style={{ padding: 32, textAlign: "center", color: "#7aaa94", fontFamily: "'DM Sans',sans-serif", fontSize: 13 }}>No records found. Upload your first report!</div>
        ) : (
          localRecords.map((r, i, arr) => (
            <div key={i} style={{ padding: "15px 20px", borderBottom: i < arr.length - 1 ? "1px solid #E8F2EE" : "none", display: "flex", alignItems: "center", gap: 14 }}>
              <div style={{ width: 40, height: 40, background: COLORS.PL, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, color: COLORS.P, flexShrink: 0 }}>{r.icon}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 500, color: "#1a2e25", fontFamily: "'DM Sans',sans-serif", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.type}</div>
                <div style={{ fontSize: 12, color: "#7aaa94", fontFamily: "'DM Sans',sans-serif", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.date} · {r.doc}</div>
              </div>
              <span style={{ fontSize: 11, background: r.sc, color: r.tc, padding: "4px 10px", borderRadius: 20, fontFamily: "'DM Sans',sans-serif", flexShrink: 0 }}>{r.status}</span>
              <button className="hbtn" onClick={() => handleDownload(r)} style={{ background: "#F0F5F3", border: "1px solid #D5E8E0", color: COLORS.P, padding: "5px 12px", borderRadius: 20, fontSize: 12, cursor: "pointer", fontWeight: 600, display: "flex", alignItems: "center", gap: 4 }}>
                <span>↓</span> <span className="hide-mobile">Download (.pdf)</span>
              </button>
            </div>
          ))
        )}
      </div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
