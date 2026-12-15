import React from "react";

/** A distinct decorative motif for screens that have no hero of their own. */
const MOTIFS = {
  // Network of care
  "/doctors": (
    <>
      <path d="M60 60 L220 30 L380 66 L540 24 L700 58 L860 34 L1000 62" />
      <path d="M220 30 L300 90 L380 66 L470 100 L540 24" />
      {[60, 220, 380, 540, 700, 860].map((x, i) => (
        <circle key={x} className="solid" cx={x} cy={[60, 30, 66, 24, 58, 34][i]} r="6" />
      ))}
    </>
  ),
  // A pulse trace
  "/alerts": (
    <path d="M0 52 H250 L280 52 298 20 322 82 344 38 362 52 H640 L668 52 686 26 710 76 730 52 H1000" />
  ),
  // Layered records
  "/records": (
    <>
      {[0, 1, 2, 3, 4].map((i) => (
        <path key={i} d={`M0 ${24 + i * 14} C220 ${-10 + i * 18} 420 ${90 + i * 6} 640 ${40 + i * 12} S900 ${20 + i * 14} 1000 ${30 + i * 13}`} />
      ))}
    </>
  ),
  // Concentric identity
  "/profile": (
    <>
      {[18, 34, 52, 74, 100].map((r) => (
        <circle key={r} cx="820" cy="48" r={r} />
      ))}
      <path d="M0 48 H720" />
    </>
  ),
};

export default function PageArt({ path }) {
  if (!MOTIFS[path]) return null;
  return (
    <div className="page-art" aria-hidden="true">
      <svg viewBox="0 0 1000 96" preserveAspectRatio="xMidYMid slice">{MOTIFS[path]}</svg>
    </div>
  );
}
