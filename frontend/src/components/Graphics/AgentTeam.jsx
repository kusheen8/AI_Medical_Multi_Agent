import React, { useContext, useEffect, useState } from "react";
import { BellRing, Brain, History, Languages, Stethoscope } from "lucide-react";
import { AppContext } from "../../context/AppContextDef";
import { healthApi } from "../../services/apiService";

/*
 * The agents implemented in the backend (app/services). `dependency` names the
 * health-check entry an agent relies on; agents without one show no status.
 */
const AGENTS = [
  {
    name: "Coordinator",
    line: "Plans the reasoning steps from de-identified context.",
    where: "Cloud · Groq",
    dependency: "groq",
    Icon: Brain,
  },
  {
    name: "Medical Analyzer",
    line: "Assesses symptoms and vitals against the patient record.",
    where: "Local · MedGemma",
    dependency: "ollama",
    Icon: Stethoscope,
  },
  {
    name: "History Summarizer",
    line: "Turns past records into a timeline of patterns.",
    where: "Local · MedGemma",
    dependency: "ollama",
    Icon: History,
  },
  {
    name: "Translator",
    line: "Translates Hindi and Kannada to and from English.",
    where: "Local · Ollama",
    dependency: "ollama",
    Icon: Languages,
  },
  {
    name: "Caregiver Notifier",
    line: "Sends alerts to caregivers by email, SMS or push.",
    where: "Backend",
    Icon: BellRing,
  },
];

export default function AgentTeam() {
  const { backendOnline } = useContext(AppContext);
  const [health, setHealth] = useState({});

  useEffect(() => {
    if (!backendOnline) return undefined;
    let active = true;
    healthApi
      .dependencies()
      // The endpoint answers 503 when any dependency is down; the body still lists each.
      .catch((err) => err.data)
      .then((data) => {
        if (!active || !data?.dependencies) return;
        setHealth(Object.fromEntries(data.dependencies.map((d) => [d.name, d])));
      });
    return () => {
      active = false;
    };
  }, [backendOnline]);

  const statusOf = (name) => {
    const dep = backendOnline && health[name];
    if (!dep) return null;
    const ready = dep.status === "healthy" && dep.details?.model_available !== false;
    return { ready, label: ready ? "Service ready" : "Service unavailable" };
  };

  return (
    <div className="team">
      <svg className="team-thread" viewBox="0 0 1000 120" preserveAspectRatio="none" aria-hidden="true">
        <path className="base" d="M100 34 C190 34 210 90 300 90 S410 34 500 34 610 90 700 90 810 34 900 34" />
        <path className="pulse" pathLength="100" d="M100 34 C190 34 210 90 300 90 S410 34 500 34 610 90 700 90 810 34 900 34" />
      </svg>
      <ul>
        {AGENTS.map(({ name, line, where, dependency, Icon }) => {
          const status = statusOf(dependency);
          const AgentGlyph = Icon;
          return (
            <li key={name}>
              <span className="team-node" aria-hidden="true">
                <AgentGlyph size={26} />
              </span>
              <h3>{name}</h3>
              <p>{line}</p>
              <span className="team-where">{where}</span>
              {status && (
                <span className={`team-status${status.ready ? " ready" : ""}`}>{status.label}</span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
