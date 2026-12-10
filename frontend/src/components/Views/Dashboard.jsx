import React, { useContext, useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { AppContext } from "../../context/AppContextDef";
import { AGENT_KEYS, AGENT_COLORS, AGENT_ICONS, SYMPTOMS, COLORS } from "../../constants/theme";
import { APPOINTMENTS } from "../../data/mockData";
import { vitalsApi } from "../../services/apiService";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";

export default function Dashboard() {
  const { T, setShowSOS, setActiveAgent, agentStatus, selSymptoms, setSelSymptoms, userData, backendOnline } = useContext(AppContext);
  const navigate = useNavigate();

  const [liveVitals, setLiveVitals] = useState(null);
  const [vitalsHistory, setVitalsHistory] = useState([]);
  const [showVitalsModal, setShowVitalsModal] = useState(false);
  const [vitalsForm, setVitalsForm] = useState({
    heart_rate: 72, blood_pressure_sys: 120, blood_pressure_dia: 80, spo2: 98, temperature: 98.6
  });
  const [savingVitals, setSavingVitals] = useState(false);

  const handleSymptomAnalyze = () => {
    setActiveAgent("symptom");
    navigate("/chat");
  };

  const fetchVitals = useCallback(async () => {
    const patientId = userData?.patientDbId || userData?.backendId;
    if (backendOnline && patientId) {
      try {
        const res = await vitalsApi.listByPatient(patientId, 1, 7);
        const items = res.items || [];
        setVitalsHistory(items.reverse()); // Oldest to newest for chart
        if (items.length > 0) {
          setLiveVitals(items[items.length - 1]); // Last item is the newest after reverse
        }
      } catch (err) {
        console.error("Failed to fetch vitals", err);
      }
    }
  }, [backendOnline, userData?.patientDbId, userData?.backendId]);

  useEffect(() => {
    fetchVitals();
  }, [fetchVitals]);

  const submitVitals = async (e) => {
    e.preventDefault();
    const patientId = userData?.patientDbId || userData?.backendId;
    if (!backendOnline || !patientId) return alert("Must be connected to backend and have a patient ID.");
    setSavingVitals(true);
    try {
      await vitalsApi.create({
        patient_id: patientId,
        heart_rate: Number(vitalsForm.heart_rate),
        blood_pressure_sys: Number(vitalsForm.blood_pressure_sys),
        blood_pressure_dia: Number(vitalsForm.blood_pressure_dia),
        spo2: Number(vitalsForm.spo2),
        temperature: Number(vitalsForm.temperature),
      });
      setShowVitalsModal(false);
      fetchVitals();
    } catch (err) {
      alert("Failed to save vitals: " + err.message);
    } finally {
      setSavingVitals(false);
    }
  };

  const chartData = vitalsHistory.map(v => ({
    time: new Date(v.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    hr: v.heart_rate,
    sys: v.blood_pressure_sys,
    dia: v.blood_pressure_dia
  }));

  return (
    <div>
      {/* Vitals Modal */}
      {showVitalsModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
          <div style={{ background: "#fff", borderRadius: 20, padding: 30, width: "100%", maxWidth: 400 }}>
            <h3 style={{ fontFamily: "'Playfair Display',serif", fontSize: 22, color: "#1a2e25", marginBottom: 16 }}>Log Vitals</h3>
            <form onSubmit={submitVitals} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div style={{ display: "flex", gap: 10 }}>
                <div style={{ flex: 1 }}><label style={{ fontSize: 12, color: "#7aaa94" }}>Heart Rate (bpm)</label>
                  <input type="number" required value={vitalsForm.heart_rate} onChange={e => setVitalsForm({ ...vitalsForm, heart_rate: e.target.value })} className="cinput" style={{ width: "100%", padding: 10, borderRadius: 10 }} />
                </div>
                <div style={{ flex: 1 }}><label style={{ fontSize: 12, color: "#7aaa94" }}>SpO₂ (%)</label>
                  <input type="number" required value={vitalsForm.spo2} onChange={e => setVitalsForm({ ...vitalsForm, spo2: e.target.value })} className="cinput" style={{ width: "100%", padding: 10, borderRadius: 10 }} />
                </div>
              </div>
              <div style={{ display: "flex", gap: 10 }}>
                <div style={{ flex: 1 }}><label style={{ fontSize: 12, color: "#7aaa94" }}>BP Systolic</label>
                  <input type="number" required value={vitalsForm.blood_pressure_sys} onChange={e => setVitalsForm({ ...vitalsForm, blood_pressure_sys: e.target.value })} className="cinput" style={{ width: "100%", padding: 10, borderRadius: 10 }} />
                </div>
                <div style={{ flex: 1 }}><label style={{ fontSize: 12, color: "#7aaa94" }}>BP Diastolic</label>
                  <input type="number" required value={vitalsForm.blood_pressure_dia} onChange={e => setVitalsForm({ ...vitalsForm, blood_pressure_dia: e.target.value })} className="cinput" style={{ width: "100%", padding: 10, borderRadius: 10 }} />
                </div>
              </div>
              <div><label style={{ fontSize: 12, color: "#7aaa94" }}>Temperature (°F)</label>
                <input type="number" step="0.1" required value={vitalsForm.temperature} onChange={e => setVitalsForm({ ...vitalsForm, temperature: e.target.value })} className="cinput" style={{ width: "100%", padding: 10, borderRadius: 10 }} />
              </div>
              <div style={{ display: "flex", gap: 10, marginTop: 10 }}>
                <button type="button" onClick={() => setShowVitalsModal(false)} className="hbtn" style={{ flex: 1, background: "#f0f5f3", color: "#374151", padding: 12, borderRadius: 10, border: "none" }}>Cancel</button>
                <button type="submit" disabled={savingVitals} className="hbtn" style={{ flex: 1, background: COLORS.P, color: "#fff", padding: 12, borderRadius: 10, border: "none" }}>{savingVitals ? "Saving..." : "Save Vitals"}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="premium-banner" style={{ marginBottom: 24, color: "#fff" }}>
        <p style={{ fontSize: 13, opacity: .8, fontFamily: "'DM Sans',sans-serif", marginBottom: 4 }}>{T.greeting}</p>
        <h2 style={{ fontFamily: "'Playfair Display',serif", fontSize: 26, fontWeight: 600, marginBottom: 8 }}>{userData.name}</h2>
        <p style={{ fontSize: 13, opacity: .75, fontFamily: "'DM Sans',sans-serif", maxWidth: 360, marginBottom: 18 }}>{T.greetSub}</p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button className="hbtn" onClick={() => navigate("/chat")}
            style={{ background: "rgba(255,255,255,.18)", color: "#fff", border: "1px solid rgba(255,255,255,.35)", padding: "9px 18px", borderRadius: 10, fontSize: 13, fontFamily: "'DM Sans',sans-serif", cursor: "pointer" }}>
            {T.chatWithAI}
          </button>
          <button className="hbtn" onClick={() => setShowSOS(true)}
            style={{ background: "#E24B4A", color: "#fff", border: "none", padding: "9px 18px", borderRadius: 10, fontSize: 13, fontFamily: "'DM Sans',sans-serif", cursor: "pointer", fontWeight: 700, display: "flex", alignItems: "center", gap: 6 }}>
            🆘 {T.sosTitle}
          </button>
        </div>
      </div>

      {/* Live agent strip */}
      <div style={{ display: "flex", gap: 10, overflowX: "auto", paddingBottom: 8, marginBottom: 24 }}>
        {AGENT_KEYS.map(key => {
          const ag = T.agents[key], st = agentStatus[key];
          return (
            <div key={key} className="agcard"
              onClick={() => { setActiveAgent(key); navigate("/chat"); }}
              style={{ background: "#fff", border: `1px solid ${AGENT_COLORS[key]}30`, borderRadius: 16, padding: "14px 16px", flexShrink: 0, minWidth: 128, textAlign: "center" }}>
              <div style={{ fontSize: 24, color: AGENT_COLORS[key], marginBottom: 6 }}>{AGENT_ICONS[key]}</div>
              <div style={{ fontSize: 12, fontWeight: 500, color: "#1a2e25", fontFamily: "'DM Sans',sans-serif", marginBottom: 4 }}>{ag.name}</div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 4 }}>
                <span style={{ width: 6, height: 6, borderRadius: "50%", background: st === "processing" ? "#EF9F27" : AGENT_COLORS[key], display: "inline-block", animation: st === "processing" ? "blink .6s infinite" : "none" }} />
                <span style={{ fontSize: 10, color: "#7aaa94", fontFamily: "'DM Sans',sans-serif" }}>{st === "processing" ? "Processing…" : T.online}</span>
              </div>
            </div>
          );
        })}
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
        <h3 style={{ fontFamily: "'Playfair Display',serif", fontSize: 18, color: "#1a2e25" }}>{T.vitalsTitle}</h3>
        <button className="hbtn" onClick={() => setShowVitalsModal(true)} style={{ background: COLORS.P, color: "#fff", border: "none", padding: "6px 14px", borderRadius: 10, fontSize: 12, fontWeight: 600 }}>+ Log Vitals</button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(148px,1fr))", gap: 14, marginBottom: 24 }}>
        {[
          { label: "Heart Rate", value: liveVitals?.heart_rate || "--", unit: "bpm", icon: "♥" },
          { label: "Blood Pressure", value: liveVitals ? `${liveVitals.blood_pressure_sys}/${liveVitals.blood_pressure_dia}` : "--/--", unit: "mmHg", icon: "◎" },
          { label: "SpO₂", value: liveVitals?.spo2 || "--", unit: "%", icon: "◈" },
          { label: "Temperature", value: liveVitals?.temperature || "--", unit: "°F", icon: "◉" },
        ].map(v => (
          <div key={v.label} className="vcard" style={{ background: "#fff", borderRadius: 16, padding: "18px", border: "1px solid #E0EDE7" }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
              <span style={{ fontSize: 20, color: COLORS.P }}>{v.icon}</span>
              <span style={{ fontSize: 10, background: COLORS.PL, color: COLORS.P, padding: "3px 8px", borderRadius: 20, fontFamily: "'DM Sans',sans-serif" }}>Live</span>
            </div>
            <div style={{ fontFamily: "'Playfair Display',serif", fontSize: 22, fontWeight: 600, color: "#1a2e25" }}>{v.value}</div>
            <div style={{ fontSize: 11, color: "#7aaa94", fontFamily: "'DM Sans',sans-serif", marginTop: 2 }}>{v.unit}</div>
            <div style={{ fontSize: 12, color: "#3d5a4e", fontFamily: "'DM Sans',sans-serif", marginTop: 5 }}>{v.label}</div>
          </div>
        ))}
      </div>

      {vitalsHistory.length > 1 && (
        <div style={{ background: "#fff", borderRadius: 20, padding: "22px", border: "1px solid #E0EDE7", marginBottom: 24 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
            <h3 style={{ fontFamily: "'Playfair Display',serif", fontSize: 18, color: "#1a2e25" }}>Vitals Trend</h3>
            <button className="hbtn" onClick={() => { setActiveAgent("cardio"); navigate("/chat"); }} style={{ background: COLORS.PL, color: COLORS.P, border: "none", padding: "6px 14px", borderRadius: 10, fontSize: 12, fontWeight: 600 }}>Analyze Trend</button>
          </div>
          <div style={{ height: 200, width: "100%" }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 5, right: 5, left: -20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E0EDE7" />
                <XAxis dataKey="time" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#7aaa94" }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#7aaa94" }} />
                <Tooltip contentStyle={{ borderRadius: 10, border: "none", boxShadow: "0 4px 12px rgba(0,0,0,0.1)" }} />
                <Line type="monotone" dataKey="hr" name="Heart Rate" stroke={COLORS.P} strokeWidth={3} dot={{ r: 4, fill: COLORS.P, strokeWidth: 0 }} />
                <Line type="monotone" dataKey="sys" name="BP Sys" stroke="#E24B4A" strokeWidth={3} dot={{ r: 4, fill: "#E24B4A", strokeWidth: 0 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <div style={{ background: "#fff", borderRadius: 20, padding: "22px", border: "1px solid #E0EDE7", marginBottom: 24 }}>
        <h3 style={{ fontFamily: "'Playfair Display',serif", fontSize: 18, color: "#1a2e25", marginBottom: 4 }}>{T.symptomTitle}</h3>
        <p style={{ fontSize: 12, color: "#7aaa94", fontFamily: "'DM Sans',sans-serif", marginBottom: 14 }}>{T.symptomSub}</p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
          {SYMPTOMS.map(s => (
            <div key={s} className="chip"
              onClick={() => setSelSymptoms(p => p.includes(s) ? p.filter(x => x !== s) : [...p, s])}
              style={{
                padding: "7px 14px", borderRadius: 30, fontSize: 13, fontFamily: "'DM Sans',sans-serif",
                border: `1.5px solid ${selSymptoms.includes(s) ? COLORS.P : "#D5E8E0"}`,
                background: selSymptoms.includes(s) ? COLORS.PL : "#FAFDFB",
                color: selSymptoms.includes(s) ? COLORS.P : "#3d5a4e",
                fontWeight: selSymptoms.includes(s) ? 500 : 400
              }}>
              {s}
            </div>
          ))}
        </div>
        {selSymptoms.length > 0 && (
          <button className="hbtn" onClick={handleSymptomAnalyze}
            style={{ background: COLORS.P, color: "#fff", border: "none", padding: "10px 22px", borderRadius: 10, fontSize: 13, fontFamily: "'DM Sans',sans-serif", cursor: "pointer", fontWeight: 500 }}>
            {T.analyzeBtn}
          </button>
        )}
      </div>

      <h3 style={{ fontFamily: "'Playfair Display',serif", fontSize: 18, color: "#1a2e25", marginBottom: 14 }}>{T.appointmentsTitle}</h3>
      <div style={{ background: "#fff", borderRadius: 16, border: "1px solid #E0EDE7", overflow: "hidden" }}>
        {APPOINTMENTS.map((a, i, arr) => (
          <div key={i} style={{ padding: "16px 20px", borderBottom: i < arr.length - 1 ? "1px solid #E8F2EE" : "none", display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{ width: 46, height: 46, background: COLORS.PL, borderRadius: 12, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              <span style={{ fontSize: 9, color: COLORS.P, fontFamily: "'DM Sans',sans-serif", textTransform: "uppercase" }}>{a.date.split(" ")[0]}</span>
              <span style={{ fontSize: 16, fontWeight: 600, color: COLORS.P, fontFamily: "'Playfair Display',serif" }}>{a.date.split(" ")[1]}</span>
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 14, fontWeight: 500, color: "#1a2e25", fontFamily: "'DM Sans',sans-serif" }}>{a.doctor}</div>
              <div style={{ fontSize: 12, color: "#7aaa94", fontFamily: "'DM Sans',sans-serif" }}>{a.spec} · {a.time}</div>
            </div>
            <span style={{ fontSize: 11, background: a.type === "Video" ? "#E6F1FB" : COLORS.PL, color: a.type === "Video" ? "#185FA5" : COLORS.P, padding: "4px 10px", borderRadius: 20, fontFamily: "'DM Sans',sans-serif" }}>{a.type}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
