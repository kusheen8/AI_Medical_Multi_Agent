"""
Idempotent database seed script for AI Medical Multi-Agent.

Populates MongoDB with:
- 4 clinician user accounts (Dr. Ayesha Kapoor, Dr. Rahul Mehta, Dr. Priya Nair, Dr. Sameer Joshi)
- 6 patients per doctor (24 patients total, preserving existing Rohan Kumar)
- 3 medical records per patient (72 records total)
- 3 longitudinal vitals snapshots per patient

Usage:
    cd backend
    .venv\\Scripts\\python.exe seed_db.py
"""

import asyncio
from datetime import datetime, timedelta, timezone
from typing import Any

from motor.motor_asyncio import AsyncIOMotorClient

from app.core.config import get_settings
from app.core.security import hash_password

DOCTORS: list[dict[str, Any]] = [
    {
        "full_name": "Dr. Ayesha Kapoor",
        "email": "doctor@demo.com",
        "specialty": "Cardiologist",
        "availability": "Available",
        "rating": 4.9,
        "initials": "AK",
        "color": "#15805D",
    },
    {
        "full_name": "Dr. Rahul Mehta",
        "email": "rahul.mehta@demo.com",
        "specialty": "Neurologist",
        "availability": "Tomorrow 10AM",
        "rating": 4.8,
        "initials": "RM",
        "color": "#0369A1",
    },
    {
        "full_name": "Dr. Priya Nair",
        "email": "priya.nair@demo.com",
        "specialty": "Dermatologist",
        "availability": "Today 5PM",
        "rating": 4.7,
        "initials": "PN",
        "color": "#B45309",
    },
    {
        "full_name": "Dr. Sameer Joshi",
        "email": "sameer.joshi@demo.com",
        "specialty": "General Physician",
        "availability": "Available",
        "rating": 4.9,
        "initials": "SJ",
        "color": "#3F7D20",
    },
]

# 6 patients per doctor (24 total)
SEED_PATIENTS: list[dict[str, Any]] = [
    # ── Dr. Ayesha Kapoor (Cardiology) ────────────────────────────────────
    {
        "name": "Rohan Kumar",
        "dob": "1994-05-14",
        "sex": "M",
        "assigned_doctor": "Dr. Ayesha Kapoor",
        "risk_level": "stable",
        "conditions": ["mild hypertension"],
        "medications": ["amlodipine 5mg"],
        "allergies": ["penicillin"],
        "vitals_base": (72, 124, 80, 98, 98.4),
        "records": [
            {
                "record_type": "lab_report",
                "title": "Lipid Profile & Fasting Glucose",
                "symptoms": "Routine cardiac risk check; occasional morning fatigue",
                "risk_level": "low",
                "analysis_result": "LDL 112 mg/dL, HDL 48 mg/dL, fasting glucose 96 mg/dL. Continue lifestyle regimen and daily amlodipine.",
                "entities": {"ldl": "112 mg/dL", "hdl": "48 mg/dL", "glucose": "96 mg/dL"},
                "days_ago": 42,
            },
            {
                "record_type": "consultation",
                "title": "12-Lead ECG Evaluation",
                "symptoms": "Intermittent mild palpitations after caffeine intake",
                "risk_level": "low",
                "analysis_result": "Normal sinus rhythm at 74 bpm; no ST-T wave abnormalities. Advised reducing caffeine and tracking home BP.",
                "entities": {"rhythm": "normal sinus", "hr": "74 bpm"},
                "days_ago": 21,
            },
            {
                "record_type": "prescription",
                "title": "Antihypertensive Maintenance Plan",
                "symptoms": "Follow-up blood pressure review showing 122/78 mmHg",
                "risk_level": "low",
                "analysis_result": "Blood pressure well controlled on amlodipine 5mg once daily. Repeat panel in 3 months.",
                "entities": {"medication": "amlodipine 5mg", "bp": "122/78 mmHg"},
                "days_ago": 5,
            },
        ],
    },
    {
        "name": "Anita Sharma",
        "dob": "1958-11-03",
        "sex": "F",
        "assigned_doctor": "Dr. Ayesha Kapoor",
        "risk_level": "critical",
        "conditions": ["coronary artery disease", "hypertension", "type 2 diabetes"],
        "medications": ["atorvastatin 20mg", "metoprolol 50mg", "aspirin 75mg"],
        "allergies": ["sulfa drugs"],
        "vitals_base": (96, 158, 94, 93, 98.7),
        "records": [
            {
                "record_type": "consultation",
                "title": "Exertional Angina Assessment",
                "symptoms": "Substernal chest tightness climbing stairs, mild diaphoresis",
                "risk_level": "high",
                "analysis_result": "High-risk anginal symptoms. Troponin negative at baseline; scheduled stress echocardiogram and uptitrated beta-blocker.",
                "entities": {"symptom": "chest tightness", "troponin": "negative"},
                "days_ago": 35,
            },
            {
                "record_type": "lab_report",
                "title": "Cardiac Biomarkers & HbA1c",
                "symptoms": "Shortness of breath on mild exertion and ankle swelling",
                "risk_level": "critical",
                "analysis_result": "BNP mildly elevated at 410 pg/mL; HbA1c 7.9%. Immediate cardiology follow-up and sodium restriction initiated.",
                "entities": {"bnp": "410 pg/mL", "hba1c": "7.9%"},
                "days_ago": 14,
            },
            {
                "record_type": "prescription",
                "title": "Urgent Cardiac Therapy Adjustment",
                "symptoms": "Persistent elevated blood pressure 158/94 mmHg and mild dyspnea",
                "risk_level": "critical",
                "analysis_result": "Added low-dose furosemide 20mg morning; caregiver alert enabled for SpO2 < 92% or SBP > 160 mmHg.",
                "entities": {"medication": "furosemide 20mg", "spo2": "93%"},
                "days_ago": 2,
            },
        ],
    },
    {
        "name": "Suresh Menon",
        "dob": "1964-08-22",
        "sex": "M",
        "assigned_doctor": "Dr. Ayesha Kapoor",
        "risk_level": "monitoring",
        "conditions": ["atrial fibrillation", "hypertension"],
        "medications": ["apixaban 5mg", "diltiazem 120mg"],
        "allergies": [],
        "vitals_base": (88, 136, 86, 96, 98.3),
        "records": [
            {
                "record_type": "lab_report",
                "title": "24-Hour Holter Monitor Summary",
                "symptoms": "Irregular heartbeat sensation lasting 15 minutes twice weekly",
                "risk_level": "medium",
                "analysis_result": "Paroxysmal atrial fibrillation episodes detected; average ventricular rate 86 bpm. Anticoagulation adherence confirmed.",
                "entities": {"finding": "paroxysmal AF", "avg_hr": "86 bpm"},
                "days_ago": 30,
            },
            {
                "record_type": "lab_report",
                "title": "Renal Function & Electrolytes",
                "symptoms": "Routine anticoagulation safety labs; mild dizziness on standing",
                "risk_level": "low",
                "analysis_result": "Creatinine 1.0 mg/dL, potassium 4.3 mEq/L. Safe to continue apixaban 5mg BID.",
                "entities": {"creatinine": "1.0 mg/dL", "potassium": "4.3 mEq/L"},
                "days_ago": 12,
            },
            {
                "record_type": "consultation",
                "title": "Rate Control Follow-Up",
                "symptoms": "Occasional evening palpitations without syncope or chest pain",
                "risk_level": "medium",
                "analysis_result": "Rate control satisfactory at rest; advised hydration and avoiding late-evening exertion.",
                "entities": {"status": "rate controlled"},
                "days_ago": 4,
            },
        ],
    },
    {
        "name": "Kavita Iyer",
        "dob": "1971-02-19",
        "sex": "F",
        "assigned_doctor": "Dr. Ayesha Kapoor",
        "risk_level": "stable",
        "conditions": ["hyperlipidemia"],
        "medications": ["rosuvastatin 10mg"],
        "allergies": ["aspirin"],
        "vitals_base": (70, 118, 76, 98, 98.5),
        "records": [
            {
                "record_type": "lab_report",
                "title": "Fasting Lipid Panel",
                "symptoms": "Asymptomatic preventive cardiology checkup",
                "risk_level": "low",
                "analysis_result": "Total cholesterol improved from 245 to 184 mg/dL after 12 weeks on rosuvastatin 10mg.",
                "entities": {"cholesterol": "184 mg/dL"},
                "days_ago": 48,
            },
            {
                "record_type": "consultation",
                "title": "Echocardiogram Baseline",
                "symptoms": "Mild exercise intolerance during brisk walking",
                "risk_level": "low",
                "analysis_result": "LVEF 62%, normal valve morphology, no diastolic dysfunction. Encouraged graded aerobic exercise.",
                "entities": {"lvef": "62%"},
                "days_ago": 20,
            },
            {
                "record_type": "prescription",
                "title": "Statin Refill & Diet Plan",
                "symptoms": "No muscle aches or adverse medication effects reported",
                "risk_level": "low",
                "analysis_result": "Renewed rosuvastatin 10mg for 90 days; Mediterranean dietary guidance reinforced.",
                "entities": {"medication": "rosuvastatin 10mg"},
                "days_ago": 6,
            },
        ],
    },
    {
        "name": "Mahesh Hegde",
        "dob": "1955-07-09",
        "sex": "M",
        "assigned_doctor": "Dr. Ayesha Kapoor",
        "risk_level": "monitoring",
        "conditions": ["heart failure", "chronic kidney disease"],
        "medications": ["sacubitril-valsartan 49/51mg", "carvedilol 12.5mg", "empagliflozin 10mg"],
        "allergies": ["iodine contrast"],
        "vitals_base": (76, 128, 82, 95, 98.2),
        "records": [
            {
                "record_type": "consultation",
                "title": "Heart Failure Clinic Review",
                "symptoms": "Mild bilateral pedal edema and 1.2 kg weight gain over 4 days",
                "risk_level": "medium",
                "analysis_result": "Early fluid retention noted; reinforced daily weight log and fluid limit of 1.5L/day.",
                "entities": {"finding": "pedal edema", "weight_delta": "+1.2 kg"},
                "days_ago": 28,
            },
            {
                "record_type": "lab_report",
                "title": "Basic Metabolic Panel",
                "symptoms": "Monitoring renal function after SGLT2 inhibitor initiation",
                "risk_level": "medium",
                "analysis_result": "eGFR 52 mL/min, K+ 4.6 mEq/L — stable renal function on GDMT.",
                "entities": {"egfr": "52", "potassium": "4.6 mEq/L"},
                "days_ago": 11,
            },
            {
                "record_type": "consultation",
                "title": "Follow-Up Telemetry Check",
                "symptoms": "Improved breathing when lying flat; edema reduced",
                "risk_level": "low",
                "analysis_result": "Euvolemic status restored. Continue current heart failure regimen.",
                "entities": {"status": "euvolemic"},
                "days_ago": 3,
            },
        ],
    },
    {
        "name": "Deepa Kulkarni",
        "dob": "1969-12-27",
        "sex": "F",
        "assigned_doctor": "Dr. Ayesha Kapoor",
        "risk_level": "stable",
        "conditions": ["hypertension"],
        "medications": ["telmisartan 40mg"],
        "allergies": [],
        "vitals_base": (74, 122, 78, 98, 98.6),
        "records": [
            {
                "record_type": "consultation",
                "title": "Ambulatory BP Review",
                "symptoms": "Morning occipital headache twice this month",
                "risk_level": "low",
                "analysis_result": "24-hour ambulatory BP average 124/79 mmHg; headaches likely tension-related rather than hypertensive.",
                "entities": {"avg_bp": "124/79 mmHg"},
                "days_ago": 33,
            },
            {
                "record_type": "lab_report",
                "title": "Urinalysis & Microalbumin",
                "symptoms": "Annual hypertension target-organ screening",
                "risk_level": "low",
                "analysis_result": "Urine albumin-to-creatinine ratio normal at 12 mg/g. No evidence of nephropathy.",
                "entities": {"uacr": "12 mg/g"},
                "days_ago": 16,
            },
            {
                "record_type": "prescription",
                "title": "Telmisartan Renewal",
                "symptoms": "BP well tolerated without orthostatic dizziness",
                "risk_level": "low",
                "analysis_result": "Continue telmisartan 40mg daily and low-sodium diet.",
                "entities": {"medication": "telmisartan 40mg"},
                "days_ago": 7,
            },
        ],
    },

    # ── Dr. Rahul Mehta (Neurology) ───────────────────────────────────────
    {
        "name": "Arjun Deshmukh",
        "dob": "1986-04-11",
        "sex": "M",
        "assigned_doctor": "Dr. Rahul Mehta",
        "risk_level": "monitoring",
        "conditions": ["migraine with aura"],
        "medications": ["sumatriptan 50mg PRN", "propranolol 40mg"],
        "allergies": [],
        "vitals_base": (68, 118, 76, 98, 98.4),
        "records": [
            {
                "record_type": "consultation",
                "title": "Migraine Frequency Intake",
                "symptoms": "Throbbing unilateral headache with visual zig-zag aura 4 times/month",
                "risk_level": "medium",
                "analysis_result": "Typical migraine with aura; initiated daily propranolol prophylaxis and headache diary.",
                "entities": {"aura": "visual", "frequency": "4/month"},
                "days_ago": 44,
            },
            {
                "record_type": "lab_report",
                "title": "Brain MRI Non-Contrast",
                "symptoms": "Persistent photophobia during headache episodes",
                "risk_level": "low",
                "analysis_result": "No acute infarct, mass, or vascular malformation. Normal brain parenchyma.",
                "entities": {"mri": "normal"},
                "days_ago": 22,
            },
            {
                "record_type": "consultation",
                "title": "Prophylaxis Response Check",
                "symptoms": "Headache episodes reduced to 1 mild attack in 3 weeks",
                "risk_level": "low",
                "analysis_result": "Good response to propranolol 40mg. Continue current preventive therapy.",
                "entities": {"frequency": "1/3weeks"},
                "days_ago": 4,
            },
        ],
    },
    {
        "name": "Meera Krishnan",
        "dob": "1962-09-30",
        "sex": "F",
        "assigned_doctor": "Dr. Rahul Mehta",
        "risk_level": "critical",
        "conditions": ["transient ischemic attack history", "hypertension"],
        "medications": ["clopidogrel 75mg", "atorvastatin 40mg", "losartan 50mg"],
        "allergies": ["aspirin"],
        "vitals_base": (82, 152, 90, 96, 98.5),
        "records": [
            {
                "record_type": "consultation",
                "title": "Post-TIA Neurology Follow-Up",
                "symptoms": "Transient 10-minute slurred speech and right hand weakness 3 weeks ago",
                "risk_level": "high",
                "analysis_result": "ABCD2 high-risk history. Carotid Doppler showed 40% left ICA plaque; antiplatelet adherence emphasized.",
                "entities": {"carotid_stenosis": "40%"},
                "days_ago": 26,
            },
            {
                "record_type": "lab_report",
                "title": "Coagulation & Lipid Panel",
                "symptoms": "Intermittent morning dizziness and elevated BP 152/90 mmHg",
                "risk_level": "critical",
                "analysis_result": "LDL 94 mg/dL (target < 70 mg/dL); BP remains elevated. Urgent BP titration advised.",
                "entities": {"ldl": "94 mg/dL", "bp": "152/90"},
                "days_ago": 9,
            },
            {
                "record_type": "prescription",
                "title": "Stroke Prevention Optimization",
                "symptoms": "Mild numbness in right fingertips resolved after 5 minutes",
                "risk_level": "critical",
                "analysis_result": "Escalate BP monitoring twice daily; immediate ER alert instructed for any recurrent focal deficit.",
                "entities": {"priority": "urgent neuro"},
                "days_ago": 2,
            },
        ],
    },
    {
        "name": "Vikram Singh",
        "dob": "1978-01-17",
        "sex": "M",
        "assigned_doctor": "Dr. Rahul Mehta",
        "risk_level": "monitoring",
        "conditions": ["focal epilepsy"],
        "medications": ["levetiracetam 500mg BID"],
        "allergies": ["carbamazepine"],
        "vitals_base": (74, 122, 78, 98, 98.4),
        "records": [
            {
                "record_type": "lab_report",
                "title": "Routine EEG Study",
                "symptoms": "Brief 20-second deja vu aura without loss of awareness",
                "risk_level": "medium",
                "analysis_result": "Mild left temporal sharp transients; sleep deprivation identified as primary trigger.",
                "entities": {"eeg": "left temporal transients"},
                "days_ago": 39,
            },
            {
                "record_type": "lab_report",
                "title": "Serum Electrolytes & Liver Panel",
                "symptoms": "Mild daytime fatigue on levetiracetam",
                "risk_level": "low",
                "analysis_result": "CBC, sodium, and liver enzymes all within normal limits.",
                "entities": {"sodium": "140 mEq/L"},
                "days_ago": 18,
            },
            {
                "record_type": "consultation",
                "title": "Seizure-Free Interval Review",
                "symptoms": "No focal auras or convulsive events for 6 weeks",
                "risk_level": "low",
                "analysis_result": "Good seizure control with improved sleep hygiene. Continue levetiracetam 500mg BID.",
                "entities": {"seizure_free": "6 weeks"},
                "days_ago": 5,
            },
        ],
    },
    {
        "name": "Nandini Rao",
        "dob": "1953-06-08",
        "sex": "F",
        "assigned_doctor": "Dr. Rahul Mehta",
        "risk_level": "monitoring",
        "conditions": ["peripheral neuropathy", "type 2 diabetes"],
        "medications": ["pregabalin 75mg", "methylcobalamin 1500mcg"],
        "allergies": [],
        "vitals_base": (75, 130, 82, 97, 98.5),
        "records": [
            {
                "record_type": "consultation",
                "title": "Nerve Conduction Velocity Exam",
                "symptoms": "Burning tingling sensation in both feet worse at night",
                "risk_level": "medium",
                "analysis_result": "Distal symmetric sensory polyneuropathy consistent with diabetic neuropathy.",
                "entities": {"finding": "sensory polyneuropathy"},
                "days_ago": 37,
            },
            {
                "record_type": "lab_report",
                "title": "Vitamin B12 & Thyroid Panel",
                "symptoms": "Numbness in toes affecting balance on uneven ground",
                "risk_level": "low",
                "analysis_result": "Vitamin B12 borderline low at 230 pg/mL; TSH normal. B12 supplementation continued.",
                "entities": {"b12": "230 pg/mL"},
                "days_ago": 15,
            },
            {
                "record_type": "prescription",
                "title": "Neuropathic Pain Adjustment",
                "symptoms": "Improved sleep with pregabalin 75mg at bedtime",
                "risk_level": "low",
                "analysis_result": "Pain score reduced from 7/10 to 3/10. Foot care education reinforced.",
                "entities": {"pain_score": "3/10"},
                "days_ago": 3,
            },
        ],
    },
    {
        "name": "Devendra Patil",
        "dob": "1960-03-24",
        "sex": "M",
        "assigned_doctor": "Dr. Rahul Mehta",
        "risk_level": "stable",
        "conditions": ["essential tremor"],
        "medications": ["primidone 50mg"],
        "allergies": [],
        "vitals_base": (70, 124, 78, 98, 98.3),
        "records": [
            {
                "record_type": "consultation",
                "title": "Movement Disorder Evaluation",
                "symptoms": "Bilateral postural hand tremor when holding a cup",
                "risk_level": "low",
                "analysis_result": "Classic essential tremor; no bradykinesia or cogwheel rigidity.",
                "entities": {"diagnosis": "essential tremor"},
                "days_ago": 45,
            },
            {
                "record_type": "lab_report",
                "title": "TSH & Ceruloplasmin Screen",
                "symptoms": "Rule out secondary metabolic tremor causes",
                "risk_level": "low",
                "analysis_result": "TSH 2.1 mIU/L, hepatic panel normal.",
                "entities": {"tsh": "2.1"},
                "days_ago": 24,
            },
            {
                "record_type": "consultation",
                "title": "Tremor Control Check",
                "symptoms": "Writing steadier; mild drowsiness first week resolved",
                "risk_level": "low",
                "analysis_result": "Stable motor function on low-dose primidone 50mg HS.",
                "entities": {"status": "stable"},
                "days_ago": 8,
            },
        ],
    },
    {
        "name": "Shalini Verma",
        "dob": "1991-10-12",
        "sex": "F",
        "assigned_doctor": "Dr. Rahul Mehta",
        "risk_level": "stable",
        "conditions": ["benign paroxysmal positional vertigo"],
        "medications": ["betahistine 16mg PRN"],
        "allergies": ["ibuprofen"],
        "vitals_base": (72, 114, 74, 99, 98.6),
        "records": [
            {
                "record_type": "consultation",
                "title": "Dix-Hallpike Vestibular Exam",
                "symptoms": "Brief 30-second spinning vertigo when rolling over in bed",
                "risk_level": "low",
                "analysis_result": "Positive right posterior canal Dix-Hallpike; Epley maneuver performed in clinic.",
                "entities": {"maneuver": "Epley"},
                "days_ago": 29,
            },
            {
                "record_type": "consultation",
                "title": "Vestibular Follow-Up",
                "symptoms": "Residual lightheadedness minimal; no nausea",
                "risk_level": "low",
                "analysis_result": "Vertigo resolved after second Epley session; home Brandt-Daroff exercises provided.",
                "entities": {"status": "resolved"},
                "days_ago": 13,
            },
            {
                "record_type": "prescription",
                "title": "PRN Vertigo Discharge Plan",
                "symptoms": "Asymptomatic during head turns",
                "risk_level": "low",
                "analysis_result": "Keep betahistine 16mg only as needed; routine follow-up if symptoms recur.",
                "entities": {"medication": "betahistine 16mg"},
                "days_ago": 4,
            },
        ],
    },

    # ── Dr. Priya Nair (Dermatology) ──────────────────────────────────────
    {
        "name": "Aarav Malhotra",
        "dob": "1998-07-15",
        "sex": "M",
        "assigned_doctor": "Dr. Priya Nair",
        "risk_level": "stable",
        "conditions": ["atopic dermatitis"],
        "medications": ["tacrolimus 0.1% ointment", "cetirizine 10mg"],
        "allergies": ["latex"],
        "vitals_base": (71, 116, 74, 99, 98.5),
        "records": [
            {
                "record_type": "consultation",
                "title": "Flexural Eczema Flare Assessment",
                "symptoms": "Pruritic dry erythematous patches in antecubital fossae",
                "risk_level": "low",
                "analysis_result": "Moderate atopic dermatitis flare without secondary infection; barrier emollient + topical calcineurin inhibitor started.",
                "entities": {"location": "antecubital", "infection": "none"},
                "days_ago": 36,
            },
            {
                "record_type": "lab_report",
                "title": "Total IgE & Allergen Screen",
                "symptoms": "Seasonal itching worsening with dust exposure",
                "risk_level": "low",
                "analysis_result": "Mildly elevated IgE consistent with atopic profile; fragrance-free skincare advised.",
                "entities": {"ige": "elevated"},
                "days_ago": 17,
            },
            {
                "record_type": "consultation",
                "title": "Skin Barrier Recovery Check",
                "symptoms": "Itching reduced by 80%; skin texture intact",
                "risk_level": "low",
                "analysis_result": "Significant clearance; transition tacrolimus to twice-weekly maintenance.",
                "entities": {"improvement": "80%"},
                "days_ago": 5,
            },
        ],
    },
    {
        "name": "Priyanka Shetty",
        "dob": "1984-03-05",
        "sex": "F",
        "assigned_doctor": "Dr. Priya Nair",
        "risk_level": "monitoring",
        "conditions": ["plaque psoriasis"],
        "medications": ["calcipotriol-betamethasone gel", "methotrexate 10mg weekly"],
        "allergies": [],
        "vitals_base": (76, 120, 78, 98, 98.6),
        "records": [
            {
                "record_type": "consultation",
                "title": "PASI Severity Scoring",
                "symptoms": "Well-demarcated scaly plaques over elbows, knees, and scalp",
                "risk_level": "medium",
                "analysis_result": "PASI score 9.2; initiated weekly low-dose methotrexate with folic acid supplementation.",
                "entities": {"pasi": "9.2"},
                "days_ago": 41,
            },
            {
                "record_type": "lab_report",
                "title": "Methotrexate Safety Labs",
                "symptoms": "Routine liver and blood count monitoring; mild nausea day after dose",
                "risk_level": "low",
                "analysis_result": "AST/ALT normal, WBC 6.4k, platelets 240k. Safe to continue current dose.",
                "entities": {"alt": "22 U/L", "wbc": "6.4k"},
                "days_ago": 19,
            },
            {
                "record_type": "consultation",
                "title": "Plaque Clearance Follow-Up",
                "symptoms": "Scaling decreased substantially; no joint stiffness",
                "risk_level": "low",
                "analysis_result": "PASI improved to 3.4. Continue topical maintenance and quarterly labs.",
                "entities": {"pasi": "3.4"},
                "days_ago": 4,
            },
        ],
    },
    {
        "name": "Farhan Siddiqui",
        "dob": "1990-12-01",
        "sex": "M",
        "assigned_doctor": "Dr. Priya Nair",
        "risk_level": "monitoring",
        "conditions": ["chronic spontaneous urticaria"],
        "medications": ["fexofenadine 180mg", "montelukast 10mg"],
        "allergies": ["shellfish"],
        "vitals_base": (78, 122, 80, 98, 98.6),
        "records": [
            {
                "record_type": "consultation",
                "title": "Recurrent Hives Evaluation",
                "symptoms": "Transient raised itchy wheals appearing daily for 8 weeks without lip swelling",
                "risk_level": "medium",
                "analysis_result": "Chronic spontaneous urticaria; no angioedema or airway compromise. High-dose non-sedating antihistamine prescribed.",
                "entities": {"angioedema": "absent"},
                "days_ago": 31,
            },
            {
                "record_type": "lab_report",
                "title": "CBC, CRP & Thyroid Autoantibodies",
                "symptoms": "Evening hives still breaking through once every 3 days",
                "risk_level": "low",
                "analysis_result": "CRP normal; negative autoimmune thyroid markers.",
                "entities": {"crp": "normal"},
                "days_ago": 14,
            },
            {
                "record_type": "prescription",
                "title": "Step-Up Antihistamine Plan",
                "symptoms": "Wheal frequency reduced to mild occasional episodes",
                "risk_level": "low",
                "analysis_result": "Symptoms well controlled on fexofenadine 180mg BID.",
                "entities": {"medication": "fexofenadine 180mg"},
                "days_ago": 3,
            },
        ],
    },
    {
        "name": "Lakshmi Narayanan",
        "dob": "1957-08-18",
        "sex": "F",
        "assigned_doctor": "Dr. Priya Nair",
        "risk_level": "monitoring",
        "conditions": ["herpes zoster neuralgia", "type 2 diabetes"],
        "medications": ["valacyclovir 1g", "gabapentin 300mg"],
        "allergies": ["neomycin"],
        "vitals_base": (80, 134, 84, 97, 99.1),
        "records": [
            {
                "record_type": "consultation",
                "title": "Dermatomal Vesicular Rash",
                "symptoms": "Painful grouped blisters along right thoracic T6 dermatome",
                "risk_level": "medium",
                "analysis_result": "Acute herpes zoster; initiated 7-day oral valacyclovir within 48 hours of onset.",
                "entities": {"dermatome": "right T6"},
                "days_ago": 27,
            },
            {
                "record_type": "consultation",
                "title": "Crusting & Neuropathic Pain Review",
                "symptoms": "Lesions crusted over; persistent burning ache over right ribcage",
                "risk_level": "medium",
                "analysis_result": "No bacterial superinfection; added gabapentin 300mg nightly for post-herpetic neuralgia.",
                "entities": {"lesions": "crusted"},
                "days_ago": 12,
            },
            {
                "record_type": "consultation",
                "title": "Skin Healing & Pain Check",
                "symptoms": "Rash resolved; burning pain mild and intermittent",
                "risk_level": "low",
                "analysis_result": "Complete cutaneous healing. Taper gabapentin gradually over next 4 weeks.",
                "entities": {"status": "healing"},
                "days_ago": 2,
            },
        ],
    },
    {
        "name": "Ritu Chauhan",
        "dob": "2001-01-29",
        "sex": "F",
        "assigned_doctor": "Dr. Priya Nair",
        "risk_level": "stable",
        "conditions": ["nodulocystic acne"],
        "medications": ["adapalene 0.1% gel", "benzoyl peroxide 2.5% wash"],
        "allergies": ["tetracyclines"],
        "vitals_base": (69, 110, 72, 99, 98.4),
        "records": [
            {
                "record_type": "consultation",
                "title": "Dermatology Initial Acne Grading",
                "symptoms": "Painful inflammatory jawline nodules and post-inflammatory marks",
                "risk_level": "low",
                "analysis_result": "Started topical retinoid + benzoyl peroxide regimen with non-comedogenic sunscreen.",
                "entities": {"severity": "moderate-severe"},
                "days_ago": 40,
            },
            {
                "record_type": "consultation",
                "title": "6-Week Tolerance Review",
                "symptoms": "Mild facial dryness around mouth, fewer active cysts",
                "risk_level": "low",
                "analysis_result": "Advised sandwich moisturizer technique; good early reduction in inflammatory lesions.",
                "entities": {"tolerance": "mild dryness"},
                "days_ago": 18,
            },
            {
                "record_type": "prescription",
                "title": "Maintenance Topical Regimen",
                "symptoms": "No new cystic lesions in past 2 weeks",
                "risk_level": "low",
                "analysis_result": "Continue adapalene 0.1% nightly for 3 months.",
                "entities": {"status": "improving"},
                "days_ago": 6,
            },
        ],
    },
    {
        "name": "Nikhil Bansal",
        "dob": "1975-05-21",
        "sex": "M",
        "assigned_doctor": "Dr. Priya Nair",
        "risk_level": "stable",
        "conditions": ["seborrheic dermatitis"],
        "medications": ["ketoconazole 2% shampoo"],
        "allergies": [],
        "vitals_base": (73, 120, 78, 98, 98.5),
        "records": [
            {
                "record_type": "consultation",
                "title": "Scalp & Nasolabial Scaling",
                "symptoms": "Flaky itchy scalp and redness around eyebrows and nasal folds",
                "risk_level": "low",
                "analysis_result": "Classic seborrheic dermatitis; prescribed ketoconazole 2% wash twice weekly.",
                "entities": {"diagnosis": "seborrheic dermatitis"},
                "days_ago": 34,
            },
            {
                "record_type": "consultation",
                "title": "Response Evaluation",
                "symptoms": "Flaking resolved; mild winter dryness",
                "risk_level": "low",
                "analysis_result": "Cleared well; reduce ketoconazole to once weekly maintenance.",
                "entities": {"status": "cleared"},
                "days_ago": 14,
            },
            {
                "record_type": "prescription",
                "title": "Skincare Maintenance Note",
                "symptoms": "Asymptomatic follow-up",
                "risk_level": "low",
                "analysis_result": "Continue gentle cleanser and weekly antifungal wash.",
                "entities": {"status": "stable"},
                "days_ago": 3,
            },
        ],
    },

    # ── Dr. Sameer Joshi (General Physician) ──────────────────────────────
    {
        "name": "Ramesh Gowda",
        "dob": "1965-09-14",
        "sex": "M",
        "assigned_doctor": "Dr. Sameer Joshi",
        "risk_level": "monitoring",
        "conditions": ["type 2 diabetes", "hypertension"],
        "medications": ["metformin 1000mg", "glimepiride 1mg", "enalapril 5mg"],
        "allergies": [],
        "vitals_base": (78, 138, 86, 97, 98.6),
        "records": [
            {
                "record_type": "lab_report",
                "title": "Quarterly Glycemic Panel",
                "symptoms": "Increased thirst and mild fatigue in the afternoon",
                "risk_level": "medium",
                "analysis_result": "HbA1c 7.6%, fasting glucose 146 mg/dL. Reviewed meal timing and evening walk routine.",
                "entities": {"hba1c": "7.6%", "fasting_glucose": "146 mg/dL"},
                "days_ago": 45,
            },
            {
                "record_type": "consultation",
                "title": "Blood Pressure & Foot Screening",
                "symptoms": "No chest pain, vision changes, or foot ulcers",
                "risk_level": "low",
                "analysis_result": "Monofilament foot exam normal bilaterally; BP 136/84 mmHg.",
                "entities": {"foot_exam": "normal"},
                "days_ago": 21,
            },
            {
                "record_type": "prescription",
                "title": "Metabolic Follow-Up",
                "symptoms": "Home fasting glucose averaging 124 mg/dL",
                "risk_level": "low",
                "analysis_result": "Improved glycemic trend. Repeat HbA1c in 90 days.",
                "entities": {"fasting_avg": "124 mg/dL"},
                "days_ago": 5,
            },
        ],
    },
    {
        "name": "Sunita Hegde",
        "dob": "1973-11-22",
        "sex": "F",
        "assigned_doctor": "Dr. Sameer Joshi",
        "risk_level": "stable",
        "conditions": ["hypothyroidism", "vitamin d deficiency"],
        "medications": ["levothyroxine 75mcg", "cholecalciferol 60000 IU weekly"],
        "allergies": [],
        "vitals_base": (67, 114, 74, 99, 98.2),
        "records": [
            {
                "record_type": "lab_report",
                "title": "Thyroid Profile & Vitamin D",
                "symptoms": "Cold intolerance, dry skin, and generalized fatigue",
                "risk_level": "low",
                "analysis_result": "TSH 6.8 mIU/L, 25-OH Vitamin D 16 ng/mL. Increased levothyroxine from 50 to 75 mcg.",
                "entities": {"tsh": "6.8", "vit_d": "16 ng/mL"},
                "days_ago": 49,
            },
            {
                "record_type": "lab_report",
                "title": "6-Week Repeat TSH",
                "symptoms": "Energy levels much improved; sleeping better",
                "risk_level": "low",
                "analysis_result": "TSH normalized to 2.4 mIU/L. Maintain 75 mcg empty stomach each morning.",
                "entities": {"tsh": "2.4"},
                "days_ago": 15,
            },
            {
                "record_type": "prescription",
                "title": "Endocrine Maintenance",
                "symptoms": "No palpitations or tremor",
                "risk_level": "low",
                "analysis_result": "Euthyroid on current dose; repeat TSH in 6 months.",
                "entities": {"status": "euthyroid"},
                "days_ago": 4,
            },
        ],
    },
    {
        "name": "Mohan Das",
        "dob": "1956-04-02",
        "sex": "M",
        "assigned_doctor": "Dr. Sameer Joshi",
        "risk_level": "critical",
        "conditions": ["copd", "hypertension"],
        "medications": ["tiotropium inhaler", "budesonide-formoterol inhaler"],
        "allergies": ["codeine"],
        "vitals_base": (92, 142, 88, 91, 99.4),
        "records": [
            {
                "record_type": "consultation",
                "title": "COPD Exacerbation Assessment",
                "symptoms": "Increased productive cough with yellowish sputum and wheezing",
                "risk_level": "high",
                "analysis_result": "Acute infective COPD exacerbation; prescribed 5-day oral prednisolone and azithromycin.",
                "entities": {"finding": "COPD exacerbation", "spo2": "91%"},
                "days_ago": 25,
            },
            {
                "record_type": "lab_report",
                "title": "Chest X-Ray & CBC",
                "symptoms": "Persistent shortness of breath on walking 20 meters",
                "risk_level": "critical",
                "analysis_result": "Hyperinflated lung fields without lobar pneumonia; resting SpO2 91%. Pulmonology co-management arranged.",
                "entities": {"cxr": "hyperinflation", "spo2": "91%"},
                "days_ago": 10,
            },
            {
                "record_type": "consultation",
                "title": "Inhaler Technique & Oxygen Check",
                "symptoms": "Sputum cleared; mild exertional dyspnea persists",
                "risk_level": "critical",
                "analysis_result": "Spacer device provided for MDI; continuous caregiver alert active for SpO2 < 90%.",
                "entities": {"device": "MDI spacer"},
                "days_ago": 2,
            },
        ],
    },
    {
        "name": "Ananya Chatterjee",
        "dob": "1989-06-16",
        "sex": "F",
        "assigned_doctor": "Dr. Sameer Joshi",
        "risk_level": "stable",
        "conditions": ["iron deficiency anemia"],
        "medications": ["ferrous ascorbate 100mg"],
        "allergies": [],
        "vitals_base": (78, 112, 72, 99, 98.5),
        "records": [
            {
                "record_type": "lab_report",
                "title": "CBC & Ferritin Workup",
                "symptoms": "Lightheadedness on exertion and pallor",
                "risk_level": "low",
                "analysis_result": "Hemoglobin 9.8 g/dL, ferritin 11 ng/mL. Started oral iron with vitamin C.",
                "entities": {"hb": "9.8 g/dL", "ferritin": "11 ng/mL"},
                "days_ago": 43,
            },
            {
                "record_type": "lab_report",
                "title": "4-Week Hemoglobin Check",
                "symptoms": "Less dizziness; mild constipation managed with dietary fiber",
                "risk_level": "low",
                "analysis_result": "Hemoglobin increased to 11.4 g/dL. Continue iron for 3 months to replenish stores.",
                "entities": {"hb": "11.4 g/dL"},
                "days_ago": 16,
            },
            {
                "record_type": "consultation",
                "title": "Anemia Recovery Review",
                "symptoms": "Normal exercise tolerance restored",
                "risk_level": "low",
                "analysis_result": "Excellent hematologic response; dietary iron sources reviewed.",
                "entities": {"status": "recovering"},
                "days_ago": 5,
            },
        ],
    },
    {
        "name": "Kiran Prabhu",
        "dob": "1982-02-07",
        "sex": "M",
        "assigned_doctor": "Dr. Sameer Joshi",
        "risk_level": "stable",
        "conditions": ["gastroesophageal reflux disease"],
        "medications": ["pantoprazole 40mg"],
        "allergies": [],
        "vitals_base": (72, 118, 76, 99, 98.4),
        "records": [
            {
                "record_type": "consultation",
                "title": "Dyspepsia & Reflux Evaluation",
                "symptoms": "Post-prandial heartburn and sour regurgitation at night",
                "risk_level": "low",
                "analysis_result": "Typical GERD without alarm signs; started 4-week PPI before breakfast + bed-head elevation.",
                "entities": {"diagnosis": "GERD"},
                "days_ago": 32,
            },
            {
                "record_type": "lab_report",
                "title": "H. pylori Stool Antigen",
                "symptoms": "Occasional epigastric bloating",
                "risk_level": "low",
                "analysis_result": "H. pylori antigen negative; advised smaller evening meals.",
                "entities": {"h_pylori": "negative"},
                "days_ago": 17,
            },
            {
                "record_type": "prescription",
                "title": "PPI Step-Down Plan",
                "symptoms": "Heartburn resolved",
                "risk_level": "low",
                "analysis_result": "Step down to antacid PRN and continue dietary precautions.",
                "entities": {"status": "resolved"},
                "days_ago": 4,
            },
        ],
    },
    {
        "name": "Zoya Khan",
        "dob": "1995-08-25",
        "sex": "F",
        "assigned_doctor": "Dr. Sameer Joshi",
        "risk_level": "monitoring",
        "conditions": ["asthma"],
        "medications": ["budesonide inhaler 200mcg", "salbutamol PRN"],
        "allergies": ["aspirin", "dust mites"],
        "vitals_base": (80, 116, 74, 96, 98.6),
        "records": [
            {
                "record_type": "consultation",
                "title": "Asthma Control Assessment",
                "symptoms": "Nocturnal dry cough and mild wheezing twice weekly",
                "risk_level": "medium",
                "analysis_result": "Partly controlled asthma; stepped up to daily low-dose ICS controller inhaler.",
                "entities": {"control": "partly controlled"},
                "days_ago": 35,
            },
            {
                "record_type": "lab_report",
                "title": "Peak Expiratory Flow Log",
                "symptoms": "Morning chest tightness improved with controller therapy",
                "risk_level": "low",
                "analysis_result": "Peak flow rose from 360 to 430 L/min (92% predicted).",
                "entities": {"pefr": "430 L/min"},
                "days_ago": 14,
            },
            {
                "record_type": "prescription",
                "title": "Asthma Action Plan",
                "symptoms": "Rescue inhaler used once in 2 weeks",
                "risk_level": "low",
                "analysis_result": "Well controlled; continue daily budesonide and carry salbutamol rescue inhaler.",
                "entities": {"status": "controlled"},
                "days_ago": 3,
            },
        ],
    },
]


async def seed() -> None:
    settings = get_settings()
    client = AsyncIOMotorClient(settings.MONGODB_URI)
    db = client[settings.MONGODB_DB_NAME]

    now = datetime.now(timezone.utc)
    users_col = db["users"]
    doctors_col = db["doctors"]
    patients_col = db["patients"]
    records_col = db["medical_records"]
    vitals_col = db["vitals"]
    appointments_col = db["appointments"]

    # 1. Ensure all 4 clinician accounts exist in `users` AND `doctors`
    doctors_seeded = 0
    doctor_docs_added = 0
    doctor_id_by_name: dict[str, str] = {}
    doctor_spec_by_name: dict[str, str] = {}
    for doc_info in DOCTORS:
        existing_user = await users_col.find_one({"email": doc_info["email"]})
        if not existing_user:
            await users_col.insert_one(
                {
                    "email": doc_info["email"],
                    "hashed_password": hash_password("DemoPass1"),
                    "full_name": doc_info["full_name"],
                    "role": "doctor",
                    "is_active": True,
                    "created_at": now,
                    "updated_at": now,
                }
            )
            doctors_seeded += 1

        existing_doctor = await doctors_col.find_one({"name": doc_info["full_name"]})
        if not existing_doctor:
            d_res = await doctors_col.insert_one(
                {
                    "name": doc_info["full_name"],
                    "specialty": doc_info["specialty"],
                    "availability": doc_info["availability"],
                    "rating": doc_info["rating"],
                    "initials": doc_info["initials"],
                    "color": doc_info["color"],
                    "email": doc_info["email"],
                    "created_at": now,
                    "updated_at": now,
                }
            )
            doctor_id_by_name[doc_info["full_name"]] = str(d_res.inserted_id)
            doctor_docs_added += 1
        else:
            doctor_id_by_name[doc_info["full_name"]] = str(existing_doctor["_id"])
        doctor_spec_by_name[doc_info["full_name"]] = doc_info["specialty"]

    # 2. Seed patients, their medical records, vitals, and appointments
    patients_created = 0
    patients_updated = 0
    records_created = 0
    vitals_created = 0
    appointments_created = 0

    for idx_p, p_data in enumerate(SEED_PATIENTS):
        existing_patient = await patients_col.find_one({"name": p_data["name"]})
        patient_fields = {
            "name": p_data["name"],
            "dob": p_data["dob"],
            "sex": p_data["sex"],
            "conditions": p_data["conditions"],
            "medications": p_data["medications"],
            "allergies": p_data["allergies"],
            "assigned_doctor": p_data["assigned_doctor"],
            "risk_level": p_data["risk_level"],
            "phone": f"+91 98765{43210 + idx_p:05d}",
            "blood_group": ["O+", "A+", "B+", "AB+"][idx_p % 4],
            "weight": f"{62 + (idx_p % 18)}kg",
            "height": f"{160 + (idx_p % 22)}cm",
            "caregiver_email": "caregiver@hospital.org",
            "updated_at": now,
        }

        if existing_patient:
            patient_id = str(existing_patient["_id"])
            await patients_col.update_one(
                {"_id": existing_patient["_id"]},
                {"$set": patient_fields},
            )
            patients_updated += 1
        else:
            patient_fields["created_at"] = now - timedelta(days=60)
            res = await patients_col.insert_one(patient_fields)
            patient_id = str(res.inserted_id)
            patients_created += 1

        # Seed medical records if none exist for this patient (or add missing seeded titles)
        for rec in p_data["records"]:
            existing_rec = await records_col.find_one(
                {"patient_id": patient_id, "title": rec["title"]}
            )
            if not existing_rec:
                rec_dt = now - timedelta(days=rec["days_ago"])
                await records_col.insert_one(
                    {
                        "patient_id": patient_id,
                        "symptoms": rec["symptoms"],
                        "entities": rec["entities"],
                        "analysis_result": rec["analysis_result"],
                        "risk_level": rec["risk_level"],
                        "physician_name": p_data["assigned_doctor"],
                        "record_type": rec["record_type"],
                        "title": rec["title"],
                        "created_at": rec_dt,
                        "updated_at": rec_dt,
                    }
                )
                records_created += 1

        # Seed 3 longitudinal vitals snapshots if patient has < 3 vitals
        existing_vitals_count = await vitals_col.count_documents({"patient_id": patient_id})
        if existing_vitals_count < 3:
            hr, sys_bp, dia_bp, spo2, temp = p_data["vitals_base"]
            offsets = [
                (14, +4, +6, +4, -1, +0.2),
                (7, +2, +2, +2, 0, +0.1),
                (1, 0, 0, 0, 0, 0.0),
            ]
            for idx, (days_ago, d_hr, d_sys, d_dia, d_spo2, d_temp) in enumerate(offsets):
                if idx < existing_vitals_count:
                    continue
                v_dt = now - timedelta(days=days_ago)
                await vitals_col.insert_one(
                    {
                        "patient_id": patient_id,
                        "heart_rate": max(40, hr + d_hr),
                        "blood_pressure_sys": max(70, sys_bp + d_sys),
                        "blood_pressure_dia": max(45, dia_bp + d_dia),
                        "spo2": min(100, max(80, spo2 + d_spo2)),
                        "temperature": round(temp + d_temp, 1),
                        "created_at": v_dt,
                        "updated_at": v_dt,
                    }
                )
                vitals_created += 1

        # Seed upcoming appointments for this patient if none exist yet
        existing_appt_count = await appointments_col.count_documents({"patient_id": patient_id})
        if existing_appt_count == 0:
            doc_name = p_data["assigned_doctor"]
            appt_slots = [
                ("Apr 14", "10:30 AM", "Video"),
                ("Apr 19", "02:00 PM", "In-person"),
            ]
            for a_date, a_time, a_type in appt_slots:
                await appointments_col.insert_one(
                    {
                        "patient_id": patient_id,
                        "doctor_id": doctor_id_by_name.get(doc_name),
                        "doctor_name": doc_name,
                        "specialty": doctor_spec_by_name.get(doc_name, "General"),
                        "date": a_date,
                        "time": a_time,
                        "consultation_type": a_type,
                        "status": "scheduled",
                        "created_at": now,
                        "updated_at": now,
                    }
                )
                appointments_created += 1

    print(
        f"Seed complete: doctor_users_added={doctors_seeded}, doctors_added={doctor_docs_added}, "
        f"patients_created={patients_created}, patients_updated={patients_updated}, "
        f"records_created={records_created}, vitals_created={vitals_created}, "
        f"appointments_created={appointments_created}"
    )

    # Summary breakdown per doctor
    for doc_info in DOCTORS:
        doc_name = doc_info["full_name"]
        p_count = await patients_col.count_documents({"assigned_doctor": doc_name})
        r_count = await records_col.count_documents({"physician_name": doc_name})
        print(f"  - {doc_name} ({doc_info['specialty']}): {p_count} patients, {r_count} records")

    client.close()


if __name__ == "__main__":
    asyncio.run(seed())
