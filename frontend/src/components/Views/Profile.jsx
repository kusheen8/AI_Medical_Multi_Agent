import React, { useContext, useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  Globe,
  Link2Off,
  Mic,
  ShieldCheck,
  Stethoscope,
  Users,
  WifiOff,
} from "lucide-react";
import { AppContext } from "../../context/AppContextDef";
import { LANGS } from "../../constants/i18n";
import { COLORS } from "../../constants/theme";
import { patientsApi } from "../../services/apiService";
import { calculateAgeFromDob } from "../../utils/ageUtils";

function getInitials(name, fallback = "U") {
  return (name || fallback)
    .split(" ")
    .filter(Boolean)
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function DoctorProfileView({ userData, localDoctors, backendOnline, lang, setLang, notify }) {
  const matchedDoctor = localDoctors.find(
    (d) =>
      d.name === userData.name ||
      (d.email && userData.email && d.email.toLowerCase() === userData.email.toLowerCase())
  );

  const [prefs, setPrefs] = useState({
    specialty: matchedDoctor?.spec || "General Medicine",
    department: matchedDoctor?.spec ? `${matchedDoctor.spec} Department` : "Clinical Care",
    availability: matchedDoctor?.avail || "Available",
    criticalAlerts: true,
    digestEmails: true,
  });
  const [saved, setSaved] = useState(false);

  const initials = getInitials(userData.name, "DR");

  const handleSavePrefs = (e) => {
    e.preventDefault();
    setSaved(true);
    notify("Clinician profile preferences updated.", "success");
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <div style={{ maxWidth: 680, margin: "0 auto", display: "flex", flexDirection: "column", gap: 18 }}>
      <div className="clinical-header-card">
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div
            style={{
              width: 48,
              height: 48,
              background: COLORS.P,
              color: "#FFFFFF",
              borderRadius: "50%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 16,
              fontWeight: 700,
              flexShrink: 0,
            }}
          >
            {initials}
          </div>
          <div>
            <h2 style={{ fontSize: 19, fontWeight: 700, color: "var(--text-primary)" }}>
              {userData.name || "Clinician Account"}
            </h2>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 4, flexWrap: "wrap" }}>
              <span className="badge" style={{ background: COLORS.PL, color: COLORS.P }}>
                <Stethoscope size={12} />
                Clinician · {prefs.specialty}
              </span>
              <code className="mono" style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                {userData.id || userData.backendId || "DOC-001"}
              </code>
              <span
                className="badge"
                style={{
                  background: backendOnline ? "var(--success-bg)" : "var(--warning-bg)",
                  color: backendOnline ? "var(--success)" : "var(--warning)",
                }}
              >
                {backendOnline ? <CheckCircle2 size={12} /> : <WifiOff size={12} />}
                {backendOnline ? "Connected" : "Demo Mode"}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="card" style={{ padding: 24 }}>
        <h3 style={{ fontSize: 16, fontWeight: 700, color: "var(--text-primary)", marginBottom: 4 }}>
          Clinician Account &amp; Practice Settings
        </h3>
        <p style={{ fontSize: 13, color: "var(--text-muted)", marginBottom: 18 }}>
          Manage your clinical identity, availability status, and notification preferences.
        </p>

        {saved && (
          <div
            role="status"
            style={{
              padding: "10px 14px",
              background: "var(--success-bg)",
              border: "1px solid var(--success-border)",
              color: "var(--success)",
              borderRadius: 8,
              fontSize: 13,
              marginBottom: 16,
              fontWeight: 600,
            }}
          >
            Clinician preferences saved.
          </div>
        )}

        <form onSubmit={handleSavePrefs} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 14 }}>
            <div>
              <label className="field-label" htmlFor="doc-prof-name">Clinician Name</label>
              <input
                id="doc-prof-name"
                className="field-input"
                value={userData.name || ""}
                readOnly
                style={{ background: "var(--bg-subtle)" }}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="doc-prof-email">Email</label>
              <input
                id="doc-prof-email"
                className="field-input"
                value={userData.email || "doctor@demo.com"}
                readOnly
                style={{ background: "var(--bg-subtle)" }}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="doc-prof-id">Clinician ID</label>
              <input
                id="doc-prof-id"
                className="field-input mono"
                value={userData.id || userData.backendId || "DOC-001"}
                readOnly
                style={{ background: "var(--bg-subtle)" }}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="doc-prof-spec">Specialty</label>
              <input
                id="doc-prof-spec"
                className="field-input"
                value={prefs.specialty}
                onChange={(e) => setPrefs((p) => ({ ...p, specialty: e.target.value }))}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="doc-prof-dept">Department</label>
              <input
                id="doc-prof-dept"
                className="field-input"
                value={prefs.department}
                onChange={(e) => setPrefs((p) => ({ ...p, department: e.target.value }))}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="doc-prof-avail">Availability</label>
              <select
                id="doc-prof-avail"
                className="field-input"
                value={prefs.availability}
                onChange={(e) => setPrefs((p) => ({ ...p, availability: e.target.value }))}
              >
                <option value="Available">Available</option>
                <option value="In Clinic">In Clinic</option>
                <option value="On Call">On Call</option>
                <option value="Off Duty">Off Duty</option>
              </select>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 14 }}>
            <div>
              <label className="field-label" htmlFor="doc-prof-lang">Portal Language</label>
              <select
                id="doc-prof-lang"
                className="field-input"
                value={lang}
                onChange={(e) => setLang(e.target.value)}
              >
                {Object.values(LANGS).map((l) => (
                  <option key={l.code} value={l.code}>{l.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 10, paddingTop: 4 }}>
            <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13.5, cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={prefs.criticalAlerts}
                onChange={(e) => setPrefs((p) => ({ ...p, criticalAlerts: e.target.checked }))}
              />
              <span>Receive immediate escalation alerts for critical patients</span>
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13.5, cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={prefs.digestEmails}
                onChange={(e) => setPrefs((p) => ({ ...p, digestEmails: e.target.checked }))}
              />
              <span>Send daily clinical shift summary</span>
            </label>
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 4 }}>
            <button type="submit" className="btn btn-primary" style={{ padding: "10px 20px" }}>
              Save Preferences
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function AdminProfileView({ userData, backendOnline, lang, setLang, notify }) {
  const navigate = useNavigate();
  const [settings, setSettings] = useState({
    dlqNotifications: true,
    auditStream: true,
    autoRetryAlerts: true,
  });
  const [saved, setSaved] = useState(false);

  const initials = getInitials(userData.name, "AD");

  const handleSave = (e) => {
    e.preventDefault();
    setSaved(true);
    notify("Administrator settings updated.", "success");
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <div style={{ maxWidth: 680, margin: "0 auto", display: "flex", flexDirection: "column", gap: 18 }}>
      <div className="clinical-header-card">
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div
            style={{
              width: 48,
              height: 48,
              background: COLORS.P,
              color: "#FFFFFF",
              borderRadius: "50%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 16,
              fontWeight: 700,
              flexShrink: 0,
            }}
          >
            {initials}
          </div>
          <div>
            <h2 style={{ fontSize: 19, fontWeight: 700, color: "var(--text-primary)" }}>
              {userData.name || "System Administrator"}
            </h2>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 4, flexWrap: "wrap" }}>
              <span className="badge" style={{ background: COLORS.PL, color: COLORS.P }}>
                <ShieldCheck size={12} />
                Operations Administrator
              </span>
              <code className="mono" style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                {userData.id || userData.backendId || "ADM-999"}
              </code>
              <span
                className="badge"
                style={{
                  background: backendOnline ? "var(--success-bg)" : "var(--warning-bg)",
                  color: backendOnline ? "var(--success)" : "var(--warning)",
                }}
              >
                {backendOnline ? <CheckCircle2 size={12} /> : <WifiOff size={12} />}
                {backendOnline ? "Connected" : "Demo Mode"}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="card" style={{ padding: 24 }}>
        <h3 style={{ fontSize: 16, fontWeight: 700, color: "var(--text-primary)", marginBottom: 4 }}>
          Operations &amp; Admin Settings
        </h3>
        <p style={{ fontSize: 13, color: "var(--text-muted)", marginBottom: 18 }}>
          Manage administrator account details, alert escalation defaults, and portal preferences.
        </p>

        {saved && (
          <div
            role="status"
            style={{
              padding: "10px 14px",
              background: "var(--success-bg)",
              border: "1px solid var(--success-border)",
              color: "var(--success)",
              borderRadius: 8,
              fontSize: 13,
              marginBottom: 16,
              fontWeight: 600,
            }}
          >
            Administrator settings saved.
          </div>
        )}

        <form onSubmit={handleSave} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 14 }}>
            <div>
              <label className="field-label" htmlFor="adm-prof-name">Administrator Name</label>
              <input
                id="adm-prof-name"
                className="field-input"
                value={userData.name || ""}
                readOnly
                style={{ background: "var(--bg-subtle)" }}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="adm-prof-email">Email</label>
              <input
                id="adm-prof-email"
                className="field-input"
                value={userData.email || "admin@demo.com"}
                readOnly
                style={{ background: "var(--bg-subtle)" }}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="adm-prof-id">Admin ID</label>
              <input
                id="adm-prof-id"
                className="field-input mono"
                value={userData.id || userData.backendId || "ADM-999"}
                readOnly
                style={{ background: "var(--bg-subtle)" }}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="adm-prof-scope">Role &amp; Access Scope</label>
              <input
                id="adm-prof-scope"
                className="field-input"
                value="Full System & Compliance Access"
                readOnly
                style={{ background: "var(--bg-subtle)" }}
              />
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 14 }}>
            <div>
              <label className="field-label" htmlFor="adm-prof-lang">
                <Globe size={12} style={{ verticalAlign: "middle", marginRight: 5 }} />
                Console Language
              </label>
              <select
                id="adm-prof-lang"
                className="field-input"
                value={lang}
                onChange={(e) => setLang(e.target.value)}
              >
                {Object.values(LANGS).map((l) => (
                  <option key={l.code} value={l.code}>{l.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 10, paddingTop: 4 }}>
            <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13.5, cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={settings.dlqNotifications}
                onChange={(e) => setSettings((s) => ({ ...s, dlqNotifications: e.target.checked }))}
              />
              <span>Notify on failed caregiver alert deliveries (DLQ)</span>
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13.5, cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={settings.auditStream}
                onChange={(e) => setSettings((s) => ({ ...s, auditStream: e.target.checked }))}
              />
              <span>Enable PHI access audit alerts</span>
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13.5, cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={settings.autoRetryAlerts}
                onChange={(e) => setSettings((s) => ({ ...s, autoRetryAlerts: e.target.checked }))}
              />
              <span>Keep automated circuit-breaker recovery active</span>
            </label>
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginTop: 4 }}>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="button" className="btn btn-secondary" onClick={() => navigate("/doctors")}>
                <Stethoscope size={14} />
                Clinicians
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => navigate("/patients")}>
                <Users size={14} />
                Patients
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => navigate("/alerts")}>
                <Bell size={14} />
                Alerts
              </button>
            </div>
            <button type="submit" className="btn btn-primary" style={{ padding: "10px 20px" }}>
              Save Settings
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function Profile() {
  const {
    userData,
    setUserData,
    userRole,
    backendOnline,
    notify,
    elderlyMode,
    setElderlyMode,
    ageBasedElderly,
    elderlyOverride,
    localDoctors,
    lang,
    setLang,
  } = useContext(AppContext);

  const [formData, setFormData] = useState({
    name: userData.name || "",
    dob: userData.dob || "",
    sex: userData.sex || "M",
    conditions: userData.conditions?.join(", ") || "",
    medications: userData.medications?.join(", ") || "",
    allergies: userData.allergies?.join(", ") || "",
    phone: userData.phone || "",
    bloodGroup: userData.bloodGroup || "",
    weight: userData.weight || "",
    height: userData.height || "",
  });

  const [status, setStatus] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    let active = true;
    if (userRole === "patient" && backendOnline && userData.patientDbId) {
      patientsApi
        .get(userData.patientDbId)
        .then((patient) => {
          if (!active || !patient) return;
          setFormData((prev) => ({
            ...prev,
            name: patient.name || prev.name,
            dob: patient.dob ? patient.dob.split("T")[0] : prev.dob,
            sex: patient.sex || prev.sex,
            conditions: patient.conditions?.join(", ") || prev.conditions,
            medications: patient.medications?.join(", ") || prev.medications,
            allergies: patient.allergies?.join(", ") || prev.allergies,
            phone: patient.phone ?? prev.phone,
            bloodGroup: patient.blood_group ?? prev.bloodGroup,
            weight: patient.weight ?? prev.weight,
            height: patient.height ?? prev.height,
          }));
        })
        .catch((err) => {
          if (!active) return;
          if (err.status === 404 || err.message?.toLowerCase().includes("not found")) {
            setUserData((prev) => ({ ...prev, patientDbId: null }));
          }
        });
    }
    return () => {
      active = false;
    };
  }, [userRole, backendOnline, userData.patientDbId, setUserData]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    setStatus(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus("saving");
    setErrorMsg("");

    const splitList = (val) =>
      val
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

    const computedAge = calculateAgeFromDob(formData.dob);
    setUserData((prev) => ({
      ...prev,
      name: formData.name,
      dob: formData.dob,
      age: computedAge ?? prev.age,
      sex: formData.sex,
      phone: formData.phone,
      bloodGroup: formData.bloodGroup,
      weight: formData.weight,
      height: formData.height,
      conditions: splitList(formData.conditions),
      medications: splitList(formData.medications),
      allergies: splitList(formData.allergies),
    }));

    if (!backendOnline) {
      setStatus("saved");
      notify("Profile saved in local demo session.", "info");
      setTimeout(() => setStatus(null), 3000);
      return;
    }

    const payload = {
      name: formData.name,
      dob: formData.dob || "1990-01-01",
      sex: formData.sex,
      conditions: splitList(formData.conditions),
      medications: splitList(formData.medications),
      allergies: splitList(formData.allergies),
      phone: formData.phone || null,
      blood_group: formData.bloodGroup || null,
      weight: formData.weight || null,
      height: formData.height || null,
      caregiver_email: userData.caregiverEmail || null,
      elderly_mode_override: elderlyOverride,
    };

    try {
      let patient;
      if (userData.patientDbId) {
        try {
          patient = await patientsApi.update(userData.patientDbId, payload);
        } catch (updateErr) {
          if (updateErr.status === 404 || updateErr.message?.toLowerCase().includes("not found")) {
            patient = await patientsApi.create(payload);
          } else {
            throw updateErr;
          }
        }
      } else {
        patient = await patientsApi.create(payload);
      }

      setUserData((prev) => ({ ...prev, patientDbId: patient.id }));
      setStatus("saved");
      notify("Patient clinical profile saved.", "success");
      setTimeout(() => setStatus(null), 3000);
    } catch (err) {
      setErrorMsg(err.message || "Failed to save profile.");
      setStatus("error");
      notify("Failed to save profile: " + (err.message || "Unknown error"), "error");
    }
  };

  if (userRole === "doctor") {
    return (
      <DoctorProfileView
        userData={userData}
        localDoctors={localDoctors}
        backendOnline={backendOnline}
        lang={lang}
        setLang={setLang}
        notify={notify}
      />
    );
  }

  if (userRole === "admin") {
    return (
      <AdminProfileView
        userData={userData}
        backendOnline={backendOnline}
        lang={lang}
        setLang={setLang}
        notify={notify}
      />
    );
  }

  const patientLinked = Boolean(userData.patientDbId);
  const initials = getInitials(formData.name, "P");

  return (
    <div style={{ maxWidth: 680, margin: "0 auto", display: "flex", flexDirection: "column", gap: 18 }}>
      {/* Header Summary */}
      <div className="clinical-header-card">
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div
            style={{
              width: 48,
              height: 48,
              background: COLORS.P,
              color: "#FFFFFF",
              borderRadius: "50%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 16,
              fontWeight: 700,
              flexShrink: 0,
            }}
          >
            {initials}
          </div>
          <div>
            <h2 style={{ fontSize: 19, fontWeight: 700, color: "var(--text-primary)" }}>
              {formData.name || "Patient Profile"}
            </h2>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 4, flexWrap: "wrap" }}>
              {backendOnline ? (
                patientLinked ? (
                  <>
                    <span className="badge" style={{ background: "var(--success-bg)", color: "var(--success)" }}>
                      <CheckCircle2 size={12} />
                      Clinical Record Linked
                    </span>
                    <code className="mono" style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                      {userData.patientDbId}
                    </code>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() => setUserData((prev) => ({ ...prev, patientDbId: null }))}
                      style={{ padding: "3px 8px", fontSize: 11.5 }}
                    >
                      <Link2Off size={12} />
                      Unlink
                    </button>
                  </>
                ) : (
                  <span className="badge" style={{ background: "var(--warning-bg)", color: "var(--warning)" }}>
                    <AlertCircle size={12} />
                    Save form below to link clinical record
                  </span>
                )
              ) : (
                <span className="badge" style={{ background: "var(--warning-bg)", color: "var(--warning)" }}>
                  <WifiOff size={12} />
                  Demo Mode (Local Only)
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Form Card */}
      {userRole === "patient" && (
        <div className="card" style={{ padding: 20, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 14, flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
            <div
              style={{
                width: 38,
                height: 38,
                borderRadius: 8,
                background: COLORS.PL,
                color: COLORS.P,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <Mic size={18} />
            </div>
            <div>
              <div style={{ fontSize: 14.5, fontWeight: 700, color: "var(--text-primary)" }}>
                Elderly Voice Assistant Mode: {elderlyMode ? "Enabled" : "Off"}
              </div>
              <div style={{ fontSize: 12.5, color: "var(--text-muted)", marginTop: 2 }}>
                {elderlyOverride !== null
                  ? `Manual override active (${ageBasedElderly ? "age 60+ detected" : "under 60"}).`
                  : ageBasedElderly
                  ? "Auto-enabled because patient age is 60 or older."
                  : "Auto-enables when patient age is 60 or older, or toggle manually."}
              </div>
            </div>
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {elderlyOverride !== null && (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setElderlyMode(null)}
              >
                Use Age Default
              </button>
            )}
            <button
              type="button"
              className={`btn ${elderlyMode ? "btn-secondary" : "btn-primary"}`}
              onClick={() => setElderlyMode(!elderlyMode)}
            >
              {elderlyMode ? "Switch to Standard View" : "Enable Voice Mode"}
            </button>
          </div>
        </div>
      )}

      <div className="card" style={{ padding: 24 }}>
        <h3 style={{ fontSize: 16, fontWeight: 700, color: "var(--text-primary)", marginBottom: 4 }}>
          {patientLinked ? "Update Clinical Profile" : "Create Clinical Profile"}
        </h3>
        <p style={{ fontSize: 13, color: "var(--text-muted)", marginBottom: 20 }}>
          {backendOnline
            ? "Clinical fields are securely stored and used as context during care guidance."
            : "Backend is currently offline; updates are saved to your local session."}
        </p>

        {status === "saved" && (
          <div
            role="status"
            style={{
              padding: "10px 14px",
              background: "var(--success-bg)",
              border: "1px solid var(--success-border)",
              color: "var(--success)",
              borderRadius: 8,
              fontSize: 13,
              marginBottom: 18,
              fontWeight: 600,
            }}
          >
            Profile changes saved successfully.
          </div>
        )}
        {status === "error" && (
          <div
            role="alert"
            style={{
              padding: "10px 14px",
              background: "var(--danger-bg)",
              border: "1px solid var(--danger-border)",
              color: "var(--danger)",
              borderRadius: 8,
              fontSize: 13,
              marginBottom: 18,
            }}
          >
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ fontSize: 11, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--text-muted)", fontWeight: 700 }}>
            Clinical Details
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 14 }}>
            <div>
              <label className="field-label" htmlFor="prof-name">Full Name *</label>
              <input
                id="prof-name"
                name="name"
                value={formData.name}
                onChange={handleChange}
                required
                className="field-input"
                placeholder="e.g. Rohan Kumar"
              />
            </div>
            <div>
              <label className="field-label" htmlFor="prof-dob">Date of Birth *</label>
              <input
                id="prof-dob"
                name="dob"
                type="date"
                value={formData.dob}
                onChange={handleChange}
                required
                className="field-input"
              />
            </div>
          </div>

          <div>
            <label className="field-label" htmlFor="prof-sex">Biological Sex *</label>
            <select id="prof-sex" name="sex" value={formData.sex} onChange={handleChange} className="field-input">
              <option value="M">Male</option>
              <option value="F">Female</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div>
            <label className="field-label" htmlFor="prof-cond">
              Known Medical Conditions <span style={{ fontWeight: 400, color: "var(--text-muted)" }}>(comma-separated)</span>
            </label>
            <input
              id="prof-cond"
              name="conditions"
              value={formData.conditions}
              onChange={handleChange}
              className="field-input"
              placeholder="e.g. Type 2 diabetes, hypertension"
            />
          </div>

          <div>
            <label className="field-label" htmlFor="prof-meds">
              Current Medications <span style={{ fontWeight: 400, color: "var(--text-muted)" }}>(comma-separated)</span>
            </label>
            <input
              id="prof-meds"
              name="medications"
              value={formData.medications}
              onChange={handleChange}
              className="field-input"
              placeholder="e.g. Metformin 500mg, Lisinopril 10mg"
            />
          </div>

          <div>
            <label className="field-label" htmlFor="prof-allergy">
              Known Allergies <span style={{ fontWeight: 400, color: "var(--text-muted)" }}>(comma-separated)</span>
            </label>
            <input
              id="prof-allergy"
              name="allergies"
              value={formData.allergies}
              onChange={handleChange}
              className="field-input"
              placeholder="e.g. Penicillin, shellfish"
            />
          </div>

          <div style={{ fontSize: 11, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--text-muted)", fontWeight: 700, marginTop: 6 }}>
            Contact &amp; Baseline Measurements
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(135px, 1fr))", gap: 12 }}>
            {[
              { name: "phone", label: "Phone", placeholder: "+91 9876543210" },
              { name: "bloodGroup", label: "Blood Group", placeholder: "O+" },
              { name: "weight", label: "Weight", placeholder: "72kg" },
              { name: "height", label: "Height", placeholder: "178cm" },
            ].map((f) => (
              <div key={f.name}>
                <label className="field-label" htmlFor={`prof-${f.name}`}>{f.label}</label>
                <input
                  id={`prof-${f.name}`}
                  name={f.name}
                  value={formData[f.name]}
                  onChange={handleChange}
                  className="field-input"
                  placeholder={f.placeholder}
                />
              </div>
            ))}
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 6 }}>
            <button type="submit" disabled={status === "saving"} className="btn btn-primary" style={{ padding: "10px 20px" }}>
              {status === "saving"
                ? "Saving..."
                : patientLinked
                ? "Update Profile"
                : "Save Profile"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
