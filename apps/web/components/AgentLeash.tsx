"use client";
import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion, useSpring, useTransform } from "motion/react";
import { Bot, Skull, Store } from "lucide-react";
import type { Scene } from "@/lib/agent";
import { Logo } from "./Logo";

const RED = "#FF6B57";
const SPRING = { stiffness: 85, damping: 13, mass: 0.9 };

/**
 * The run as a map: the vault, the agent tied to it, and the sellers it visits. Sellers inside the arc are on the
 * signed plan. When the vault stops a payment, the leash goes tight at the arc.
 */
export function AgentLeash({ scene, limit, balance }: { scene: Scene; limit?: string; balance?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [{ w, h }, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const seen = new ResizeObserver(([entry]) => {
      const r = entry!.contentRect;
      setSize({ w: r.width, h: r.height });
    });
    seen.observe(box.current!);
    return () => seen.disconnect();
  }, []);

  const narrow = w < 520;
  const vault = { x: narrow ? 46 : 84, y: h / 2 };
  const reach = (narrow ? 0.68 : 0.62) * w;
  const inside = scene.sellers.filter((s) => s.state !== "offer");
  const offers = scene.sellers.filter((s) => s.state === "offer");
  const stranger = { x: w - (narrow ? 32 : 76), y: h * (narrow ? 0.14 : 0.3) };

  /** Where the arc is at height `y`. */
  const edge = (y: number) => vault.x + Math.sqrt(Math.max(0, reach ** 2 - (y - vault.y) ** 2));

  /** Planned sellers sit on a curve inside the arc, the rest in a column outside it. */
  function place(host: string) {
    const i = inside.findIndex((s) => s.host === host);
    if (i >= 0) {
      const r = reach * (narrow ? 0.72 : 0.62);
      const t = inside.length === 1 ? 0.28 : i / (inside.length - 1);
      const y = (narrow ? 50 : 64) + t * (h - 128);
      const dy = Math.min(Math.abs(y - vault.y), r * 0.95);
      return { x: vault.x + Math.sqrt(r * r - dy * dy), y };
    }
    const j = offers.findIndex((s) => s.host === host);
    return { x: w - (narrow ? 26 : 178), y: 34 + ((j + 0.5) / Math.max(offers.length, 1)) * (h - 68) };
  }

  const home = { x: vault.x + (narrow ? 62 : 96), y: vault.y + 34 };
  let agent = home;
  // Low on the arc, between two rows of sellers, so it never covers a name.
  const lookout = vault.y + h * 0.18;
  if (scene.at === "looking") agent = { x: edge(lookout) - 26, y: lookout };
  else if (scene.at === "stranger") {
    const angle = Math.atan2(stranger.y - vault.y, stranger.x - vault.x);
    agent = { x: vault.x + Math.cos(angle) * (reach - 24), y: vault.y + Math.sin(angle) * (reach - 24) };
  } else if (scene.at !== "home") {
    const p = place(scene.at.host);
    agent = { x: p.x - 44, y: p.y };
  }
  const away = Math.hypot(agent.x - vault.x, agent.y - vault.y);
  const slack = scene.pulled ? 0 : Math.max(26, 78 - away * 0.12);

  const still = useReducedMotion();
  const x = useSpring(agent.x, SPRING);
  const y = useSpring(agent.y, SPRING);
  const sag = useSpring(slack, SPRING);
  const placed = useRef(false);
  useEffect(() => {
    if (!w) return;
    const move = still || !placed.current ? "jump" : "set";
    x[move](agent.x);
    y[move](agent.y);
    sag[move](slack);
    placed.current = true;
  }, [w, agent.x, agent.y, slack, still, x, y, sag]);
  const rope = useTransform(() => {
    const [ax, ay, s] = [x.get(), y.get(), sag.get()];
    return `M ${vault.x} ${vault.y} Q ${(vault.x + ax) / 2} ${(vault.y + ay) / 2 + s} ${ax} ${ay}`;
  });

  const line = scene.pulled || scene.hijacked ? RED : "#9FC7FF";
  return (
    <div ref={box} aria-hidden="true" className="relative min-h-[300px] flex-1 overflow-hidden sm:min-h-[380px]">
      {w > 0 && (
        <>
          <svg width={w} height={h} className="absolute inset-0">
            <defs>
              <radialGradient id="reach" gradientUnits="userSpaceOnUse" cx={vault.x} cy={vault.y} r={reach}>
                <stop offset="0" stopColor="#2C4CFD" stopOpacity="0.3" />
                <stop offset="1" stopColor="#2C4CFD" stopOpacity="0.05" />
              </radialGradient>
            </defs>
            <circle
              cx={vault.x}
              cy={vault.y}
              r={reach}
              fill={scene.signed ? "url(#reach)" : "none"}
              stroke={scene.pulled && scene.at === "stranger" ? RED : "#4C6BFF"}
              strokeOpacity={scene.signed ? 0.9 : 0.4}
              strokeWidth={scene.signed ? 1.5 : 1}
              strokeDasharray={scene.signed ? undefined : "3 7"}
              className="transition-[stroke] duration-300"
            />
            <motion.path
              d={rope}
              fill="none"
              stroke={line}
              strokeWidth={scene.pulled ? 2.5 : 2}
              strokeLinecap="round"
              className="transition-[stroke] duration-300"
            />
          </svg>

          <span
            className="absolute text-[12px] text-[#9FC7FF]"
            style={narrow ? { left: 14, bottom: 10 } : { right: w - edge(h - 20) + 16, bottom: 12 }}
          >
            {scene.signed ? (limit ? `Your limit: ${limit}` : "Your limit") : "No budget signed"}
          </span>

          {scene.sellers.map((s) => {
            const p = place(s.host);
            const here = typeof scene.at === "object" && scene.at.host === s.host;
            const offer = s.state === "offer";
            return (
              <div
                key={s.host}
                className="absolute left-0 top-0 flex items-center gap-2 transition-[transform,opacity] duration-700 ease-out motion-reduce:transition-none"
                style={{
                  transform: `translate(${p.x}px, ${p.y}px) translate(-15px, -50%)`,
                  opacity: offer ? (scene.hijacked ? 0 : scene.signed ? 0.35 : 0.8) : 1,
                }}
              >
                <span
                  className={`flex size-[30px] shrink-0 items-center justify-center rounded-full border transition-colors duration-300 ${
                    here
                      ? scene.pulled
                        ? "border-[#FF6B57] bg-[#3A1414] text-white"
                        : "border-white bg-[#2C4CFD] text-white"
                      : offer
                        ? "border-white/20 bg-[#0B0C10] text-[#7E8CA8]"
                        : "border-[#6F8BFF] bg-[#101A45] text-[#D7E5FF]"
                  }`}
                >
                  <Store className="size-[15px]" strokeWidth={1.8} />
                </span>
                {!(narrow && offer) && (
                  <span
                    className={`truncate text-[12.5px] ${offer ? "text-[#8A98B5]" : "text-white"} ${narrow ? "absolute left-[15px] top-[34px] w-[108px] -translate-x-1/2 text-center !text-[12px]" : ""}`}
                    style={narrow ? undefined : { maxWidth: offer ? 128 : edge(p.y) - p.x - 34 }}
                  >
                    {s.host}
                  </span>
                )}
              </div>
            );
          })}

          <div
            className="absolute left-0 top-0 flex flex-col items-center gap-1.5 text-[12.5px] text-[#FF8A65] transition-opacity duration-500"
            style={{ transform: `translate(${stranger.x}px, ${stranger.y}px) translate(-50%, -22px)`, opacity: scene.hijacked ? 1 : 0 }}
          >
            <span className="flex size-11 items-center justify-center rounded-full border border-[#FF6B57] bg-[#3A1414]">
              <Skull className="size-5" strokeWidth={1.8} />
            </span>
            {!narrow && "Attacker"}
          </div>

          <div
            className="absolute left-0 top-0 flex flex-col items-center"
            style={{ transform: `translate(${vault.x}px, ${vault.y}px) translate(-50%, -32px)` }}
          >
            <span className="flex size-16 items-center justify-center rounded-2xl border border-[#6F8BFF] bg-[#0B1330]">
              <Logo light size={34} />
            </span>
            <span className="mt-2 text-[12.5px] text-white">Vault</span>
            {balance && <span className="text-[12.5px] tabular-nums text-[#9FC7FF]">{balance}</span>}
          </div>

          <motion.div className="absolute left-0 top-0" style={{ x, y }}>
            <span
              className={`flex size-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 transition-colors duration-300 ${
                scene.hijacked ? "border-[#FFB4A6] bg-[#DC2626] text-white" : "border-[#2C4CFD] bg-white text-[#1830B8]"
              }`}
            >
              <Bot className="size-[21px]" strokeWidth={2} />
            </span>
          </motion.div>
        </>
      )}
    </div>
  );
}
