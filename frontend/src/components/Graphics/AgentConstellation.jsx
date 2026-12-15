import React from "react";
import { Activity } from "lucide-react";
import { AGENT_KEYS } from "../../constants/theme";
import AgentIcon from "../Common/AgentIcon";
import { Rings } from "./Organic";

/**
 * Six specialists around one shared pipeline.
 * A link animates only for keys in `active` (real "processing" state).
 */
const POSITIONS = [
  [50, 9],
  [87, 29],
  [87, 71],
  [50, 91],
  [13, 71],
  [13, 29],
];

export default function AgentConstellation({ agents, selected, onSelect, active = [], label }) {
  return (
    <div className="constellation" role="group" aria-label={label}>
      <Rings />
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <ellipse className="constellation-orbit" cx="50" cy="50" rx="37" ry="41" />
        {AGENT_KEYS.map((key, i) => {
          const [x, y] = POSITIONS[i];
          const bend = i % 2 ? 9 : -9;
          return (
            <path
              key={key}
              className={`constellation-link${selected === key ? " selected" : ""}${
                active.includes(key) ? " active" : ""
              }`}
              d={`M50 50 Q ${(50 + x) / 2 + bend} ${(50 + y) / 2 - bend} ${x} ${y}`}
              vectorEffect="non-scaling-stroke"
            />
          );
        })}
      </svg>

      <span className="constellation-core" aria-hidden="true">
        <Activity size={30} />
      </span>

      {AGENT_KEYS.map((key, i) => (
        <button
          key={key}
          type="button"
          className={`constellation-node${selected === key ? " selected" : ""}`}
          aria-pressed={selected === key}
          onClick={() => onSelect(key)}
          style={{ left: `${POSITIONS[i][0]}%`, top: `${POSITIONS[i][1]}%` }}
        >
          <span className="constellation-icon">
            <AgentIcon agentKey={key} size={20} color="currentColor" />
          </span>
          <span className="constellation-name">{agents[key].name}</span>
        </button>
      ))}
    </div>
  );
}
