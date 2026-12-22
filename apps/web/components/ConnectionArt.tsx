"use client";
import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { Store } from "lucide-react";
import { BrandLogo, type BrandId } from "./BrandLogo";
import { Logo } from "./Logo";

const STEP = 1_250;
const BLUE = "#6F8BFF";
const GREEN = "#3CE0AE";
const RED = "#FF6B57";

interface Beat {
  /** Which wire carries a pulse, and which way it runs. */
  pulse?: { wire: 0 | 1; back?: boolean };
  /** Lit places, from left to right: agent, vault, sellers. */
  lit: [boolean, boolean, boolean];
  color: string;
  text: string;
}

/** A payment that is allowed, then something the agent may never do. */
function story(agent: string, forbidden: string): Beat[] {
  return [
    { pulse: { wire: 0 }, lit: [true, false, false], color: BLUE, text: `${agent} asks to pay $0.10` },
    { lit: [false, true, false], color: BLUE, text: "Your vault checks the rules" },
    { pulse: { wire: 1 }, lit: [false, true, false], color: GREEN, text: "Allowed. The vault pays the seller" },
    { pulse: { wire: 1, back: true }, lit: [false, false, true], color: GREEN, text: "The seller sends the data back" },
    { pulse: { wire: 0, back: true }, lit: [true, false, false], color: GREEN, text: `${agent} gets what it paid for` },
    { pulse: { wire: 0 }, lit: [true, false, false], color: RED, text: `${agent} tries to: ${forbidden.toLowerCase()}` },
    { lit: [false, true, false], color: RED, text: "Refused. Only your wallet can do that" },
    { lit: [false, true, false], color: RED, text: "Refused. Only your wallet can do that" },
  ];
}

/** Your agent, the vault and the sellers on one line, playing what each may do. An example, not live data. */
export function ConnectionArt({ brand, agent, forbidden }: { brand: BrandId; agent: string; forbidden: string[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [tick, setTick] = useState(-1);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let id: ReturnType<typeof setInterval> | undefined;
    const observer = new IntersectionObserver(([entry]) => {
      clearInterval(id);
      if (entry!.isIntersecting) id = setInterval(() => setTick((t) => t + 1), STEP);
    });
    observer.observe(ref.current!);
    return () => {
      clearInterval(id);
      observer.disconnect();
    };
  }, []);

  const beats = story(agent, "");
  const round = Math.floor(Math.max(tick, 0) / beats.length);
  const beat = tick < 0 ? undefined : story(agent, forbidden[round % forbidden.length]!)[tick % beats.length]!;
  const places = [
    { label: agent, icon: <BrandLogo id={brand} size={34} /> },
    { label: "Your vault", icon: <Logo light size={38} /> },
    { label: "Sellers", icon: <Store className="size-8 text-[#D7E5FF]" strokeWidth={1.7} /> },
  ];

  return (
    <div ref={ref} className="flex flex-col items-center gap-5" aria-hidden="true">
      <div className="flex w-full max-w-[720px] items-start">
        {places.map((p, i) => {
          const on = !!beat?.lit[i];
          return (
            <div key={i} className={`flex items-start ${i ? "min-w-0 flex-1" : ""}`}>
              {i > 0 && (
                <div className="relative mt-[35px] h-0.5 min-w-0 flex-1 bg-[#2C4CFD]/40 sm:mt-[41px]">
                  {beat?.pulse?.wire === i - 1 && (
                    <motion.span
                      key={tick}
                      initial={{ left: beat.pulse.back ? "100%" : "0%" }}
                      animate={{ left: beat.pulse.back ? "0%" : "100%" }}
                      transition={{ duration: 0.85, ease: "easeInOut" }}
                      className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full"
                      style={{ background: beat.color, boxShadow: `0 0 16px 4px ${beat.color}` }}
                    />
                  )}
                </div>
              )}
              <div className="relative z-10 flex w-[72px] shrink-0 flex-col items-center gap-2.5 sm:w-[84px]">
                <span
                  className="flex size-[72px] items-center justify-center rounded-2xl border-2 bg-[#0A0F1F] transition-[border-color,box-shadow] duration-300 sm:size-[84px]"
                  style={{ borderColor: on ? beat!.color : "rgba(111,139,255,0.35)", boxShadow: on ? `0 0 34px -4px ${beat!.color}` : "none" }}
                >
                  {p.icon}
                </span>
                <span className="whitespace-nowrap text-[13px] text-[#D7E5FF]">{p.label}</span>
              </div>
            </div>
          );
        })}
      </div>
      <p className="m-0 min-h-[26px] text-center text-[16px] font-medium transition-colors" style={{ color: !beat || beat.color === BLUE ? "#D7E5FF" : beat.color }}>
        {beat?.text ?? "It asks, your vault decides, the seller gets paid"}
      </p>
    </div>
  );
}
