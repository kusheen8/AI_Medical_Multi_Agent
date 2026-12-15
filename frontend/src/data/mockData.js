import { COLORS } from "../constants/theme";

export const AGENT_RESPONSES = {
  symptom: [
    "Based on your symptoms, I detect a tension headache pattern. Hydration and rest are recommended.",
    "Symptom cluster analysis complete. No red flags detected. Monitoring continues.",
    "Your symptom profile suggests mild dehydration. Increase water intake to 2.5L daily.",
  ],
  cardio: [
    "Your ECG pattern is within normal sinus rhythm. Heart rate variability looks healthy.",
    "Blood pressure trending normal. Recommend reducing sodium intake this week.",
    "Resting heart rate is optimal. Continue your current activity level.",
  ],
  pharma: [
    "No adverse drug interactions detected in your current prescriptions.",
    "Medication schedule reminder: take your vitamin D supplement with your evening meal.",
    "Your current medications are compatible. Refill due in 12 days.",
  ],
  triage: [
    "Priority level: LOW. Your condition does not require emergency care at this time.",
    "Triage assessment: Recommend scheduling a routine check-up within 7 days.",
    "Monitoring your reported symptoms. No immediate escalation needed.",
  ],
  diet: [
    "Based on your health profile, increasing omega-3 intake may reduce inflammation.",
    "Hydration levels appear suboptimal. Target 2.5L of water daily.",
    "Your caloric intake is within healthy range. Consider adding more leafy greens.",
  ],
  mental: [
    "Wellness score is stable. Stress indicators are within healthy range.",
    "Sleep quality data suggests you may benefit from a consistent bedtime routine.",
    "Your mood tracking shows improvement over the last 7 days. Keep it up!",
  ],
};

export const DOCTORS = [
  { name: "Dr. Ayesha Kapoor", spec: "Cardiologist", rating: 4.9, avail: "Available", img: "AK", color: COLORS.PM },
  { name: "Dr. Rahul Mehta", spec: "Neurologist", rating: 4.8, avail: "Tomorrow 10AM", img: "RM", color: "#087F83" },
  { name: "Dr. Priya Nair", spec: "Dermatologist", rating: 4.7, avail: "Today 5PM", img: "PN", color: "#087F83" },
  { name: "Dr. Sameer Joshi", spec: "General Physician", rating: 4.9, avail: "Available", img: "SJ", color: "#20B8AE" },
];

export const VITALS = [
  { label: "Heart Rate", value: "72", unit: "bpm", icon: "♥" },
  { label: "Blood Pressure", value: "118/76", unit: "mmHg", icon: "◎" },
  { label: "SpO₂", value: "98", unit: "%", icon: "◈" },
  { label: "Temperature", value: "98.6", unit: "°F", icon: "◉" },
];

export function getUpcomingDateLabel(daysAhead = 1) {
  const date = new Date();
  date.setDate(date.getDate() + daysAhead);
  return date.toLocaleDateString("en-US", { month: "short", day: "2-digit" });
}

export const APPOINTMENTS = [
  { date: getUpcomingDateLabel(2), time: "10:30 AM", doctor: "Dr. Ayesha Kapoor", spec: "Cardiology", type: "Video" },
  { date: getUpcomingDateLabel(7), time: "2:00 PM", doctor: "Dr. Sameer Joshi", spec: "General", type: "In-person" },
];

export const RECORDS = [
  { icon: "◧", type: "Blood Test Report", date: "28 Mar 2026", doc: "Dr. Rahul Mehta", status: "Normal", sc: COLORS.PL, tc: COLORS.P },
  { icon: "◨", type: "ECG Report", date: "15 Mar 2026", doc: "Dr. Ayesha Kapoor", status: "Normal", sc: COLORS.PL, tc: COLORS.P },
  { icon: "◫", type: "Prescription", date: "10 Mar 2026", doc: "Dr. Sameer Joshi", status: "Active", sc: "#FAEEDA", tc: "#854F0B" },
  { icon: "◩", type: "X-Ray Report", date: "22 Feb 2026", doc: "Dr. Priya Nair", status: "Reviewed", sc: COLORS.PL, tc: COLORS.P },
];
