import React from "react";
import {
  Stethoscope,
  HeartPulse,
  Pill,
  ShieldAlert,
  Apple,
  Brain,
} from "lucide-react";

const ICON_MAP = {
  symptom: Stethoscope,
  cardio: HeartPulse,
  pharma: Pill,
  triage: ShieldAlert,
  diet: Apple,
  mental: Brain,
};

export default function AgentIcon({ agentKey, size = 16, color = "currentColor" }) {
  const Icon = ICON_MAP[agentKey] || Stethoscope;
  return <Icon size={size} color={color} strokeWidth={2} />;
}
