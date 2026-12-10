import React, { useContext, useState, useEffect } from "react";
import { AppContext } from "../../context/AppContextDef";
import { COLORS } from "../../constants/theme";
import { patientsApi, recordsApi } from "../../services/apiService";

export default function DoctorDashboard() {
  const { userData, localPatients, setLocalPatients, localRecords, setLocalRecords, backendOnline, syncPatients } = useContext(AppContext);
  const [prescribeModal, setPrescribeModal] = useState(null);
  const [prescriptionText, setPrescriptionText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Sync patient list from backend on mount
  useEffect(() => {
    if (backendOnline) syncPatients();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [backendOnline]);

  const handleStatusChange = async (patient, newStatus) => {
    // Optimistic UI update
    setLocalPatients(prev => prev.map(p => p.id === patient.id ? { ...p, status: newStatus } : p));
    
    if (backendOnline && patient.dbId) {
      try {
        await patientsApi.update(patient.dbId, { risk_level: newStatus.toLowerCase() });
      } catch (err) {
        console.warn("Failed to update patient status on backend", err);
        // Revert on failure
        syncPatients();
      }
    }
  };

  const handlePrescribeSubmit = async (e) => {
    e.preventDefault();
    if (!prescriptionText.trim()) return;
    setSubmitting(true);

    const newRecord = {
      icon: "◫",
      type: `Prescription: ${prescriptionText}`,
      date: new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }),
      doc: userData.name,
      status: "Active",
      sc: "#FAEEDA",
      tc: "#854F0B",
    };
    setLocalRecords([newRecord, ...localRecords]);

    // Persist to backend if online and patient has a DB ID
    if (backendOnline && prescribeModal?.dbId) {
      try {
        await recordsApi.create({
          patient_id: prescribeModal.dbId,
          record_type: "prescription",
          title: `Prescription: ${prescriptionText}`,
          physician_name: userData.name,
          notes: prescriptionText,
        });
      } catch {
        // Non-fatal — local record already added
      }
    }

    setPrescribeModal(null);
    setPrescriptionText("");
    setSubmitting(false);
  };

  return (
    <div style={{ position: "relative" }}>
      {prescribeModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
          <div style={{ background: "#fff", borderRadius: 20, padding: 24, width: "100%", maxWidth: 400 }}>
            <h3 style={{ fontFamily: "'Playfair Display',serif", fontSize: 20, color: "#1a2e25", marginBottom: 6 }}>Write Prescription</h3>
            <p style={{ fontSize: 13, color: "#7aaa94", fontFamily: "'DM Sans',sans-serif", marginBottom: 18 }}>
              Issuing medication for <strong>{prescribeModal.name}</strong>
              {backendOnline && prescribeModal.dbId && <span style={{ fontSize: 11, color: "#22c55e", marginLeft: 6 }}>● Will sync to backend</span>}
            </p>
            <form onSubmit={handlePrescribeSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <input
                autoFocus
                className="cinput"
                style={{ width: "100%", padding: "12px", borderRadius: 10 }}
                placeholder="e.g. Paracetamol 500mg, twice a day"
                value={prescriptionText}
                onChange={e => setPrescriptionText(e.target.value)}
              />
              <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
                <button type="button" onClick={() => setPrescribeModal(null)} className="hbtn" style={{ background: "#FEE2E2", color: "#DC2626", border: "none", padding: "10px 16px", borderRadius: 10, cursor: "pointer", fontWeight: 600 }}>Cancel</button>
                <button type="submit" disabled={submitting} className="hbtn" style={{ background: COLORS.P, color: "#fff", border: "none", padding: "10px 16px", borderRadius: 10, cursor: "pointer", fontWeight: 600, opacity: submitting ? 0.7 : 1 }}>
                  {submitting ? "Saving…" : "Issue Prescription"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="premium-banner" style={{ marginBottom: 24, color: "#fff" }}>
        <p style={{ fontSize: 13, opacity: .8, fontFamily: "'DM Sans',sans-serif", marginBottom: 4 }}>Welcome back,</p>
        <h2 style={{ fontFamily: "'Playfair Display',serif", fontSize: 26, fontWeight: 600, marginBottom: 8 }}>{userData.name}</h2>
        <p style={{ fontSize: 13, opacity: .75, fontFamily: "'DM Sans',sans-serif", maxWidth: 360, marginBottom: 18 }}>
          {localPatients.length} patient{localPatients.length !== 1 ? "s" : ""} in your directory
          {backendOnline && <span style={{ opacity: 0.8 }}> · Backend connected</span>}
        </p>
        <button className="hbtn" style={{ background: "#fff", color: COLORS.P, border: "none", padding: "9px 18px", borderRadius: 10, fontSize: 13, fontFamily: "'DM Sans',sans-serif", cursor: "pointer", fontWeight: 600 }}>Start Video Consultation</button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(148px,1fr))", gap: 14, marginBottom: 24 }}>
        {[
          { label: "Today's Patients", val: localPatients.length },
          { label: "Pending Reports", val: "3" },
          { label: "Prescriptions to sign", val: "12" },
        ].map(v => (
          <div key={v.label} className="vcard" style={{ background: "#fff", borderRadius: 16, padding: "18px", border: "1px solid #E0EDE7" }}>
            <div style={{ fontFamily: "'Playfair Display',serif", fontSize: 28, fontWeight: 600, color: COLORS.P }}>{v.val}</div>
            <div style={{ fontSize: 13, color: "#3d5a4e", fontFamily: "'DM Sans',sans-serif", marginTop: 5 }}>{v.label}</div>
          </div>
        ))}
      </div>

      <h3 style={{ fontFamily: "'Playfair Display',serif", fontSize: 18, color: "#1a2e25", marginBottom: 14 }}>
        My Patients Directory
        {backendOnline && <span style={{ fontSize: 11, fontFamily: "'DM Sans',sans-serif", fontWeight: 400, color: "#22c55e", marginLeft: 10 }}>● Live</span>}
      </h3>
      <div style={{ background: "#fff", borderRadius: 16, border: "1px solid #E0EDE7", overflow: "hidden" }}>
        {localPatients.map((p, i, arr) => (
          <div key={i} style={{ padding: "15px 20px", borderBottom: i < arr.length - 1 ? "1px solid #E8F2EE" : "none", display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
            <div style={{ width: 40, height: 40, background: COLORS.PL, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight:"bold", color: COLORS.P, flexShrink: 0 }}>
              {(p.name || "?").split(" ").map(n => n[0]).join("")}
            </div>
            <div style={{ flex: 1, minWidth: 150 }}>
              <div style={{ fontSize: 14, fontWeight: 500, color: "#1a2e25", fontFamily: "'DM Sans',sans-serif" }}>{p.name} <span style={{fontSize:11, color:"#888"}}>ID: {p.id}</span></div>
              <div style={{ fontSize: 12, color: "#7aaa94", fontFamily: "'DM Sans',sans-serif" }}>Last Visit: {p.lastVisit}</div>
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <select 
                value={p.status} 
                onChange={(e) => handleStatusChange(p, e.target.value)}
                style={{ 
                  fontSize: 11, 
                  background: p.status === "Critical" ? "#FEE2E2" : p.status === "Monitoring" ? "#FFF3CD" : COLORS.PL, 
                  color: p.status === "Critical" ? "#DC2626" : p.status === "Monitoring" ? "#856404" : COLORS.P, 
                  padding: "4px 8px", 
                  borderRadius: 20, 
                  fontFamily: "'DM Sans',sans-serif",
                  border: "none",
                  cursor: "pointer",
                  fontWeight: 600
                }}>
                <option value="Stable">Stable</option>
                <option value="Monitoring">Monitoring</option>
                <option value="Critical">Critical</option>
              </select>
              <button
                onClick={() => setPrescribeModal(p)}
                className="hbtn"
                style={{ fontSize: 11, background: COLORS.P, color: "#fff", border:"none", padding: "6px 14px", borderRadius: 20, cursor:"pointer", fontWeight: 600 }}>
                + Prescribe
              </button>
            </div>
          </div>
        ))}
        {localPatients.length === 0 && (
          <div style={{ padding: "20px", textAlign: "center", color: "#888", fontFamily: "'DM Sans',sans-serif", fontSize: 13 }}>No patients currently registered in your directory.</div>
        )}
      </div>
    </div>
  );
}
