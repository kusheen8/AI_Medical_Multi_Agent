import React, { useContext, useState, useEffect } from "react";
import { AppContext } from "../../context/AppContext";
import { COLORS } from "../../data/mockData";
import { patientsApi } from "../../services/apiService";

export default function Profile() {
  const { userData, setUserData, backendOnline, userRole } = useContext(AppContext);

  const [formData, setFormData] = useState({
    name: userData.name || "",
    dob: userData.dob || "",
    sex: userData.sex || "M",
    conditions: userData.conditions?.join(", ") || "",
    medications: userData.medications?.join(", ") || "",
    allergies: userData.allergies?.join(", ") || "",
    // Display-only fields (local)
    phone: userData.phone || "",
    bloodGroup: userData.bloodGroup || "",
    weight: userData.weight || "",
    height: userData.height || "",
  });

  const [status, setStatus] = useState(null); // null | "saving" | "saved" | "error"
  const [errorMsg, setErrorMsg] = useState("");

  // Validate patientDbId on backend mount
  useEffect(() => {
    let active = true;
    if (backendOnline && userData.patientDbId) {
      patientsApi.get(userData.patientDbId)
        .then((patient) => {
          if (!active || !patient) return;
          // Sync with database if needed
          setFormData((prev) => ({
            ...prev,
            name: patient.name || prev.name,
            dob: patient.dob ? patient.dob.split("T")[0] : prev.dob,
            sex: patient.sex || prev.sex,
            conditions: patient.conditions?.join(", ") || prev.conditions,
            medications: patient.medications?.join(", ") || prev.medications,
            allergies: patient.allergies?.join(", ") || prev.allergies,
          }));
        })
        .catch((err) => {
          if (!active) return;
          // If patient doesn't exist on server (404), reset stale ID
          if (err.status === 404 || err.message?.toLowerCase().includes("not found")) {
            console.warn(`[Profile] Stale patientDbId '${userData.patientDbId}' not found on backend. Resetting.`);
            setUserData((prev) => ({ ...prev, patientDbId: null }));
          }
        });
    }
    return () => {
      active = false;
    };
  }, [backendOnline, userData.patientDbId, setUserData]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    setStatus(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus("saving");
    setErrorMsg("");

    // Always update local display fields immediately
    setUserData((prev) => ({
      ...prev,
      name: formData.name,
      dob: formData.dob,
      sex: formData.sex,
      phone: formData.phone,
      bloodGroup: formData.bloodGroup,
      weight: formData.weight,
      height: formData.height,
      conditions: formData.conditions.split(",").map((s) => s.trim()).filter(Boolean),
      medications: formData.medications.split(",").map((s) => s.trim()).filter(Boolean),
      allergies: formData.allergies.split(",").map((s) => s.trim()).filter(Boolean),
    }));

    if (!backendOnline) {
      setStatus("saved");
      setTimeout(() => setStatus(null), 3000);
      return;
    }

    const payload = {
      name: formData.name,
      dob: formData.dob || "1990-01-01",
      sex: formData.sex,
      conditions: formData.conditions.split(",").map((s) => s.trim()).filter(Boolean),
      medications: formData.medications.split(",").map((s) => s.trim()).filter(Boolean),
      allergies: formData.allergies.split(",").map((s) => s.trim()).filter(Boolean),
    };

    try {
      let patient;
      if (userData.patientDbId) {
        try {
          // Update existing patient record
          patient = await patientsApi.update(userData.patientDbId, payload);
        } catch (updateErr) {
          // If record does not exist in backend (404 / not found), fall back to creating anew
          if (updateErr.status === 404 || updateErr.message?.toLowerCase().includes("not found")) {
            console.warn(`[Profile] Patient '${userData.patientDbId}' not found on update. Creating anew.`);
            patient = await patientsApi.create(payload);
          } else {
            throw updateErr;
          }
        }
      } else {
        // Create a new patient record
        patient = await patientsApi.create(payload);
      }

      // Store the returned patient ID so analysis/records features can use it
      setUserData((prev) => ({ ...prev, patientDbId: patient.id }));
      setStatus("saved");
      setTimeout(() => setStatus(null), 3000);
    } catch (err) {
      setErrorMsg(err.message || "Failed to save to backend.");
      setStatus("error");
    }
  };

  const patientLinked = !!userData.patientDbId;

  return (
    <div style={{ maxWidth: 640, margin: "0 auto" }}>
      {/* Header banner */}
      <div style={{ background: "linear-gradient(135deg, #1a3d2e 0%, #2d6a4f 100%)", borderRadius: 20, padding: "26px 30px", color: "#fff", marginBottom: 24 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ width: 54, height: 54, background: "rgba(255,255,255,0.2)", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, fontWeight: 700 }}>
            {(formData.name || "?").split(" ").map((n) => n[0]).join("").slice(0, 2)}
          </div>
          <div>
            <div style={{ fontFamily: "'Playfair Display',serif", fontSize: 22, fontWeight: 600 }}>{formData.name || "Patient"}</div>
            <div style={{ fontSize: 12, opacity: 0.8, fontFamily: "'DM Sans',sans-serif", marginTop: 4, display: "flex", alignItems: "center", gap: 8 }}>
              {backendOnline ? (
                patientLinked ? (
                  <>
                    <span>✅ Patient record linked · ID: <code>{userData.patientDbId}</code></span>
                    <button
                      type="button"
                      onClick={() => setUserData((prev) => ({ ...prev, patientDbId: null }))}
                      title="Unlink record to create a new one"
                      style={{
                        background: "rgba(255,255,255,0.2)",
                        border: "1px solid rgba(255,255,255,0.3)",
                        color: "#fff",
                        borderRadius: 6,
                        padding: "2px 8px",
                        fontSize: 11,
                        cursor: "pointer",
                        fontFamily: "'DM Sans',sans-serif",
                      }}
                    >
                      Unlink
                    </button>
                  </>
                ) : (
                  <span>⚠️ No patient record yet — fill the form and save to create one</span>
                )
              ) : (
                <span>📴 Demo mode — data saved locally only</span>
              )}
            </div>
          </div>
        </div>
      </div>

      <div style={{ background: "#fff", borderRadius: 20, border: "1px solid #E0EDE7", padding: "28px 30px" }}>
        <h2 style={{ fontFamily: "'Playfair Display',serif", fontSize: 20, color: "#1a2e25", marginBottom: 6 }}>
          {patientLinked ? "Update Patient Record" : "Create Patient Record"}
        </h2>
        <p style={{ fontSize: 13, color: "#7aaa94", fontFamily: "'DM Sans',sans-serif", marginBottom: 24 }}>
          {backendOnline
            ? "Data is saved to MongoDB and used for AI analysis."
            : "Backend is offline — changes are saved locally only."}
        </p>

        {status === "saved" && (
          <div style={{ padding: "12px 16px", background: COLORS.PL, color: COLORS.P, borderRadius: 10, fontSize: 13, marginBottom: 20, fontFamily: "'DM Sans',sans-serif", fontWeight: 600 }}>
            ✓ Patient record {patientLinked ? "updated" : "created"} successfully!
          </div>
        )}
        {status === "error" && (
          <div style={{ padding: "12px 16px", background: "#FEE2E2", color: "#DC2626", borderRadius: 10, fontSize: 13, marginBottom: 20, fontFamily: "'DM Sans',sans-serif" }}>
            ✗ Error: {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 18 }}>

          {/* Core Medical Fields (stored in MongoDB) */}
          <div style={{ fontSize: 11, letterSpacing: "1px", textTransform: "uppercase", color: "#9ab8ac", fontFamily: "'DM Sans',sans-serif", fontWeight: 600 }}>Core Medical Information</div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label style={{ fontSize: 12, color: "#7aaa94", fontFamily: "'DM Sans',sans-serif" }}>Full Name *</label>
              <input name="name" value={formData.name} onChange={handleChange} required className="cinput" style={{ width: "100%", boxSizing: "border-box", padding: "11px 14px", borderRadius: 10 }} placeholder="e.g. Rohan Kumar" />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label style={{ fontSize: 12, color: "#7aaa94", fontFamily: "'DM Sans',sans-serif" }}>Date of Birth *</label>
              <input name="dob" type="date" value={formData.dob} onChange={handleChange} required className="cinput" style={{ width: "100%", boxSizing: "border-box", padding: "11px 14px", borderRadius: 10 }} />
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <label style={{ fontSize: 12, color: "#7aaa94", fontFamily: "'DM Sans',sans-serif" }}>Biological Sex *</label>
            <select name="sex" value={formData.sex} onChange={handleChange} className="cinput" style={{ padding: "11px 14px", borderRadius: 10, border: "1px solid #D5E8E0", fontFamily: "'DM Sans',sans-serif", fontSize: 14 }}>
              <option value="M">Male</option>
              <option value="F">Female</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <label style={{ fontSize: 12, color: "#7aaa94", fontFamily: "'DM Sans',sans-serif" }}>Known Medical Conditions <span style={{ opacity: 0.6 }}>(comma-separated)</span></label>
            <input name="conditions" value={formData.conditions} onChange={handleChange} className="cinput" style={{ width: "100%", boxSizing: "border-box", padding: "11px 14px", borderRadius: 10 }} placeholder="e.g. diabetes, hypertension" />
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <label style={{ fontSize: 12, color: "#7aaa94", fontFamily: "'DM Sans',sans-serif" }}>Current Medications <span style={{ opacity: 0.6 }}>(comma-separated)</span></label>
            <input name="medications" value={formData.medications} onChange={handleChange} className="cinput" style={{ width: "100%", boxSizing: "border-box", padding: "11px 14px", borderRadius: 10 }} placeholder="e.g. metformin 500mg, lisinopril 10mg" />
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <label style={{ fontSize: 12, color: "#7aaa94", fontFamily: "'DM Sans',sans-serif" }}>Known Allergies <span style={{ opacity: 0.6 }}>(comma-separated)</span></label>
            <input name="allergies" value={formData.allergies} onChange={handleChange} className="cinput" style={{ width: "100%", boxSizing: "border-box", padding: "11px 14px", borderRadius: 10 }} placeholder="e.g. penicillin, shellfish" />
          </div>

          {/* Local display fields */}
          <div style={{ fontSize: 11, letterSpacing: "1px", textTransform: "uppercase", color: "#9ab8ac", fontFamily: "'DM Sans',sans-serif", fontWeight: 600, marginTop: 6 }}>Display Fields (local only)</div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: 12 }}>
            {[
              { name: "phone", label: "Phone", placeholder: "+91 9876543210" },
              { name: "bloodGroup", label: "Blood Group", placeholder: "O+" },
              { name: "weight", label: "Weight", placeholder: "72kg" },
              { name: "height", label: "Height", placeholder: "178cm" },
            ].map((f) => (
              <div key={f.name} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label style={{ fontSize: 12, color: "#7aaa94", fontFamily: "'DM Sans',sans-serif" }}>{f.label}</label>
                <input name={f.name} value={formData[f.name]} onChange={handleChange} className="cinput" style={{ width: "100%", boxSizing: "border-box", padding: "11px", borderRadius: 10 }} placeholder={f.placeholder} />
              </div>
            ))}
          </div>

          <button type="submit" disabled={status === "saving"} className="hbtn" style={{ background: status === "saving" ? "#7aaa94" : COLORS.P, color: "#fff", border: "none", padding: "14px", borderRadius: 12, fontSize: 14, fontFamily: "'DM Sans',sans-serif", fontWeight: 600, marginTop: 6, cursor: status === "saving" ? "wait" : "pointer" }}>
            {status === "saving" ? "Saving…" : patientLinked ? "Update Patient Record" : "Create Patient Record"}
          </button>
        </form>
      </div>
    </div>
  );
}
