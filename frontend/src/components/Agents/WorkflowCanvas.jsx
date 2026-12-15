import React, { useState } from "react";
import { BellRing, ChevronDown, Cloud, Cpu, Database, FileDown, RotateCcw, ShieldCheck } from "lucide-react";

/*
 * Visualises the backend analysis pipeline (workers/analysis_worker.py).
 * The task API reports only queued / processing / completed / failed, so no
 * per-stage progress is invented: all stages are shown as one running unit.
 */
const STAGES = [
  {
    id: "privacy",
    name: "Privacy filter",
    where: "Backend · de-identification",
    Icon: ShieldCheck,
    detail: "Builds a de-identified context before anything is sent to the cloud coordinator.",
  },
  {
    id: "cloud",
    name: "Groq coordinator",
    where: "Cloud · reasoning plan",
    Icon: Cloud,
    detail: "Produces a structured reasoning trace from the de-identified context. Runs alongside retrieval.",
  },
  {
    id: "rag",
    name: "Record retrieval",
    where: "Local · your records",
    Icon: Database,
    detail: "Searches this patient's records and vitals for relevant passages.",
  },
  {
    id: "local",
    name: "MedGemma 4B",
    where: "Local · analysis",
    Icon: Cpu,
    detail: "Combines the reasoning trace with patient context and writes the guidance, on this machine.",
  },
  {
    id: "policy",
    name: "Risk policy check",
    where: "Backend · caregiver alerts",
    Icon: BellRing,
    detail:
      "Runs after the answer is returned. Its outcome is not part of the task response; check the Alert Center.",
  },
];

const STATUS = {
  idle: ["Idle", ""],
  queued: ["Queued", "running"],
  processing: ["Running", "running"],
  completed: ["Completed", "completed"],
  failed: ["Failed", "failed"],
  cloud: ["Cloud fallback", "fallback"],
  offline: ["Offline text", "fallback"],
};

function stageState(stageId, status) {
  if (status === "queued" || status === "processing") return stageId === "policy" ? "" : "running";
  if (status === "completed") return stageId === "policy" ? "" : "done";
  if (status === "failed") return "failed";
  return "";
}

export default function WorkflowCanvas({ run, agentName, available, onRetry, onExport, busy }) {
  const [openStage, setOpenStage] = useState(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const status = run?.status || "idle";
  const [label, tone] = STATUS[status] || STATUS.idle;
  const result = run?.result;
  const sources = Array.from(
    new Set(
      (Array.isArray(result?.sources) ? result.sources : []).map((s) =>
        [s?.title || s?.source_type || "Medical Record", s?.record_date].filter(Boolean).join(" · ")
      )
    )
  );
  const canRetry = run?.question && !busy && ["failed", "cloud", "offline"].includes(status);

  let note = `Send a message to run the pipeline with the ${agentName} focus.`;
  if (!available) note = "The local pipeline is unavailable, so replies skip these stages and use a fallback.";
  else if (tone === "running") note = "The server reports the run as a whole, not stage by stage.";
  else if (status === "completed") note = "Last run finished.";
  else if (status === "failed") note = "The local pipeline did not finish. A fallback reply was requested.";
  else if (status === "cloud") note = "Answered by the cloud assistant directly from your browser.";
  else if (status === "offline") note = "Neither service answered. A stored generic reply was shown.";

  return (
    <aside className={`card flow${panelOpen ? " open" : ""}`} aria-label="Agent workflow">
      <div className="flow-head">
        <h2 className="flow-title">Agent workflow</h2>
        <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span className={`flow-status ${tone}`} role="status">{label}</span>
          <button
            type="button"
            className="btn btn-ghost flow-toggle"
            aria-expanded={panelOpen}
            aria-label="Toggle workflow details"
            onClick={() => setPanelOpen((o) => !o)}
            style={{ padding: 8 }}
          >
            <ChevronDown size={15} style={{ transform: panelOpen ? "rotate(180deg)" : undefined }} />
          </button>
        </span>
      </div>

      <div className="flow-body">
        <p className="flow-note">{note}</p>

        <ol className="flow-list">
          {STAGES.map((s) => {
            const open = openStage === s.id;
            const Icon = s.Icon;
            return (
              <li key={s.id} className={`flow-item ${stageState(s.id, status)}`}>
                <button type="button" className="flow-node" aria-expanded={open} onClick={() => setOpenStage(open ? null : s.id)}>
                  <span className="flow-dot"><Icon size={17} /></span>
                  <span>
                    <span className="flow-name">{s.name}</span>
                    <span className="flow-where">
                      {s.id === "rag" && status === "completed"
                        ? `${sources.length} source${sources.length === 1 ? "" : "s"} used`
                        : s.where}
                    </span>
                  </span>
                </button>
                {open && <div className="flow-detail">{s.detail}</div>}
              </li>
            );
          })}
        </ol>

        {run && (
          <div className="flow-result">
            {run.error && <div className="flow-error">{run.error}</div>}
            <dl>
              <dt>Request</dt>
              <dd>{run.question}</dd>
              {run.taskId && (<><dt>Task</dt><dd className="mono">{run.taskId}</dd></>)}
              {result?.risk_level && (<><dt>AI risk level</dt><dd>{result.risk_level}</dd></>)}
              {run.seconds != null && (<><dt>Duration</dt><dd className="tabular-nums">{run.seconds}s</dd></>)}
            </dl>
            {sources.length > 0 && (
              <ul>
                {sources.map((label) => (
                  <li key={label}>{label}</li>
                ))}
              </ul>
            )}
            {status === "completed" && run.taskId && (
              <button type="button" className="btn btn-soft" onClick={() => onExport(run.taskId)} style={{ marginTop: 10 }}>
                <FileDown size={13} /> Export PDF
              </button>
            )}
            {canRetry && (
              <button type="button" className="btn btn-secondary" onClick={onRetry} style={{ marginTop: 10 }}>
                <RotateCcw size={13} /> Ask again
              </button>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
