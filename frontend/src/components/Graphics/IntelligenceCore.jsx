import React, { useEffect, useRef } from "react";

/**
 * The product's visual identity: a slowly turning sphere of linked points.
 * Decorative only. It never represents live agent activity unless the caller
 * passes `energy` from real state (e.g. the voice screen while listening).
 */

const GOLDEN = Math.PI * (3 - Math.sqrt(5));

function buildSphere(count) {
  const points = Array.from({ length: count }, (_, i) => {
    const y = 1 - (i / (count - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    return { x: Math.cos(GOLDEN * i) * r, y, z: Math.sin(GOLDEN * i) * r };
  });
  const links = [];
  for (let i = 0; i < count; i += 1) {
    const near = points
      .map((p, j) => [j, (p.x - points[i].x) ** 2 + (p.y - points[i].y) ** 2 + (p.z - points[i].z) ** 2])
      .filter(([j]) => j > i)
      .sort((a, b) => a[1] - b[1])
      .slice(0, 3);
    near.forEach(([j, d]) => d < 0.22 && links.push([i, j]));
  }
  return { points, links };
}

export default function IntelligenceCore({ density = 260, energy = 1, className = "" }) {
  const canvasRef = useRef(null);
  const energyRef = useRef(energy);

  useEffect(() => {
    energyRef.current = energy;
  }, [energy]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!ctx) return undefined;

    const { points, links } = buildSphere(density);
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    let size = 0;
    let angle = 0.6;
    let clock = 0;
    let frame = 0;
    let visible = true;

    const resize = () => {
      size = canvas.clientWidth;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = size * dpr;
      canvas.height = size * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = () => {
      const c = size / 2;
      const radius = size * 0.34;
      pointer.x += (pointer.tx - pointer.x) * 0.05;
      pointer.y += (pointer.ty - pointer.y) * 0.05;
      const yaw = angle + pointer.x * 0.7;
      const pitch = -0.35 + pointer.y * 0.45;
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      const cp = Math.cos(pitch);
      const sp = Math.sin(pitch);

      ctx.clearRect(0, 0, size, size);

      const glow = ctx.createRadialGradient(c - radius * 0.3, c - radius * 0.4, radius * 0.1, c, c, radius * 1.45);
      glow.addColorStop(0, "rgba(255,255,255,0.95)");
      glow.addColorStop(0.45, "rgba(221,243,239,0.75)");
      glow.addColorStop(1, "rgba(221,243,239,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, size, size);

      const projected = points.map((p, i) => {
        // Gentle organic breathing along the radius.
        const wobble = 1 + Math.sin(clock * 1.4 + i * 0.37) * 0.028 * energyRef.current;
        const x1 = p.x * cy - p.z * sy;
        const z1 = p.x * sy + p.z * cy;
        const y2 = p.y * cp - z1 * sp;
        const z2 = p.y * sp + z1 * cp;
        const persp = 2.8 / (2.8 - z2);
        return {
          x: c + x1 * radius * wobble * persp,
          y: c + y2 * radius * wobble * persp,
          depth: (z2 + 1) / 2,
        };
      });

      ctx.lineWidth = 0.8;
      links.forEach(([a, b]) => {
        const depth = (projected[a].depth + projected[b].depth) / 2;
        ctx.strokeStyle = `rgba(8,127,131,${0.05 + depth * 0.3})`;
        ctx.beginPath();
        ctx.moveTo(projected[a].x, projected[a].y);
        ctx.lineTo(projected[b].x, projected[b].y);
        ctx.stroke();
      });

      projected.forEach((p, i) => {
        const bright = i % 17 === 0;
        ctx.fillStyle = bright
          ? `rgba(32,184,174,${0.35 + p.depth * 0.65})`
          : `rgba(6,78,79,${0.15 + p.depth * 0.7})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, (bright ? 2.6 : 1.2) + p.depth * 1.3, 0, Math.PI * 2);
        ctx.fill();
      });

      // Two orbital rings, each carrying one travelling point.
      [
        { rx: 1.38, ry: 0.42, tilt: -0.42, speed: 0.7 },
        { rx: 1.22, ry: 0.62, tilt: 0.75, speed: -0.45 },
      ].forEach((ring) => {
        ctx.strokeStyle = "rgba(8,127,131,0.16)";
        ctx.beginPath();
        ctx.ellipse(c, c, radius * ring.rx, radius * ring.ry, ring.tilt, 0, Math.PI * 2);
        ctx.stroke();
        const t = clock * ring.speed;
        const ex = Math.cos(t) * radius * ring.rx;
        const ey = Math.sin(t) * radius * ring.ry;
        ctx.fillStyle = "#20B8AE";
        ctx.beginPath();
        ctx.arc(
          c + ex * Math.cos(ring.tilt) - ey * Math.sin(ring.tilt),
          c + ex * Math.sin(ring.tilt) + ey * Math.cos(ring.tilt),
          4,
          0,
          Math.PI * 2
        );
        ctx.fill();
      });
    };

    const tick = () => {
      angle += 0.0022 * energyRef.current;
      clock += 0.012 * energyRef.current;
      draw();
      frame = requestAnimationFrame(tick);
    };
    const start = () => {
      if (!reduced && visible && !frame) frame = requestAnimationFrame(tick);
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };

    const onPointer = (e) => {
      pointer.tx = e.clientX / window.innerWidth - 0.5;
      pointer.ty = e.clientY / window.innerHeight - 0.5;
    };

    const resizer = new ResizeObserver(() => {
      resize();
      draw();
    });
    resizer.observe(canvas);
    // Pause while scrolled out of view.
    const watcher = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) start();
      else stop();
    });
    watcher.observe(canvas);
    if (!reduced) window.addEventListener("pointermove", onPointer, { passive: true });
    resize();
    draw();
    start();

    return () => {
      stop();
      resizer.disconnect();
      watcher.disconnect();
      window.removeEventListener("pointermove", onPointer);
    };
  }, [density]);

  return <canvas ref={canvasRef} className={`core-canvas ${className}`} aria-hidden="true" />;
}
