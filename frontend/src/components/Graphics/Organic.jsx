import React from "react";

/** Decorative organic primitives. All are aria-hidden. */

/** Curved section transition; `tone` is the colour of the section it belongs to. */
export function Wave({ tone = "mint", edge = "top" }) {
  return (
    <svg className={`wave ${edge} ${tone}`} viewBox="0 0 1440 120" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 74C190 8 390 4 610 46s420 92 610 54c92-18 165-48 220-78v98H0Z" />
    </svg>
  );
}

/** A ribbon of parallel curves that reads as information flowing. */
export function FlowLines({ className = "", count = 9 }) {
  return (
    <svg className={`flow-lines ${className}`} viewBox="0 0 1440 520" preserveAspectRatio="none" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => {
        const o = i * 13;
        const d = `M-40 ${330 + o} C 220 ${170 + o * 1.7}, 420 ${470 - o}, 700 ${300 + o * 0.6} S 1120 ${40 + o * 2.1}, 1480 ${150 + o}`;
        return (
          <g key={o}>
            <path d={d} style={{ opacity: 0.34 - i * 0.028 }} />
            {i % 4 === 0 && <path className="pulse" d={d} pathLength="100" style={{ animationDelay: `${i * -1.7}s` }} />}
          </g>
        );
      })}
    </svg>
  );
}

/** Slowly turning rings with satellites, used to frame a centrepiece. */
export function Rings({ className = "" }) {
  return (
    <svg className={`rings ${className}`} viewBox="0 0 400 400" aria-hidden="true">
      <g className="spin">
        <circle cx="200" cy="200" r="196" strokeDasharray="1 9" />
        <circle className="dot" cx="200" cy="4" r="5" />
      </g>
      <g className="spin reverse">
        <circle cx="200" cy="200" r="168" strokeDasharray="220 46 90 46" />
        <circle className="dot" cx="368" cy="200" r="3.5" />
      </g>
      <circle cx="200" cy="200" r="138" />
    </svg>
  );
}
