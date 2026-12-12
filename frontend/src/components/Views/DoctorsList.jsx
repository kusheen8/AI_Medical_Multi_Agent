import React, { useContext, useState } from "react";
import { Calendar, Clock, MessageSquare, Search, Star, CheckCircle2 } from "lucide-react";
import { AppContext } from "../../context/AppContextDef";
import { COLORS } from "../../constants/theme";
import Modal from "../Common/Modal";

export default function DoctorsList() {
  const { T, localDoctors, addAppointment, notify } = useContext(AppContext);
  const [searchTerm, setSearchTerm] = useState("");
  const [specialty, setSpecialty] = useState("ALL");
  const [bookingDoc, setBookingDoc] = useState(null);
  const [bookingForm, setBookingForm] = useState({
    date: "Apr 24",
    time: "11:00 AM",
    type: "Video",
  });
  const [messageDoc, setMessageDoc] = useState(null);
  const [messageText, setMessageText] = useState("");

  const allSpecialties = Array.from(new Set(localDoctors.map((d) => d.spec).filter(Boolean)));

  const filteredDoctors = localDoctors.filter((d) => {
    const q = searchTerm.toLowerCase();
    const matchesSearch =
      d.name.toLowerCase().includes(q) || (d.spec || "").toLowerCase().includes(q);
    const matchesSpecialty = specialty === "ALL" || d.spec === specialty;
    return matchesSearch && matchesSpecialty;
  });

  const handleConfirmBooking = async (e) => {
    e.preventDefault();
    if (!bookingDoc) return;
    try {
      await addAppointment({
        doctorId: bookingDoc.dbId || null,
        date: bookingForm.date,
        time: bookingForm.time,
        doctor: bookingDoc.name,
        spec: bookingDoc.spec,
        type: bookingForm.type,
      });
      notify(
        `Appointment scheduled with ${bookingDoc.name} (${bookingForm.date}, ${bookingForm.time}).`,
        "success"
      );
      setBookingDoc(null);
    } catch (err) {
      notify(`Could not schedule appointment: ${err.message}`, "error");
    }
  };

  const handleSendMessage = (e) => {
    e.preventDefault();
    if (!messageDoc || !messageText.trim()) return;
    notify(`Message sent to ${messageDoc.name}'s care desk.`, "success");
    setMessageText("");
    setMessageDoc(null);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      {/* Schedule Appointment Modal */}
      <Modal
        open={Boolean(bookingDoc)}
        onClose={() => setBookingDoc(null)}
        title="Schedule Appointment"
        subtitle={bookingDoc ? `${bookingDoc.name} · ${bookingDoc.spec}` : ""}
        maxWidth={420}
      >
        <form onSubmit={handleConfirmBooking} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div>
            <label className="field-label" htmlFor="appt-date">Preferred Date</label>
            <select
              id="appt-date"
              className="field-input"
              value={bookingForm.date}
              onChange={(e) => setBookingForm({ ...bookingForm, date: e.target.value })}
            >
              <option value="Apr 24">Apr 24</option>
              <option value="Apr 25">Apr 25</option>
              <option value="Apr 28">Apr 28</option>
              <option value="May 02">May 02</option>
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="appt-time">Time Slot</label>
            <select
              id="appt-time"
              className="field-input"
              value={bookingForm.time}
              onChange={(e) => setBookingForm({ ...bookingForm, time: e.target.value })}
            >
              <option value="09:30 AM">09:30 AM</option>
              <option value="11:00 AM">11:00 AM</option>
              <option value="02:30 PM">02:30 PM</option>
              <option value="04:45 PM">04:45 PM</option>
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="appt-type">Consultation Format</label>
            <select
              id="appt-type"
              className="field-input"
              value={bookingForm.type}
              onChange={(e) => setBookingForm({ ...bookingForm, type: e.target.value })}
            >
              <option value="Video">Video Consultation</option>
              <option value="In-person">In-person Clinic Visit</option>
            </select>
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 6 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setBookingDoc(null)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Confirm Schedule
            </button>
          </div>
        </form>
      </Modal>

      {/* Message Clinician Modal */}
      <Modal
        open={Boolean(messageDoc)}
        onClose={() => setMessageDoc(null)}
        title="Message Clinician"
        subtitle={messageDoc ? `To ${messageDoc.name} (${messageDoc.spec})` : ""}
        maxWidth={440}
      >
        <form onSubmit={handleSendMessage} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div>
            <label className="field-label" htmlFor="doc-msg">Message</label>
            <textarea
              id="doc-msg"
              rows={4}
              required
              className="field-input"
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              placeholder="Share a follow-up question or non-urgent symptom update..."
            />
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setMessageDoc(null)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Send Message
            </button>
          </div>
        </form>
      </Modal>

      {/* Filter Bar */}
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <div style={{ position: "relative", flex: 1, minWidth: 220 }}>
          <Search
            size={16}
            color="var(--text-muted)"
            style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", pointerEvents: "none" }}
          />
          <input
            aria-label={T.searchDoctors}
            placeholder={T.searchDoctors}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="field-input"
            style={{ paddingLeft: 36 }}
          />
        </div>

        <select
          aria-label="Filter by specialty"
          value={specialty}
          onChange={(e) => setSpecialty(e.target.value)}
          className="field-input"
          style={{ width: "auto", minWidth: 180 }}
        >
          <option value="ALL">{T.allSpecialties}</option>
          {allSpecialties.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {/* Grid */}
      {filteredDoctors.length === 0 ? (
        <div className="card" style={{ textAlign: "center", padding: 40, color: "var(--text-muted)", fontSize: 13.5 }}>
          No clinicians matched your search criteria.
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 16 }}>
          {filteredDoctors.map((d) => {
            const isAvailableNow = d.avail === "Available" || d.avail === T.availNow;
            return (
              <div key={d.name} className="card" style={{ padding: 18, display: "flex", flexDirection: "column", gap: 14 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <div
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 10,
                      background: `${d.color || COLORS.P}18`,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 14,
                      fontWeight: 700,
                      color: d.color || COLORS.P,
                      flexShrink: 0,
                    }}
                  >
                    {d.img}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 14.5, fontWeight: 600, color: "var(--text-primary)" }}>
                      {d.name}
                    </div>
                    <div style={{ fontSize: 12.5, color: "var(--text-muted)" }}>{d.spec}</div>
                  </div>
                </div>

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 13, fontWeight: 600 }}>
                    <Star size={14} fill="#D97706" color="#D97706" />
                    <span className="tabular-nums">{d.rating}</span>
                  </div>
                  <span
                    className="badge"
                    style={{
                      background: isAvailableNow ? "var(--success-bg)" : COLORS.PL,
                      color: isAvailableNow ? "var(--success)" : COLORS.P,
                    }}
                  >
                    {isAvailableNow ? <CheckCircle2 size={12} /> : <Clock size={12} />}
                    {isAvailableNow ? T.availNow : d.avail}
                  </span>
                </div>

                <div style={{ display: "flex", gap: 8, marginTop: "auto" }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ flex: 1 }}
                    onClick={() => setMessageDoc(d)}
                  >
                    <MessageSquare size={14} />
                    {T.message}
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ flex: 1 }}
                    onClick={() => setBookingDoc(d)}
                  >
                    <Calendar size={14} />
                    {T.book}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
