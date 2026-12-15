import React, { useContext, useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  Calendar,
  HeartPulse,
  MessageSquare,
  Plus,
  Thermometer,
  TrendingUp,
  Wind,
} from "lucide-react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppContext } from "../../context/AppContextDef";
import { SYMPTOMS, COLORS, AGENT_KEYS } from "../../constants/theme";
import AgentConstellation from "../Graphics/AgentConstellation";
import { vitalsApi } from "../../services/apiService";
import Modal from "../Common/Modal";

function getVitalStatus(type, value, secondaryValue) {
  if (value === null || value === undefined || value === "--") {
    return { label: "No reading", bg: "#EFF8F6", color: "var(--text-muted)" };
  }
  const n = Number(value);
  if (Number.isNaN(n)) return { label: "Recorded", bg: COLORS.PL, color: COLORS.P };

  if (type === "hr") {
    if (n < 50 || n > 110) return { label: "Out of range", bg: "var(--danger-bg)", color: "var(--danger)" };
    if (n < 60 || n > 100) return { label: "Borderline", bg: "var(--warning-bg)", color: "var(--warning)" };
    return { label: "Normal", bg: "var(--success-bg)", color: "var(--success)" };
  }
  if (type === "bp") {
    const dia = Number(secondaryValue);
    if (n >= 140 || dia >= 90 || n < 90) return { label: "Elevated", bg: "var(--danger-bg)", color: "var(--danger)" };
    if (n >= 120 || dia >= 80) return { label: "Borderline", bg: "var(--warning-bg)", color: "var(--warning)" };
    return { label: "Normal", bg: "var(--success-bg)", color: "var(--success)" };
  }
  if (type === "spo2") {
    if (n < 92) return { label: "Low", bg: "var(--danger-bg)", color: "var(--danger)" };
    if (n < 95) return { label: "Monitor", bg: "var(--warning-bg)", color: "var(--warning)" };
    return { label: "Normal", bg: "var(--success-bg)", color: "var(--success)" };
  }
  if (type === "temp") {
    if (n >= 100.4 || n < 96) return { label: "Fever / Low", bg: "var(--danger-bg)", color: "var(--danger)" };
    if (n > 99.1) return { label: "Slightly High", bg: "var(--warning-bg)", color: "var(--warning)" };
    return { label: "Normal", bg: "var(--success-bg)", color: "var(--success)" };
  }
  return { label: "Normal", bg: "var(--success-bg)", color: "var(--success)" };
}

function buildVitalChartData(vitalsHistory) {
  const baseLabels = vitalsHistory.map((v) => {
    const d = new Date(v.created_at);
    if (Number.isNaN(d.getTime())) return String(v.created_at || "");
    return d.toLocaleString([], {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  });

  const hasMinuteDuplicates = new Set(baseLabels).size < baseLabels.length;
  const secondLabels = vitalsHistory.map((v, idx) => {
    if (!hasMinuteDuplicates) return baseLabels[idx];
    const d = new Date(v.created_at);
    if (Number.isNaN(d.getTime())) return baseLabels[idx];
    return d.toLocaleString([], {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  });

  const seenCounts = new Map();
  return vitalsHistory.map((v, idx) => {
    const rawLabel = secondLabels[idx] || `#${idx + 1}`;
    const nextCount = (seenCounts.get(rawLabel) || 0) + 1;
    seenCounts.set(rawLabel, nextCount);
    const axisLabel = nextCount > 1 ? `${rawLabel} (${nextCount})` : rawLabel;
    const d = new Date(v.created_at);
    const fullTime = Number.isNaN(d.getTime())
      ? rawLabel
      : d.toLocaleString([], {
          month: "short",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        });

    return {
      axisLabel,
      fullTime,
      hr: v.heart_rate,
      sys: v.blood_pressure_sys,
      dia: v.blood_pressure_dia,
    };
  });
}

function parseAppointmentBadgeDate(dateStr) {
  const raw = String(dateStr || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const d = new Date(`${raw}T00:00:00`);
    if (!Number.isNaN(d.getTime())) {
      return [
        d.toLocaleString("en-US", { month: "short" }),
        String(d.getDate()).padStart(2, "0"),
      ];
    }
  }
  const [monthPart, dayPart] = (raw || "TBD").split(/\s+/);
  return [monthPart, dayPart || "—"];
}

const RUN_LABELS = {
  queued: "Queued",
  processing: "Running",
  completed: "Completed",
  failed: "Failed",
  cloud: "Cloud fallback",
  offline: "Offline text",
};

export default function Dashboard() {
  const {
    T,
    setActiveAgent,
    selSymptoms,
    setSelSymptoms,
    userData,
    backendOnline,
    appointments,
    notify,
    messagesByAgent,
    lastRunByAgent,
    agentStatus,
  } = useContext(AppContext);
  const navigate = useNavigate();
  const [focusAgent, setFocusAgent] = useState("symptom");

  const [liveVitals, setLiveVitals] = useState(null);
  const [vitalsHistory, setVitalsHistory] = useState([]);
  const [showVitalsModal, setShowVitalsModal] = useState(false);
  const [vitalsForm, setVitalsForm] = useState({
    heart_rate: 72,
    blood_pressure_sys: 120,
    blood_pressure_dia: 80,
    spo2: 98,
    temperature: 98.6,
  });
  const [savingVitals, setSavingVitals] = useState(false);

  const patientId = userData?.patientDbId || userData?.backendId;

  const fetchVitals = useCallback(async () => {
    if (!backendOnline || !patientId) return;
    try {
      const res = await vitalsApi.listByPatient(patientId, 1, 7);
      const items = [...(res.items || [])].reverse();
      setVitalsHistory(items);
      if (items.length > 0) {
        setLiveVitals(items[items.length - 1]);
      }
    } catch (err) {
      console.error("Failed to fetch vitals", err);
    }
  }, [backendOnline, patientId]);

  useEffect(() => {
    fetchVitals();
  }, [fetchVitals]);

  const submitVitals = async (e) => {
    e.preventDefault();
    const entry = {
      heart_rate: Number(vitalsForm.heart_rate),
      blood_pressure_sys: Number(vitalsForm.blood_pressure_sys),
      blood_pressure_dia: Number(vitalsForm.blood_pressure_dia),
      spo2: Number(vitalsForm.spo2),
      temperature: Number(vitalsForm.temperature),
      created_at: new Date().toISOString(),
    };

    if (!backendOnline || !patientId) {
      setLiveVitals(entry);
      setVitalsHistory((prev) => [...prev.slice(-6), entry]);
      setShowVitalsModal(false);
      notify("Vitals recorded in local demo session.", "info");
      return;
    }

    setSavingVitals(true);
    try {
      await vitalsApi.create({
        patient_id: patientId,
        heart_rate: entry.heart_rate,
        blood_pressure_sys: entry.blood_pressure_sys,
        blood_pressure_dia: entry.blood_pressure_dia,
        spo2: entry.spo2,
        temperature: entry.temperature,
      });
      setShowVitalsModal(false);
      notify("Vitals saved and synced to your record.", "success");
      fetchVitals();
    } catch (err) {
      notify("Failed to save vitals: " + err.message, "error");
    } finally {
      setSavingVitals(false);
    }
  };

  const chartData = buildVitalChartData(vitalsHistory);

  const lastReadingTime = liveVitals?.created_at
    ? new Date(liveVitals.created_at).toLocaleString([], {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;

  const vitalCards = [
    {
      key: "hr",
      label: "Heart Rate",
      value: liveVitals?.heart_rate ?? "--",
      unit: "bpm",
      range: "Ref: 60–100 bpm",
      Icon: HeartPulse,
      status: getVitalStatus("hr", liveVitals?.heart_rate),
    },
    {
      key: "bp",
      label: "Blood Pressure",
      value: liveVitals
        ? `${liveVitals.blood_pressure_sys}/${liveVitals.blood_pressure_dia}`
        : "--/--",
      unit: "mmHg",
      range: "Ref: < 120/80 mmHg",
      Icon: Activity,
      status: getVitalStatus(
        "bp",
        liveVitals?.blood_pressure_sys,
        liveVitals?.blood_pressure_dia
      ),
    },
    {
      key: "spo2",
      label: "Oxygen Saturation",
      value: liveVitals?.spo2 ?? "--",
      unit: "% SpO₂",
      range: "Ref: 95–100%",
      Icon: Wind,
      status: getVitalStatus("spo2", liveVitals?.spo2),
    },
    {
      key: "temp",
      label: "Body Temperature",
      value: liveVitals?.temperature ?? "--",
      unit: "°F",
      range: "Ref: 97.0–99.0 °F",
      Icon: Thermometer,
      status: getVitalStatus("temp", liveVitals?.temperature),
    },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
      {/* Log Vitals Modal */}
      <Modal
        open={showVitalsModal}
        onClose={() => setShowVitalsModal(false)}
        title="Log Vitals"
        subtitle="Record your latest readings for clinical tracking."
        maxWidth={420}
      >
        <form onSubmit={submitVitals} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div>
              <label className="field-label" htmlFor="v-hr">Heart Rate (bpm)</label>
              <input
                id="v-hr"
                type="number"
                min="25"
                max="240"
                required
                value={vitalsForm.heart_rate}
                onChange={(e) => setVitalsForm({ ...vitalsForm, heart_rate: e.target.value })}
                className="field-input tabular-nums"
              />
            </div>
            <div>
              <label className="field-label" htmlFor="v-spo2">SpO₂ (%)</label>
              <input
                id="v-spo2"
                type="number"
                min="50"
                max="100"
                required
                value={vitalsForm.spo2}
                onChange={(e) => setVitalsForm({ ...vitalsForm, spo2: e.target.value })}
                className="field-input tabular-nums"
              />
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div>
              <label className="field-label" htmlFor="v-sys">BP Systolic (mmHg)</label>
              <input
                id="v-sys"
                type="number"
                min="60"
                max="260"
                required
                value={vitalsForm.blood_pressure_sys}
                onChange={(e) =>
                  setVitalsForm({ ...vitalsForm, blood_pressure_sys: e.target.value })
                }
                className="field-input tabular-nums"
              />
            </div>
            <div>
              <label className="field-label" htmlFor="v-dia">BP Diastolic (mmHg)</label>
              <input
                id="v-dia"
                type="number"
                min="40"
                max="160"
                required
                value={vitalsForm.blood_pressure_dia}
                onChange={(e) =>
                  setVitalsForm({ ...vitalsForm, blood_pressure_dia: e.target.value })
                }
                className="field-input tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="field-label" htmlFor="v-temp">Body Temperature (°F)</label>
            <input
              id="v-temp"
              type="number"
              step="0.1"
              min="90"
              max="110"
              required
              value={vitalsForm.temperature}
              onChange={(e) => setVitalsForm({ ...vitalsForm, temperature: e.target.value })}
              className="field-input tabular-nums"
            />
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 6 }}>
            <button
              type="button"
              onClick={() => setShowVitalsModal(false)}
              className="btn btn-secondary"
            >
              Cancel
            </button>
            <button type="submit" disabled={savingVitals} className="btn btn-primary">
              {savingVitals ? "Saving..." : "Save Readings"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Clinical Summary Header */}
      <div className="clinical-header-card">
        <div>
          <div style={{ fontSize: 12, fontWeight: 600, color: COLORS.P, textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 4 }}>
            {T.greeting}
          </div>
          <h2 style={{ fontSize: 22, fontWeight: 700, color: "var(--text-primary)", letterSpacing: "-0.02em" }}>
            {userData.name}
          </h2>
          <p style={{ fontSize: 13.5, color: "var(--text-muted)", marginTop: 4 }}>
            {T.greetSub}
            {lastReadingTime && (
              <span className="tabular-nums" style={{ marginLeft: 8 }}>
                · Last vitals: {lastReadingTime}
              </span>
            )}
          </p>
        </div>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button type="button" className="btn btn-primary" onClick={() => navigate("/chat")}>
            <MessageSquare size={15} />
            {T.chatWithAI}
          </button>
        </div>
      </div>

      {/* Specialists */}
      <section className="care-stage" aria-labelledby="care-team-heading">
        <AgentConstellation
          label={T.agentsTitle}
          agents={T.agents}
          selected={focusAgent}
          onSelect={setFocusAgent}
          active={AGENT_KEYS.filter((key) => agentStatus[key] === "processing")}
        />
        <div className="care-stage-detail">
          <h3 id="care-team-heading" style={{ fontSize: 12, color: COLORS.PM, textTransform: "uppercase", letterSpacing: "0.08em" }}>
            {T.agentsTitle}
          </h3>
          <div style={{ fontFamily: "var(--font-display)", fontSize: 26, fontWeight: 700, marginTop: 8 }}>
            {T.agents[focusAgent].name}
          </div>
          <dl>
            <dt>Focus</dt>
            <dd>{T.agents[focusAgent].role}</dd>
            <dt>Messages</dt>
            <dd className="tabular-nums">{messagesByAgent[focusAgent]?.length || 0}</dd>
            <dt>Last run</dt>
            <dd>{RUN_LABELS[lastRunByAgent[focusAgent]?.status] || "None this session"}</dd>
          </dl>
          <button
            type="button"
            className="btn btn-primary care-open"
            onClick={() => {
              setActiveAgent(focusAgent);
              navigate("/chat");
            }}
          >
            Open workspace <ArrowRight size={14} />
          </button>
        </div>
      </section>

      {/* Vitals Section */}
      <section aria-labelledby="vitals-heading">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <h3 id="vitals-heading" style={{ fontSize: 16, fontWeight: 700, color: "var(--text-primary)" }}>
            {T.vitalsTitle}
          </h3>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setShowVitalsModal(true)}
            style={{ padding: "7px 12px", fontSize: 12.5 }}
          >
            <Plus size={14} />
            Log Vitals
          </button>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 14 }}>
          {vitalCards.map((v) => {
            const VIcon = v.Icon;
            return (
              <div key={v.key} className="card" style={{ padding: 16 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <div
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: 8,
                        background: COLORS.PL,
                        color: COLORS.P,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <VIcon size={16} />
                    </div>
                    <span style={{ fontSize: 13, fontWeight: 600, color: "var(--text-secondary)" }}>
                      {v.label}
                    </span>
                  </div>
                  <span className="badge" style={{ background: v.status.bg, color: v.status.color }}>
                    {v.status.label}
                  </span>
                </div>

                <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
                  <span
                    className="tabular-nums"
                    style={{ fontSize: 26, fontWeight: 700, color: "var(--text-primary)", letterSpacing: "-0.02em" }}
                  >
                    {v.value}
                  </span>
                  <span style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 500 }}>
                    {v.unit}
                  </span>
                </div>
                <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 6 }}>
                  {v.range}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Vitals Trend Chart */}
      <section className="card" style={{ padding: 20, minWidth: 0 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14, flexWrap: "wrap", gap: 10 }}>
          <div>
            <h3 style={{ fontSize: 16, fontWeight: 700, color: "var(--text-primary)" }}>
              Vitals Trend
            </h3>
            <p style={{ fontSize: 12.5, color: "var(--text-muted)", marginTop: 2 }}>
              Recent heart rate and blood pressure readings over time
            </p>
          </div>
          {vitalsHistory.length > 1 && (
            <button
              type="button"
              className="btn btn-soft"
              onClick={() => {
                setActiveAgent("cardio");
                navigate("/chat");
              }}
              style={{ padding: "7px 12px", fontSize: 12.5 }}
            >
              <TrendingUp size={14} />
              Review with Cardiology Guide
            </button>
          )}
        </div>

        {vitalsHistory.length > 1 ? (
          <div style={{ height: 250, width: "100%", minWidth: 0 }}>
            <ResponsiveContainer
              width="100%"
              height="100%"
              minWidth={0}
              minHeight={180}
              initialDimension={{ width: 520, height: 240 }}
            >
              <LineChart data={chartData} margin={{ top: 8, right: 12, left: -14, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2ECE9" />
                <XAxis
                  dataKey="axisLabel"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 10.5, fill: "#5C726E" }}
                  tickMargin={8}
                  height={34}
                  minTickGap={24}
                  interval="preserveStartEnd"
                />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#5C726E" }} />
                <Tooltip
                  labelFormatter={(_, payload) => payload?.[0]?.payload?.fullTime || ""}
                  contentStyle={{
                    borderRadius: 8,
                    border: "1px solid #E2ECE9",
                    boxShadow: "0 4px 12px rgba(21,61,59,0.08)",
                    fontSize: 12,
                  }}
                />
                <Legend
                  verticalAlign="bottom"
                  wrapperStyle={{ fontSize: 11.5, paddingTop: 12, lineHeight: "18px" }}
                />
                <Line
                  type="monotone"
                  dataKey="hr"
                  name="Heart Rate (bpm)"
                  stroke={COLORS.PM}
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: COLORS.PM, strokeWidth: 0 }}
                />
                <Line
                  type="monotone"
                  dataKey="sys"
                  name="BP Systolic (mmHg)"
                  stroke="#064E4F"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: "#064E4F", strokeWidth: 0 }}
                />
                <Line
                  type="monotone"
                  dataKey="dia"
                  name="BP Diastolic (mmHg)"
                  stroke="#20B8AE"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  dot={{ r: 3, fill: "#20B8AE", strokeWidth: 0 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div
            style={{
              padding: "24px 16px",
              textAlign: "center",
              background: "var(--bg-subtle)",
              borderRadius: 8,
              border: "1px dashed var(--border-strong)",
            }}
          >
            <p style={{ fontSize: 13, color: "var(--text-secondary)", marginBottom: 10 }}>
              Log at least two vitals readings to display a longitudinal trend chart.
            </p>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setShowVitalsModal(true)}
              style={{ fontSize: 12.5, padding: "7px 12px" }}
            >
              <Plus size={14} />
              Log Vitals Reading
            </button>
          </div>
        )}
      </section>

      {/* Symptom Intake */}
      <section className="card" style={{ padding: 20 }}>
        <h3 style={{ fontSize: 16, fontWeight: 700, color: "var(--text-primary)", marginBottom: 4 }}>
          {T.symptomTitle}
        </h3>
        <p style={{ fontSize: 12.5, color: "var(--text-muted)", marginBottom: 14 }}>
          {T.symptomSub}
        </p>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
          {SYMPTOMS.map((s) => {
            const selected = selSymptoms.includes(s);
            return (
              <button
                key={s}
                type="button"
                aria-pressed={selected}
                className={`chip-btn${selected ? " selected" : ""}`}
                onClick={() =>
                  setSelSymptoms((p) =>
                    p.includes(s) ? p.filter((x) => x !== s) : [...p, s]
                  )
                }
              >
                {s}
              </button>
            );
          })}
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
          <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
            {selSymptoms.length > 0
              ? `${selSymptoms.length} symptom${selSymptoms.length > 1 ? "s" : ""} selected`
              : "Select one or more symptoms"}
          </span>
          {selSymptoms.length > 0 && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setActiveAgent("symptom");
                navigate("/chat");
              }}
            >
              {T.analyzeBtn}
              <ArrowRight size={14} />
            </button>
          )}
        </div>
      </section>

      {/* Upcoming Appointments */}
      <section>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <h3 style={{ fontSize: 16, fontWeight: 700, color: "var(--text-primary)" }}>
            {T.appointmentsTitle}
          </h3>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => navigate("/doctors")}
            style={{ fontSize: 12.5, padding: "6px 10px" }}
          >
            <Calendar size={14} />
            Schedule with a clinician
          </button>
        </div>

        <div className="card" style={{ overflow: "hidden" }}>
          {appointments.map((a, i, arr) => {
            const [monthPart, dayPart] = parseAppointmentBadgeDate(a.date);
            return (
              <div
                key={`${a.doctor}-${a.date}-${i}`}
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
                    width: 44,
                    height: 44,
                    background: COLORS.PL,
                    borderRadius: 8,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <span style={{ fontSize: 10, color: COLORS.P, fontWeight: 600, textTransform: "uppercase" }}>
                    {monthPart}
                  </span>
                  <span className="tabular-nums" style={{ fontSize: 15, fontWeight: 700, color: COLORS.P }}>
                    {dayPart}
                  </span>
                </div>
                <div style={{ flex: 1, minWidth: 160 }}>
                  <div style={{ fontSize: 14, fontWeight: 600, color: "var(--text-primary)" }}>
                    {a.doctor}
                  </div>
                  <div style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
                    {a.spec} · <span className="tabular-nums">{a.time}</span>
                  </div>
                </div>
                <span
                  className="badge"
                  style={{
                    marginLeft: "auto",
                    minWidth: 78,
                    justifyContent: "center",
                    background: a.type === "Video" ? "var(--info-bg)" : COLORS.PL,
                    color: a.type === "Video" ? "var(--info)" : COLORS.P,
                  }}
                >
                  {a.type}
                </span>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
