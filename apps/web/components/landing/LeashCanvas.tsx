"use client";
import { useEffect, useRef } from "react";
import Link from "next/link";

const LABEL = "col-start-1 row-start-1 transition duration-300 ease-out motion-reduce:transition-none";
const CHEVRON = [[1.6, 1.7], [3.8, 3.6], [5.9, 5.5], [3.8, 7.4], [1.6, 9.3]] as const;

/** Signature .button05 / .button05--secondary CTA. */
export function LeashButton({
  href,
  children,
  variant = "primary",
  className = "",
}: {
  href: string;
  children: React.ReactNode;
  variant?: "primary" | "secondary";
  className?: string;
}) {
  const isPrimary = variant === "primary";
  return (
    <Link
      href={href}
      className={`group relative inline-flex items-center justify-between gap-3.5 overflow-hidden rounded-[6px] px-4 py-2.5 text-[13px] font-medium uppercase tracking-[-0.015em] transition-all duration-150 hover:-translate-y-0.5 ${
        isPrimary
          ? "border border-[#6f8bff]/75 bg-[linear-gradient(180deg,#3d5dfe_0%,#2c4cfd_55%,#1f3fe0_100%)] text-white shadow-[0_0_0_1px_rgba(255,255,255,0.14)_inset,0_1px_0_rgba(255,255,255,0.32)_inset,0_6px_26px_rgba(44,76,253,0.48)] hover:shadow-[0_0_0_1px_rgba(255,255,255,0.22)_inset,0_1px_0_rgba(255,255,255,0.4)_inset,0_8px_32px_rgba(44,76,253,0.65)] hover:text-white"
          : "border border-[#d8dde8] bg-[linear-gradient(180deg,#ffffff_0%,#f2f4f8_100%)] text-[#0b43a2] shadow-[0_1px_0_rgba(255,255,255,0.95)_inset,0_6px_20px_rgba(0,0,0,0.38)] hover:text-[#0b43a2]"
      } ${className}`}
    >
      {/* On hover the label shrinks to the right while its copy grows in from the left. */}
      <span className="grid whitespace-nowrap">
        <span className={`${LABEL} origin-right group-hover:scale-x-0 group-hover:opacity-0 group-focus-visible:scale-x-0 group-focus-visible:opacity-0`}>
          {children}
        </span>
        <span aria-hidden="true" className={`${LABEL} origin-left scale-x-0 opacity-0 group-hover:scale-x-100 group-hover:opacity-100 group-focus-visible:scale-x-100 group-focus-visible:opacity-100`}>
          {children}
        </span>
      </span>
      {/* Dot chevrons >>>. A fourth waits on the left; on hover they all step right, one after another. */}
      <svg aria-hidden="true" viewBox="0 0 21 11" className="h-[11px] w-[21px] shrink-0" fill="currentColor">
        {[-1, 0, 1, 2].map((slot) => (
          <g
            key={slot}
            style={{ transitionDelay: `${(2 - slot) * 45}ms` }}
            className={`transition duration-300 ease-out group-hover:translate-x-[6.5px] group-focus-visible:translate-x-[6.5px] motion-reduce:transition-none ${
              slot === -1 ? "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100" : slot === 2 ? "group-hover:opacity-0 group-focus-visible:opacity-0" : ""
            }`}
          >
            {CHEVRON.map(([x, y]) => (
              <circle key={y} cx={x + slot * 6.5} cy={y} r="1.05" opacity={0.65 + slot * 0.15} />
            ))}
          </g>
        ))}
      </svg>
    </Link>
  );
}

/** Dense 3D sculpted radial mountain/crater particle mesh. */
export function HeroParticleMountain() {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let w = 0;
    let h = 0;

    function resize() {
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener("resize", resize);

    // Build polar rings (~6,400 points) forming a towering volcanic crater mountain
    type Point = { r: number; a: number; jitter: number };
    const rings = 68;
    const pts: Point[] = [];
    for (let ir = 0; ir < rings; ir++) {
      const rNorm = 0.04 + (ir / (rings - 1)) * 0.96;
      const count = Math.round(32 + rNorm * 144);
      for (let ia = 0; ia < count; ia++) {
        const a = (ia / count) * Math.PI * 2 + (ir % 2) * (Math.PI / count);
        pts.push({ r: rNorm, a, jitter: Math.sin(ir * 12.9898 + ia * 78.233) * 0.5 });
      }
    }

    function mountainHeight(r: number, a: number, time: number): number {
      // Sculpted tall cone with volcanic summit crater rim
      const outerSlope = Math.exp(-Math.pow(r * 1.38, 1.48)) * 1.56;
      const craterDip = Math.exp(-Math.pow(r / 0.145, 2.2)) * 0.48;
      const rimRidge = Math.exp(-Math.pow((r - 0.175) / 0.06, 2)) * 0.28;

      // Angular ridges / gullies flowing down the slopes
      const ridges =
        Math.sin(a * 5 + r * 3.8 + time * 0.35) * 0.09 +
        Math.cos(a * 8 - r * 5.2 - time * 0.25) * 0.055 +
        Math.sin(a * 13 + r * 8.1) * 0.025;

      // Organic asymmetry matching reference peak silhouette
      const asym = Math.sin(a - 0.7) * 0.075 * Math.exp(-r * 2.1) + Math.cos(a * 3 + 0.5) * 0.065 * (1 - r * 0.4);
      const breath = Math.sin(time * 0.8 + r * 4.5 + a * 2) * 0.014;

      return outerSlope - craterDip + rimRidge + (ridges + asym) * Math.min(1, r * 3.5) + breath;
    }

    function draw(t: number) {
      if (!ctx) return;
      const time = t * 0.0007;
      ctx.clearRect(0, 0, w, h);

      // Subtle atmospheric halo behind the summit crater
      const halo = ctx.createRadialGradient(w * 0.50, h * 0.27, 12, w * 0.50, h * 0.33, Math.max(w, h) * 0.42);
      halo.addColorStop(0, "rgba(62, 110, 255, 0.34)");
      halo.addColorStop(0.45, "rgba(18, 68, 180, 0.14)");
      halo.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, w, h);

      const scaleX = Math.min(w * 0.88, 1340);
      const scaleZ = Math.min(w * 0.74, 1080);
      const elevScale = Math.min(h * 0.94, 860);
      const camDist = 2.45;
      const tilt = 0.32;
      const cosT = Math.cos(tilt);
      const sinT = Math.sin(tilt);
      const rotY = time * 0.06;
      const cosR = Math.cos(rotY);
      const sinR = Math.sin(rotY);

      const cx = w * 0.50;
      const cy = h * 0.92;

      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        const a = p.a;
        const r = p.r;
        const hVal = mountainHeight(r, a, time);

        // 3D world coords
        const wx = Math.cos(a) * r * 1.18;
        const wz = Math.sin(a) * r;
        const rx = wx * cosR - wz * sinR;
        const rz = wx * sinR + wz * cosR;

        // Tilt camera gently onto summit crater
        const ry = hVal * 0.82;
        const ty = ry * cosT - rz * sinT;
        const tz = ry * sinT + rz * cosT + camDist;
        if (tz <= 0.4) continue;

        const persp = 1.62 / tz;
        const sx = cx + rx * scaleX * persp;
        const sy = cy - ty * elevScale * persp - (rz * 0.04 * scaleZ * persp);

        if (sx < -20 || sx > w + 20 || sy < -20 || sy > h + 20) continue;

        // Highlight the crater rim crest and front-facing ridge highlights
        const isRim = r > 0.11 && r < 0.245;
        const rimGlow = isRim
          ? Math.max(0, 1 - Math.abs(r - 0.175) / 0.07) * (0.55 + 0.45 * Math.max(0, Math.sin(a * 4 + 1.2 + time * 0.5)))
          : 0;
        const slopeLight = Math.max(0, Math.min(1, hVal * 0.82));
        const depthFade = Math.max(0.24, Math.min(1, (tz - 1.0) < 2.3 ? 1.18 - (tz - 1.0) * 0.3 : 0.36));
        const edgeFade = Math.max(0, 1 - Math.pow(Math.max(0, r - 0.78) / 0.24, 1.8));

        const alpha = Math.min(1, (0.34 + slopeLight * 0.48 + rimGlow * 0.82) * depthFade * edgeFade);
        if (alpha < 0.05) continue;

        let color: string;
        if (rimGlow > 0.38) {
          color = `rgba(214, 232, 255, ${Math.min(1, alpha * 1.25)})`;
        } else if (rimGlow > 0.12 || (slopeLight > 0.55 && rz > -0.25)) {
          color = `rgba(116, 168, 255, ${alpha})`;
        } else if (slopeLight > 0.28) {
          color = `rgba(42, 92, 240, ${alpha})`;
        } else {
          color = `rgba(16, 52, 152, ${alpha})`;
        }

        const dotSize = (0.9 + persp * 1.25 + rimGlow * 1.1) * (isRim ? 1.15 : 1);
        ctx.fillStyle = color;
        ctx.fillRect(sx - dotSize * 0.5, sy - dotSize * 0.5, dotSize, dotSize);
      }

      raf = requestAnimationFrame(draw);
    }

    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" className="absolute inset-0 h-full w-full" />;
}

/** Dotted interior sphere + glowing triangulated wireframe silhouette. */
export function AboutWireframeGlobe() {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    const size = 580;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Dense interior dotted sphere points
    const dots: { lat: number; lon: number }[] = [];
    for (let i = 0; i <= 22; i++) {
      const lat = (i / 22 - 0.5) * Math.PI * 0.96;
      const ringCount = Math.max(10, Math.round(Math.cos(lat) * 44));
      for (let j = 0; j < ringCount; j++) {
        dots.push({ lat, lon: (j / ringCount) * Math.PI * 2 });
      }
    }

    // Coarser wireframe lattice for triangulated outer edges
    const latSteps = 9;
    const lonSteps = 16;
    type Vec3 = { x: number; y: number; z: number };
    const lattice: { lat: number; lon: number }[][] = [];
    for (let i = 0; i <= latSteps; i++) {
      const lat = (i / latSteps - 0.5) * Math.PI * 0.9;
      const row: { lat: number; lon: number }[] = [];
      for (let j = 0; j < lonSteps; j++) {
        row.push({ lat, lon: (j / lonSteps) * Math.PI * 2 });
      }
      lattice.push(row);
    }

    function project(lat: number, lon: number, rot: number, cx: number, cy: number, R: number): Vec3 {
      const l = lon + rot;
      const x3 = Math.cos(lat) * Math.cos(l);
      const y3 = Math.sin(lat);
      const z3 = Math.cos(lat) * Math.sin(l);
      // Slight tilt
      const ty = y3 * 0.94 - z3 * 0.34;
      const tz = y3 * 0.34 + z3 * 0.94;
      return { x: cx + x3 * R, y: cy + ty * R, z: tz };
    }

    function draw(t: number) {
      if (!ctx) return;
      const rot = t * 0.00022;
      ctx.clearRect(0, 0, size, size);
      const cx = size / 2;
      const cy = size / 2;
      const R = 215;

      // Ambient cobalt glow
      const grad = ctx.createRadialGradient(cx, cy, R * 0.25, cx, cy, R * 1.18);
      grad.addColorStop(0, "rgba(19, 59, 181, 0.28)");
      grad.addColorStop(0.65, "rgba(11, 67, 162, 0.12)");
      grad.addColorStop(1, "rgba(1, 1, 1, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);

      // Triangulated wireframe mesh edges
      const projected = lattice.map((row) => row.map((v) => project(v.lat, v.lon, rot, cx, cy, R)));
      ctx.lineWidth = 0.85;
      for (let i = 0; i < latSteps; i++) {
        for (let j = 0; j < lonSteps; j++) {
          const nj = (j + 1) % lonSteps;
          const p0 = projected[i][j];
          const p1 = projected[i][nj];
          const p2 = projected[i + 1][j];
          const p3 = projected[i + 1][nj];

          const pairs: [Vec3, Vec3][] = [
            [p0, p1],
            [p0, p2],
            [p0, p3],
          ];
          for (const [a, b] of pairs) {
            const zAvg = (a.z + b.z) * 0.5;
            if (zAvg < -0.18) continue;
            // Brighter near silhouette limb & front
            const distFromCenter = Math.hypot((a.x + b.x) * 0.5 - cx, (a.y + b.y) * 0.5 - cy) / R;
            const rimBoost = Math.pow(Math.min(1, distFromCenter), 2) * 0.45;
            const edgeAlpha = Math.max(0.05, Math.min(0.68, (zAvg + 0.35) * 0.28 + rimBoost * 0.65));
            ctx.strokeStyle =
              rimBoost > 0.28
                ? `rgba(44, 96, 255, ${edgeAlpha})`
                : `rgba(19, 59, 181, ${edgeAlpha})`;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      // Wireframe vertex nodes
      for (const row of projected) {
        for (const v of row) {
          if (v.z < -0.05) continue;
          ctx.fillStyle = `rgba(111, 155, 255, ${0.22 + v.z * 0.55})`;
          ctx.beginPath();
          ctx.arc(v.x, v.y, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Dense interior dot cloud
      for (const d of dots) {
        const p = project(d.lat, d.lon, rot, cx, cy, R * 0.94);
        if (p.z < -0.3) continue;
        const depth = (p.z + 1) * 0.5;
        ctx.fillStyle = `rgba(148, 186, 255, ${0.08 + depth * 0.42})`;
        ctx.fillRect(p.x - 0.8, p.y - 0.8, 1.6, 1.6);
      }

      raf = requestAnimationFrame(draw);
    }

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  return <canvas ref={ref} aria-hidden="true" className="h-[520px] w-[520px] max-w-full" />;
}
