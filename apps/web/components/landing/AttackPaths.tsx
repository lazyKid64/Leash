"use client";
import { useEffect, useRef, useState } from "react";

const ROWS = [
  { y: 42, color: "#ef4444", nodes: ["Prompt injection", "Pay a new address", "Seller list", "Blocked"] },
  { y: 107, color: "#ef4444", nodes: ["Seller overcharges", "Quote up 40%", "Price guard", "Blocked"] },
  { y: 172, color: "#f59e0b", nodes: ["Leaked agent key", "Many small calls", "Hourly cap", "Waits for you"] },
];
const RULE = 2;
const STEP = 800;
/** Four steps for each row, then a pause with every result showing. */
const TICKS = ROWS.length * 4 + 3;
const center = (i: number) => 80 + i * 173;

/** Three attacks, one after another: a pulse runs along the path, the rule lights up, and the result appears. */
export function AttackPaths() {
  const ref = useRef<SVGSVGElement>(null);
  const [visible, setVisible] = useState(false);
  // Starts at the end, so the finished picture shows before the script runs and when motion is reduced.
  const [tick, setTick] = useState(TICKS - 1);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry!.isIntersecting), { threshold: 0.5 });
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!visible) return;
    setTick(0);
    const id = setInterval(() => setTick((t) => (t + 1) % TICKS), STEP);
    return () => clearInterval(id);
  }, [visible]);

  return (
    <svg
      ref={ref}
      viewBox="0 0 680 235"
      className="w-full min-w-[560px]"
      role="img"
      aria-label="Three attacks, the rule each one breaks, and what the vault does"
    >
      {["ATTACK", "WHAT IT TRIES", "RULE", "RESULT"].map((h, i) => (
        <text key={h} x={center(i)} y="20" textAnchor="middle" fill="#ffffff70" fontSize="9.5" fontFamily="monospace">{h}</text>
      ))}
      {ROWS.map((row, r) => {
        // Below 0 the attack hasn't started; from 3 on it has been stopped.
        const at = tick - r * 4;
        const mid = row.y + 18;
        // A row resets at once; only going forward is animated.
        const move = (ms: number, delay = 0) => (at < 1 ? "none" : `all ${ms}ms ease-in-out ${delay}ms`);
        return (
          <g key={row.y}>
            {[0, 1, 2].map((i) => (
              <g key={i} stroke={row.color} strokeWidth="1.8" fill="none">
                <path d={`M${center(i) + 65} ${mid} H${center(i + 1) - 65}`} strokeOpacity="0.22" />
                <path
                  d={`M${center(i) + 65} ${mid} H${center(i + 1) - 65}`}
                  pathLength={1}
                  strokeDasharray="1 2"
                  style={{ strokeDashoffset: at > i ? 0 : 1.05, transition: move(260, 220) }}
                />
              </g>
            ))}
            {/* The boxes hide the pulse, so it only shows on the lines between them. */}
            <g style={{ transform: `translateX(${center(Math.min(Math.max(at, 0), 3))}px)`, transition: move(700), opacity: at < 0 ? 0 : 1 }}>
              <circle cy={mid} r="9" fill={row.color} opacity="0.3" />
              <circle cy={mid} r="4" fill="#fff" />
            </g>
            {row.nodes.map((label, i) => {
              const on = at >= i;
              const color = i === RULE ? "#4c6bff" : row.color;
              // The rule flares while the attack is held there; the result keeps its tint.
              const flare = at === i;
              return (
                <g key={label}>
                  <rect x={center(i) - 65} y={row.y} width="130" height="36" rx="7" fill="#12141c" />
                  <rect
                    x={center(i) - 65}
                    y={row.y}
                    width="130"
                    height="36"
                    rx="7"
                    fill={color}
                    stroke={color}
                    strokeWidth={flare ? 2 : 1.2}
                    style={{
                      fillOpacity: !on ? 0 : flare ? 0.32 : i === 3 ? 0.18 : 0.05,
                      strokeOpacity: !on ? 0.28 : flare || i === 3 ? 1 : 0.6,
                      filter: flare ? `drop-shadow(0 0 7px ${color})` : "none",
                      transition: move(260, flare && i ? 420 : 0),
                    }}
                  />
                  <text
                    x={center(i)}
                    y={row.y + 22}
                    textAnchor="middle"
                    fill="#f8fafc"
                    fontSize="10.5"
                    fontFamily="monospace"
                    style={{ opacity: on ? 1 : 0.62, transition: move(260, i ? 420 : 0) }}
                  >
                    {label}
                  </text>
                </g>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}
