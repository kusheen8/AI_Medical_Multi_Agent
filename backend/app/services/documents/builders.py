"""
Document templates. Each builder takes stored documents and returns PDF bytes.

Nothing here invents content: a missing value prints as "Not recorded" and
text of unknown or AI origin is labelled as such.
"""

from __future__ import annotations

from datetime import date, datetime
from typing import Any

from app.services.documents.pdf import MedicalPDF
from app.services.documents.provenance import is_clinician_issued

AI_DISCLAIMER = (
    "AI-generated content is decision support only. It is not a confirmed diagnosis or a "
    "prescription, may be incomplete or wrong, and must be reviewed by a licensed clinician."
)
GENERAL_DISCLAIMER = (
    "Educational and research prototype. This export reproduces stored data and does not "
    "replace the judgement of a licensed clinician."
)

_CATEGORY_TITLES = {
    "lab_report": ("Diagnostic Summary", "Medical Reports"),
    "consultation": ("Clinical Assessment", "Medical Reports"),
    "uploaded_document": ("Medical Record", "Other Documents"),
}


def _date(value: Any) -> str:
    if isinstance(value, datetime):
        return f"{value:%d %b %Y, %H:%M} UTC"
    if isinstance(value, date):
        return f"{value:%d %b %Y}"
    if isinstance(value, str) and value:
        try:
            return f"{date.fromisoformat(value[:10]):%d %b %Y}"
        except ValueError:
            return value
    return "Not recorded"


def _age(dob: Any, today: date) -> str:
    try:
        born = dob.date() if isinstance(dob, datetime) else date.fromisoformat(str(dob)[:10])
    except ValueError:
        return ""
    return str(today.year - born.year - ((today.month, today.day) < (born.month, born.day)))


def _listed(values: Any) -> str:
    items = [str(v) for v in values or [] if str(v).strip()]
    return ", ".join(items) if items else "None recorded"


def _label(key: str) -> str:
    return str(key).replace("_", " ").strip().capitalize()


def _flat(value: Any) -> str:
    if isinstance(value, dict):
        return "; ".join(f"{_label(k)}: {_flat(v)}" for k, v in value.items())
    if isinstance(value, (list, tuple)):
        return ", ".join(_flat(v) for v in value)
    return str(value)


def _patient_block(pdf: MedicalPDF, patient: dict[str, Any]) -> None:
    age = _age(patient.get("dob"), pdf.generated_at.date())
    born = _date(patient.get("dob"))
    pdf.section("Patient information")
    pdf.facts(
        [
            ("Name", patient.get("name")),
            ("Patient ID", str(patient.get("_id", ""))),
            ("Date of birth", f"{born} (age {age})" if age else born),
            ("Sex", patient.get("sex")),
            ("Blood group", patient.get("blood_group")),
            ("Known allergies", _listed(patient.get("allergies"))),
        ]
    )


def _entity_table(pdf: MedicalPDF, entities: dict[str, Any], heading: str) -> None:
    if not entities:
        return
    pdf.section(heading)
    rows = [(_label(k), _flat(v)) for k, v in entities.items()]
    if all(len(value) <= 600 for _, value in rows):
        pdf.data_table(["Item", "Recorded value"], rows, widths=(30, 70))
    else:  # a cell cannot be taller than a page
        pdf.facts(rows)


def build_prescription(patient: dict[str, Any], record: dict[str, Any]) -> bytes:
    issued = is_clinician_issued(record)
    entities = record.get("entities") or {}
    pdf = MedicalPDF(
        title="Prescription",
        category="Prescriptions",
        reference=str(record["_id"]),
        status=None if issued else "DRAFT - NOT VERIFIED - NOT A VALID PRESCRIPTION",
    )
    _patient_block(pdf, patient)

    pdf.section("Prescriber")
    if issued:
        prescriber = record.get("created_by_name")
    else:
        recorded = record.get("physician_name")
        prescriber = f"{recorded} (recorded name, not verified)" if recorded else None
    pdf.facts(
        [
            ("Name", prescriber),
            ("Credentials", "Not on file"),
            ("Registration number", "Not on file"),
            ("Prescription date", _date(record.get("created_at"))),
        ]
    )

    pdf.section("Medication")
    missing = "Not recorded"
    row = [
        entities.get("medication") or missing,
        entities.get("strength") or missing,
        entities.get("dosage") or missing,
        entities.get("frequency") or missing,
        entities.get("duration") or missing,
        entities.get("instructions") or missing,
    ]
    headings = ["Medication", "Strength", "Dosage", "Frequency", "Duration", "Instructions"]
    if all(len(str(v)) <= 250 for v in row):
        pdf.data_table(headings, [row], widths=(22, 13, 13, 16, 13, 23))
    else:
        pdf.facts(list(zip(headings, row)))
    pdf.facts([("Route", entities.get("route"))])

    if record.get("notes"):
        pdf.section("Notes on this order")
        pdf.paragraph(record["notes"])
    pdf.section("Follow-up")
    pdf.paragraph(entities.get("follow_up") or "Not recorded")

    pdf.section("Authentication")
    if issued:
        pdf.paragraph(
            "Entered through a signed-in clinician account on "
            f"{_date(record.get('created_at'))}. This is not an electronic signature."
        )
    else:
        pdf.paragraph(
            "The system cannot confirm that a clinician entered or approved this record, "
            "or it was changed after it was entered."
        )
    pdf.ln(12)
    pdf.paragraph("Prescriber signature: ______________________________     Date: ______________")
    pdf.notice(
        "Before dispensing",
        "Not valid for dispensing without the prescriber's handwritten signature and "
        "registration details. Check current allergies and medications.",
    )
    return pdf.render()


def build_record_report(patient: dict[str, Any], record: dict[str, Any]) -> bytes:
    """General medical report, or an AI analysis report when AI wrote the analysis."""
    ai = record.get("analysis_source") == "ai"
    title, category = (
        ("AI Medical Analysis", "AI Analysis")
        if ai
        else _CATEGORY_TITLES.get(record.get("record_type") or "", ("Medical Report", "Medical Reports"))
    )
    pdf = MedicalPDF(title=title, category=category, reference=str(record["_id"]))

    _patient_block(pdf, patient)
    pdf.section("Report details")
    pdf.facts(
        [
            ("Title", record.get("title")),
            ("Report date", _date(record.get("created_at"))),
            ("Last updated", _date(record.get("updated_at"))),
            ("Recorded by", record.get("created_by_name") or record.get("physician_name")),
            ("Risk level", _label(record["risk_level"]) if record.get("risk_level") else None),
            ("Attachment", record.get("attachment_name") or "None"),
        ]
    )

    pdf.section("Source information")
    pdf.paragraph(record.get("symptoms") or "Not recorded")
    if record.get("notes"):
        pdf.section("Notes")
        pdf.markdown(record["notes"])

    if record.get("analysis_result"):
        pdf.section("AI-generated interpretation" if ai else "Recorded findings and interpretation")
        if not ai:
            pdf.paragraph(
                "The system did not record who wrote this text. It may be AI-generated and is "
                "not a confirmed diagnosis.",
                muted=True,
                size=8.4,
            )
        pdf.markdown(record["analysis_result"])

    _entity_table(
        pdf,
        record.get("entities") or {},
        "AI-extracted data" if ai else "Structured data",
    )
    pdf.notice("Review status", "No clinician verification is recorded for this report.")
    pdf.notice("Disclaimer", AI_DISCLAIMER if ai else GENERAL_DISCLAIMER)
    return pdf.render()


def build_analysis_report(patient: dict[str, Any], task: dict[str, Any]) -> bytes:
    """Report for a completed AI task (symptom, vitals or history analysis)."""
    result = task.get("result") or {}
    history = task.get("task_type") == "history_summarization"
    title = "Medical History Report" if history else "AI Medical Analysis"
    pdf = MedicalPDF(
        title=title,
        category="AI Analysis",
        reference=str(task["_id"]),
        status="AI-GENERATED - NOT REVIEWED BY A CLINICIAN",
    )
    _patient_block(pdf, patient)

    pdf.section("Source data")
    payload = task.get("payload") or {}
    facts: list[tuple[str, Any]] = [("Analysis run", _date(task.get("created_at")))]
    if history:
        span = result.get("date_range") or {}
        facts.append(("Records analysed", result.get("record_count")))
        facts.append(
            ("Period covered", f"{_date(span.get('start'))} to {_date(span.get('end'))}" if span else "All records on file")
        )
    elif payload.get("symptoms"):
        facts.append(("Symptoms submitted", payload["symptoms"]))
    pdf.facts(facts)

    if history:
        if result.get("clinical_context"):
            pdf.section("Summary")
            pdf.markdown(result["clinical_context"])
        if result.get("patterns"):
            pdf.section("Observed patterns")
            pdf.bullets([_flat(p) for p in result["patterns"]])
        events = [e for e in result.get("key_events") or [] if isinstance(e, dict)]
        if events:
            pdf.section("Key clinical events")
            rows = [
                (e.get("date") or "-", _flat(e.get("event") or "-"), e.get("significance") or "-")
                for e in events
            ]
            pdf.data_table(["Date", "Event", "Significance"], rows, widths=(18, 62, 20))
    else:
        if result.get("risk_level"):
            pdf.section("Key findings")
            pdf.facts([("AI-assessed risk", _label(result["risk_level"]))])
        if result.get("analysis_text"):
            pdf.section("AI-generated interpretation")
            pdf.markdown(result["analysis_text"])
        _entity_table(pdf, result.get("entities") or {}, "Supporting observations")
        recommendations = result.get("recommendations")
        if recommendations:
            pdf.section("AI-suggested next steps (not clinical orders)")
            if isinstance(recommendations, list):
                pdf.bullets([_flat(r) for r in recommendations])
            else:
                pdf.markdown(str(recommendations))

    sources = [s for s in result.get("sources") or [] if isinstance(s, dict)]
    if sources:
        pdf.section("Records the analysis referred to")
        rows = list(
            dict.fromkeys(
                (
                    s.get("title") or _label(s.get("source_type") or "Medical record"),
                    str(s.get("record_date") or "-"),
                )
                for s in sources
            )
        )
        pdf.data_table(["Source", "Date"], rows, widths=(75, 25))

    pdf.notice("Limitations and uncertainty", AI_DISCLAIMER)
    return pdf.render()


def build_patient_summary(
    patient: dict[str, Any],
    records: list[dict[str, Any]],
    vitals: list[dict[str, Any]],
    total_records: int,
) -> bytes:
    pdf = MedicalPDF(
        title="Patient Summary", category="Patient Summaries", reference=str(patient["_id"])
    )
    _patient_block(pdf, patient)

    pdf.section("Medical history")
    pdf.facts(
        [
            ("Conditions", _listed(patient.get("conditions"))),
            ("Current medications", _listed(patient.get("medications"))),
            ("Height", patient.get("height")),
            ("Weight", patient.get("weight")),
            ("Assigned clinician", patient.get("assigned_doctor")),
        ]
    )

    pdf.section("Recent vital signs")
    if vitals:
        pdf.data_table(
            ["Recorded", "Heart rate (bpm)", "Blood pressure (mmHg)", "SpO2 (%)", "Temp. (°F)"],
            [
                (
                    _date(v.get("created_at")),
                    v.get("heart_rate", "-"),
                    f"{v.get('blood_pressure_sys', '-')}/{v.get('blood_pressure_dia', '-')}",
                    v.get("spo2", "-"),
                    v.get("temperature", "-"),
                )
                for v in vitals
            ],
            widths=(32, 17, 23, 12, 16),
        )
    else:
        pdf.paragraph("No vital signs recorded.")

    pdf.section("Recent reports")
    if records:
        if total_records > len(records):
            pdf.paragraph(
                f"Showing the {len(records)} most recent of {total_records} records.", muted=True
            )
        pdf.data_table(
            ["Date", "Report", "Type", "Risk"],
            [
                (
                    _date(r.get("created_at")),
                    str(r.get("title") or r.get("symptoms") or "Record")[:400],
                    _label(r.get("record_type") or "record"),
                    _label(r.get("risk_level") or "-"),
                )
                for r in records
            ],
            widths=(26, 44, 18, 12),
        )
    else:
        pdf.paragraph("No medical records on file.")
    pdf.notice("Disclaimer", GENERAL_DISCLAIMER)
    return pdf.render()
