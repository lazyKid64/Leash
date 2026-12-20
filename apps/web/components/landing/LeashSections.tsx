"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  Bot,
  Boxes,
  Check,
  ChevronDown,
  Copy,
  Cpu,
  Database,
  Download,
  FileCode2,
  GitBranch,
  Globe,
  HelpCircle,
  KeyRound,
  Layers,
  Lock,
  Menu,
  Plus,
  Radar,
  Search,
  Send,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Terminal,
  Wallet,
  Wrench,
  X,
  Zap,
} from "lucide-react";
import { Logo } from "@/components/Logo";
import { deployments } from "shared";
import { LeashButton } from "./LeashCanvas";

const NAV_LINKS = [
  { label: "About", href: "#about" },
  { label: "Platform", href: "#platform" },
  { label: "Attack surface", href: "#attack-surface" },
  { label: "Integrations", href: "#integrations" },
  { label: "Guardrails", href: "#guardrails" },
  { label: "Proof", href: "#proof" },
  { label: "Deploy", href: "#deploy" },
  { label: "FAQ", href: "#faq" },
];

export function LeashNav() {
  const [compact, setCompact] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setCompact(window.scrollY > 36);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 border-b border-white/10 transition-all duration-200 ${
        compact ? "h-12 bg-[#010101]/78 backdrop-blur-md" : "h-[60px] bg-[#010101]/92"
      }`}
    >
      <div className="mx-auto grid h-full max-w-[1710px] grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center px-4 lg:px-12">
        <Link href="/" className="flex items-center gap-2.5 justify-self-start text-white hover:text-white">
          <Logo light size={compact ? 22 : 26} />
          <span
            className={`font-medium tracking-[-0.03em] transition-all duration-200 ${
              compact ? "text-[20px]" : "text-[24px]"
            }`}
          >
            leash
          </span>
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-4 lg:flex xl:gap-5">
          {NAV_LINKS.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="whitespace-nowrap text-[13px] tracking-[-0.015em] !text-white/75 transition-colors hover:!text-white"
            >
              {l.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center justify-self-end gap-2">
          <div className="hidden items-center gap-2 sm:flex">
            <LeashButton
              href="/app/playground"
              variant="secondary"
              className={compact ? "!px-3 !py-1 !text-[11px]" : "!px-3.5 !py-1.5 !text-[12px]"}
            >
              Playground
            </LeashButton>
            <LeashButton
              href="/app"
              variant="primary"
              className={compact ? "!px-3 !py-1 !text-[11px]" : "!px-3.5 !py-1.5 !text-[12px]"}
            >
              Launch app
            </LeashButton>
          </div>
          <button
            type="button"
            aria-label="Toggle menu"
            onClick={() => setOpen((v) => !v)}
            className="flex size-9 items-center justify-center rounded-md border border-white/15 bg-white/5 text-white lg:hidden"
          >
            {open ? <X className="size-4" /> : <Menu className="size-4" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-b border-white/10 bg-[#050608]/95 px-6 py-4 backdrop-blur-md lg:hidden">
          <div className="flex flex-col gap-3">
            {NAV_LINKS.map((l) => (
              <a
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className="text-sm text-white/80 hover:text-white"
              >
                {l.label}
              </a>
            ))}
            <div className="mt-2 flex flex-wrap gap-2.5">
              <LeashButton href="/app/playground" variant="secondary">Playground</LeashButton>
              <LeashButton href="/app" variant="primary">Launch app</LeashButton>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

function AnimatedNumber({ value, duration = 1100 }: { value: number; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const currentRef = useRef(0);
  const [seen, setSeen] = useState(false);
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setSeen(true);
          observer.disconnect();
        }
      },
      { threshold: 0.2 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!seen) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      currentRef.current = value;
      setDisplay(value);
      return;
    }
    const from = currentRef.current;
    if (from === value) return;
    const start = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 4);
      const next = t >= 1 ? value : Math.round(from + (value - from) * eased);
      currentRef.current = next;
      setDisplay(next);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [seen, value, duration]);

  return (
    <span ref={ref} className="tabular-nums">
      {display.toLocaleString("en-US")}
    </span>
  );
}

/** Platform Section: 2-column split + 4 numbered features. */
export function PlatformSection() {
  const [waffleRange, setWaffleRange] = useState<"Week" | "Month" | "Year">("Month");
  const [showBlocked, setShowBlocked] = useState(true);
  const [showCleared, setShowCleared] = useState(true);
  const [hoveredCol, setHoveredCol] = useState<number>(21);
  const [barRange, setBarRange] = useState<"Week" | "Month" | "Year">("Week");

  const cols = 26;
  const rows = 14;

  // Deterministic waffle telemetry per range (26 columns)
  const waffleCols = useMemo(() => {
    const scale = waffleRange === "Week" ? 0.72 : waffleRange === "Month" ? 1 : 1.15;
    const baseBlocked = [
      3, 4, 7, 5, 5, 7, 4, 6, 8, 6, 4, 6, 7, 7, 6, 6, 4, 5, 6, 5, 6, 10, 6, 7, 5, 6,
    ];
    const baseCleared = [
      1, 2, 1, 1, 2, 1, 2, 1, 2, 1, 1, 2, 1, 1, 2, 1, 1, 2, 1, 2, 1, 1, 2, 1, 2, 1,
    ];
    const dates = [
      "Nov 8", "Nov 9", "Nov 10", "Nov 11", "Nov 12", "Nov 13", "Nov 14", "Nov 15",
      "Nov 16", "Nov 17", "Nov 18", "Nov 19", "Nov 20", "Nov 21", "Nov 22", "Nov 23",
      "Nov 24", "Nov 25", "Nov 26", "Nov 27", "Nov 28", "Dec 7", "Dec 8", "Dec 9", "Dec 10", "Dec 11",
    ];
    return baseBlocked.map((b, i) => ({
      date: dates[i] ?? `Day ${i + 1}`,
      blocked: Math.min(rows - 2, Math.max(1, Math.round(b * scale))),
      cleared: Math.min(3, Math.max(0, Math.round(baseCleared[i] * scale))),
      blockedVal: Math.round((b * 251 + (i % 5) * 19) * scale),
      clearedVal: Math.round((baseCleared[i] * 215 + (i % 4) * 33) * scale),
    }));
  }, [waffleRange]);

  const waffleTarget = useMemo(() => {
    return waffleRange === "Week" ? 16_420 : waffleRange === "Month" ? 63_872 : 128_000;
  }, [waffleRange]);

  const activeDatum = waffleCols[hoveredCol] ?? waffleCols[21];

  // 28 skinny stacked bars (4 per day, Mon-Sun)
  const stackedBars = useMemo(() => {
    const mult = barRange === "Week" ? 1 : barRange === "Month" ? 1.12 : 1.24;
    const baseBlue = [
      24, 30, 44, 22, 52, 38, 48, 30, 58, 66, 56, 26, 44, 62,
      20, 40, 62, 22, 38, 48, 22, 46, 36, 42, 30, 52, 36, 30,
    ];
    const baseRust = [
      18, 20, 24, 14, 24, 22, 20, 14, 26, 28, 20, 12, 22, 28,
      14, 20, 26, 12, 18, 22, 10, 24, 18, 20, 14, 24, 18, 16,
    ];
    return baseBlue.map((b, i) => ({
      blue: Math.min(68, Math.round(b * mult * 0.85)),
      rust: Math.min(30, Math.round(baseRust[i] * mult * 0.82)),
    }));
  }, [barRange]);

  const barTotals =
    barRange === "Week"
      ? { blocked: 244, hitl: 147, insight: "Mid-week spike in prompt-injected overquotes, contained automatically by Price Guard." }
      : barRange === "Month"
        ? { blocked: 1_082, hitl: 518, insight: "Hourly smurfing cap caught 19 split-payment bursts before exceeding daily limits." }
        : { blocked: 12_840, hitl: 4_920, insight: "Zero funds drained across 128,000 fuzzed calls; 12/12 invariants holding continuously." };

  const features = [
    { num: "01", title: "Zero-ETH *BySig", desc: "Agents sign EIP-712 Authorize & FlagDispute offchain while the keeper relays them—zero ETH needed on agent keys." },
    { num: "02", title: "LeashSession vouchers", desc: "Open a capped sub-vault clone once and sign sub-second offchain ERC-1271 micro-vouchers; unused USDC sweeps back on close." },
    { num: "03", title: "AP2 intent binding", desc: "Bind every payment to an explicit intentHash onchain and tag human-readable agent labels across the ledger." },
    { num: "04", title: "Cross-Vault KYT", desc: "Global seller risk scoring aggregates confirmed disputes and auto-blocks across vaults before USDC moves." },
  ];

  return (
    <section id="platform" className="border-t border-white/10">
      {/* Intro band */}
      <div className="border-b border-white/10 px-5 py-16 text-center lg:px-12">
        <span className="inline-block rounded bg-[#0b43a2] px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.14em] text-white">
          Platform
        </span>
        <h2
          className="mx-auto mt-4 max-w-3xl text-4xl font-normal tracking-[-0.025em] text-white sm:text-5xl xl:text-6xl"
          style={{ lineHeight: 1.06 }}
        >
          Every payment checked before a cent moves.
        </h2>
        <p className="mx-auto mt-4 max-w-[54ch] text-[15px] leading-relaxed text-[#9fc7ff]">
          Six deterministic checks execute inside LeashVault onchain—never inside the agent&apos;s prompt.
        </p>
      </div>

      {/* Exact 2-column Enforce / Contain architectural chart split */}
      <div className="grid gap-px bg-white/10 lg:grid-cols-2">
        {/* LEFT: Enforce / Vault activity waffle chart */}
        <div className="flex flex-col items-center bg-[#010101] px-5 pb-12 pt-8 lg:px-10">
          {/* Pill badge + stem + dot */}
          <div className="flex flex-col items-center">
            <span className="rounded-full border border-[#2c4cfd]/45 bg-[#08122f] px-4 py-1 text-[13px] font-medium text-[#7fa4ff] shadow-[0_0_24px_rgba(44,76,253,0.28)]">
              Enforce
            </span>
            <span className="size-1.5 -mt-0.5 rounded-full bg-[#4e6eff]" />
            <span className="h-6 w-px bg-white/15" />
          </div>

          {/* Chart Card */}
          <div className="w-full max-w-[600px] rounded-xl border border-white/10 bg-[#0b0c10] p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-[19px] font-medium tracking-[-0.015em] text-white">Vault activity</h3>
                  <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-wider text-white/55">
                    Preview telemetry
                  </span>
                </div>
                <div className="mt-3 text-[12px] text-white/50">Checks &amp; blocks</div>
                <div className="mt-0.5 text-[34px] font-medium leading-none tracking-[-0.03em] text-white tabular-nums">
                  <AnimatedNumber value={waffleTarget} duration={1200} />
                </div>
              </div>
              <div className="flex rounded-lg border border-white/10 bg-[#050608] p-0.5 text-[12px]">
                {(["Week", "Month", "Year"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setWaffleRange(r)}
                    className={`cursor-pointer rounded-md px-3 py-1 transition-colors ${
                      waffleRange === r ? "bg-[#1a1c24] text-white" : "text-white/50 hover:text-white"
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            {/* Legend toggles */}
            <div className="mt-4 flex items-center gap-4 text-[12px]">
              <button
                type="button"
                onClick={() => setShowCleared((v) => !v)}
                className={`flex cursor-pointer items-center gap-1.5 ${showCleared ? "text-white/75" : "text-white/30"}`}
              >
                <span className="size-2.5 rounded-[2px] border border-white/45 bg-[#2d3039]" />
                Paid
              </button>
              <button
                type="button"
                onClick={() => setShowBlocked((v) => !v)}
                className={`flex cursor-pointer items-center gap-1.5 ${showBlocked ? "text-white/75" : "text-white/30"}`}
              >
                <span className="size-2.5 rounded-[2px] bg-[#2c4cfd]" />
                Blocked
              </button>
            </div>

            {/* 26 x 14 Waffle grid with Y/X axes & dark floating tooltip */}
            <div className="relative mt-4 flex gap-3">
              <div className="flex flex-col justify-between pb-5 text-right font-mono text-[10px] text-white/40">
                <span>5K</span>
                <span>4K</span>
                <span>3K</span>
                <span>2K</span>
                <span>1K</span>
                <span>0</span>
              </div>

              <div className="relative min-w-0 flex-1">
                <div className="grid grid-cols-[repeat(26,minmax(0,1fr))] gap-[3px]">
                  {waffleCols.map((col, ci) => {
                    const isHover = ci === hoveredCol;
                    return (
                      <div
                        key={ci}
                        onMouseEnter={() => setHoveredCol(ci)}
                        className="relative flex flex-col-reverse gap-[3px] cursor-pointer"
                      >
                        {isHover && (
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-y-0 left-1/2 -z-0 w-px -translate-x-1/2 border-l border-dashed border-white/35"
                          />
                        )}
                        {Array.from({ length: rows }).map((_, ri) => {
                          const isBlk = showBlocked && ri < col.blocked;
                          const isClr = showCleared && !isBlk && ri < col.blocked + col.cleared;
                          return (
                            <div
                              key={ri}
                              className={`relative z-10 aspect-square rounded-[2px] transition-colors ${
                                isBlk
                                  ? isHover
                                    ? "bg-[#5070ff]"
                                    : "bg-[#2c4cfd]"
                                  : isClr
                                    ? "bg-[#3d414e]"
                                    : "bg-[#15171e]"
                              }`}
                            />
                          );
                        })}
                      </div>
                    );
                  })}
                </div>

                {/* Floating tooltip anchored near hovered column */}
                <div
                  className="pointer-events-none absolute z-20 w-[164px] rounded-lg border border-white/15 bg-[#12141b]/95 p-2.5 text-[11px] shadow-2xl backdrop-blur-md transition-all duration-150"
                  style={{
                    bottom: "44%",
                    left: hoveredCol > 16 ? "auto" : `calc(${(hoveredCol / cols) * 100}% + 10px)`,
                    right: hoveredCol > 16 ? `calc(${((cols - 1 - hoveredCol) / cols) * 100}% + 10px)` : "auto",
                  }}
                >
                  <div className="mb-1.5 border-b border-white/10 pb-1 text-white/75">
                    {activeDatum.date}, 2026
                  </div>
                  <div className="flex items-center justify-between py-0.5 text-white/65">
                    <span className="flex items-center gap-1.5">
                      <span className="size-2 rounded-[2px] border border-white/40 bg-[#2d3039]" /> Paid
                    </span>
                    <span className="font-mono text-white tabular-nums">
                      <AnimatedNumber value={activeDatum.clearedVal} duration={320} />
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-0.5 text-white/65">
                    <span className="flex items-center gap-1.5">
                      <span className="size-2 rounded-[2px] bg-[#2c4cfd]" /> Blocked
                    </span>
                    <span className="font-mono text-white tabular-nums">
                      <AnimatedNumber value={activeDatum.blockedVal} duration={320} />
                    </span>
                  </div>
                </div>

                <div className="mt-2.5 flex justify-between font-mono text-[10px] text-white/40">
                  <span>Nov 8</span>
                  <span>Nov 13</span>
                  <span>Nov 18</span>
                  <span>Nov 23</span>
                  <span>Nov 28</span>
                  <span>Dec 3</span>
                </div>
              </div>
            </div>
          </div>

          <p className="mt-5 max-w-[38ch] text-center text-[13px] leading-relaxed text-white/50">
            Each square is an equal share of events: blocked attempts in blue, cleared payments in grey.
          </p>
        </div>

        {/* RIGHT: Contain / Incidents stacked bar chart */}
        <div className="flex flex-col items-center bg-[#010101] px-5 pb-12 pt-8 lg:px-10">
          {/* Pill badge + stem + dot */}
          <div className="flex flex-col items-center">
            <span className="rounded-full border border-[#2c4cfd]/45 bg-[#08122f] px-4 py-1 text-[13px] font-medium text-[#7fa4ff] shadow-[0_0_24px_rgba(44,76,253,0.28)]">
              Contain
            </span>
            <span className="size-1.5 -mt-0.5 rounded-full bg-[#4e6eff]" />
            <span className="h-6 w-px bg-white/15" />
          </div>

          {/* Chart Card */}
          <div className="w-full max-w-[600px] rounded-xl border border-white/10 bg-[#0b0c10] p-6">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-[19px] font-medium tracking-[-0.015em] text-white">Incidents</h3>
              <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-wider text-white/55">
                Preview telemetry
              </span>
            </div>

            {/* Full-width segmented switcher */}
            <div className="mt-3 grid grid-cols-3 rounded-lg border border-white/10 bg-[#050608] p-0.5 text-[12px]">
              {(["Week", "Month", "Year"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setBarRange(r)}
                  className={`cursor-pointer rounded-md py-1.5 transition-colors ${
                    barRange === r ? "bg-[#1a1c24] text-white" : "text-white/50 hover:text-white"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>

            {/* Dual KPI counters */}
            <div className="mt-5 grid grid-cols-2 gap-4">
              <div>
                <div className="flex items-center gap-1.5 text-[12px] text-white/60">
                  <span className="h-1 w-2.5 rounded-full bg-[#2c4cfd]" /> Onchain blocked
                </div>
                <div className="mt-1 text-[28px] font-medium leading-none tracking-[-0.02em] text-white tabular-nums">
                  <AnimatedNumber value={barTotals.blocked} duration={1100} />
                </div>
              </div>
              <div>
                <div className="flex items-center gap-1.5 text-[12px] text-white/60">
                  <span className="h-1 w-2.5 rounded-full bg-[#c95b38]" /> Escalated HITL
                </div>
                <div className="mt-1 text-[28px] font-medium leading-none tracking-[-0.02em] text-white tabular-nums">
                  <AnimatedNumber value={barTotals.hitl} duration={1100} />
                </div>
              </div>
            </div>

            {/* 28 skinny stacked vertical gradient bars */}
            <div className="mt-5 flex h-[132px] items-end gap-[5px]">
              {stackedBars.map((b, i) => (
                <div key={i} className="flex h-full flex-1 flex-col justify-end gap-[2px]">
                  <div
                    className="w-full rounded-t-[2px] bg-[linear-gradient(180deg,rgba(196,90,54,0.28)_0%,#9c4124_100%)] transition-all duration-300"
                    style={{ height: `${b.rust}%` }}
                  />
                  <div
                    className="w-full rounded-t-[2px] bg-[linear-gradient(180deg,#1b2449_0%,#2c4cfd_100%)] transition-all duration-300"
                    style={{ height: `${b.blue}%` }}
                  />
                </div>
              ))}
            </div>
            <div className="mt-2.5 grid grid-cols-7 text-center font-mono text-[10px] text-white/40">
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
                <span key={d}>{d}</span>
              ))}
            </div>

            {/* Insight callout */}
            <div className="mt-5 rounded-lg border border-[#2c4cfd]/45 bg-[#090d1b] px-4 py-3 text-[12px]">
              <div className="flex items-center gap-1.5 font-medium text-white">
                <Sparkles className="size-3.5 text-[#6f8bff]" /> Insight:
              </div>
              <p className="mt-1 text-white/65">{barTotals.insight}</p>
            </div>
          </div>

          <p className="mt-5 max-w-[38ch] text-center text-[13px] leading-relaxed text-white/50">
            Incidents contained automatically, onchain blocks stacked under passkey escalations.
          </p>
        </div>
      </div>

      {/* Bottom 4 numbered feature strip */}
      <div className="grid gap-px border-t border-white/10 bg-white/10 sm:grid-cols-2 xl:grid-cols-4">
        {features.map((f) => (
          <div key={f.num} className="flex flex-col gap-3 bg-[#010101] p-8">
            <span className="font-mono text-xs text-[#6f8bff]">{f.num}</span>
            <h3 className="text-[22px] font-normal tracking-[-0.015em] text-white">{f.title}</h3>
            <p className="text-[13.5px] leading-relaxed text-white/60">{f.desc}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

/** Attack Surface Section: Embedded dark Command Centre preview. */
export function AttackSurfaceSection() {
  return (
    <section id="attack-surface" className="border-t border-white/10 px-5 py-20 lg:px-12">
      <div className="mx-auto max-w-3xl text-center">
        <span className="inline-block rounded bg-[#0b43a2] px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.14em] text-white">
          Attack Surface
        </span>
        <h2 className="mt-4 text-4xl font-normal tracking-[-0.025em] text-white sm:text-5xl">
          Map every agent exploit path before it settles.
        </h2>
        <p className="mx-auto mt-4 max-w-[54ch] text-[15px] leading-relaxed text-[#9fc7ff]">
          Simulate prompt injections, smurfing bursts, and price inflation against your live vault rules in Attack vs Defend.
        </p>
      </div>

      {/* Embedded Dark Command Centre */}
      <div className="mt-12 overflow-hidden rounded-xl border border-white/15 bg-[#090a0e] shadow-[0_30px_100px_rgba(11,67,162,0.22)]">
        <div className="grid lg:grid-cols-[235px_1fr]">
          {/* LEFT SIDEBAR */}
          <aside className="hidden flex-col justify-between border-r border-white/10 bg-[#0b0c11] p-3.5 lg:flex">
            <div>
              <a
                href={`https://sepolia.basescan.org/address/${deployments.baseSepolia.implementation}`}
                target="_blank"
                rel="noreferrer"
                className="mb-3 flex items-center gap-2 px-2 py-1 text-sm font-medium text-white transition-colors hover:text-[#9fc7ff]"
              >
                <Logo light size={18} />
                <span>
                  Vault {deployments.baseSepolia.implementation.slice(0, 6)}…{deployments.baseSepolia.implementation.slice(-4)} ↗
                </span>
              </a>

              <div className="flex flex-col gap-0.5 text-[12.5px]">
                <div className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-white/55">
                  <Radar className="size-3.5" /> Simulator
                </div>
                <div className="flex items-center justify-between rounded-md px-2.5 py-2 text-white/55">
                  <span className="flex items-center gap-2.5"><Zap className="size-3.5" /> Incidents</span>
                  <span className="rounded bg-[#c95b38]/25 px-1.5 py-0.5 font-mono text-[10px] text-[#ff8a65]">3</span>
                </div>
                <div className="flex items-center justify-between rounded-md bg-[linear-gradient(90deg,#2c4cfd_0%,#1d39d1_100%)] px-2.5 py-2 text-white shadow-[0_0_18px_rgba(44,76,253,0.45)]">
                  <span className="flex items-center gap-2.5"><ShieldAlert className="size-3.5" /> Attack surface</span>
                  <ChevronDown className="size-3.5 opacity-80" />
                </div>
                <div className="flex items-center justify-between rounded-md px-2.5 py-2 text-white/55">
                  <span className="flex items-center gap-2.5"><Wrench className="size-3.5" /> Approvals</span>
                  <span className="rounded bg-[#c95b38]/25 px-1.5 py-0.5 font-mono text-[10px] text-[#ff8a65]">7</span>
                </div>
                <div className="flex items-center justify-between rounded-md px-2.5 py-2 text-white/55">
                  <span className="flex items-center gap-2.5"><Globe className="size-3.5" /> Tasks</span>
                  <ChevronDown className="size-3.5 opacity-50" />
                </div>
                <div className="flex items-center justify-between rounded-md px-2.5 py-2 text-white/55">
                  <span className="flex items-center gap-2.5"><GitBranch className="size-3.5" /> Attack paths</span>
                  <span className="rounded bg-[#c95b38]/25 px-1.5 py-0.5 font-mono text-[10px] text-[#ff8a65]">5</span>
                </div>
                <div className="my-2 border-t border-white/10" />
                <div className="flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-white/50">
                  <Settings className="size-3.5" /> Settings
                </div>
                <div className="flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-white/50">
                  <HelpCircle className="size-3.5" /> Docs
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-3">
              {/* Agents · 3 live panel */}
              <div className="rounded-lg border border-white/10 bg-[#101219] p-3 text-[11px]">
                <div className="mb-2 flex items-center justify-between text-white/75">
                  <span className="font-medium">Agents</span>
                  <span className="font-mono text-[10px] text-white/45">3 live</span>
                </div>
                <div className="flex flex-col gap-1.5 font-mono text-[10.5px]">
                  <div className="flex justify-between">
                    <span className="flex items-center gap-1.5 text-white/60"><span className="size-1.5 rounded-full bg-[#00d294]" /> Policy</span>
                    <span className="text-white/90">Ready</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="flex items-center gap-1.5 text-white/60"><span className="size-1.5 rounded-full bg-[#3b6bff]" /> KYT</span>
                    <span className="text-[#6f8bff]">Scanning</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="flex items-center gap-1.5 text-white/60"><span className="size-1.5 rounded-full bg-[#f59e0b]" /> Passkey</span>
                    <span className="text-[#fbbf24]">Approval</span>
                  </div>
                </div>
              </div>

              {/* Weekly audit report PDF card */}
              <div className="rounded-lg border border-white/10 bg-[#101219] p-3 text-[11px]">
                <div className="flex items-center gap-2">
                  <span className="flex size-6 items-center justify-center rounded bg-[#2c4cfd] text-white">
                    <Shield className="size-3.5" />
                  </span>
                  <span className="font-medium text-white">Weekly audit report</span>
                </div>
                <p className="mt-2 text-[10.5px] leading-relaxed text-white/45">
                  Your Base Sepolia vault proof report is ready to share.
                </p>
                <div className="mt-2.5 flex items-center justify-center gap-1.5 rounded-md border border-white/15 bg-white/5 py-1.5 text-[11px] font-medium text-white/85">
                  <Download className="size-3" /> Download PDF
                </div>
              </div>
            </div>
          </aside>

          {/* MAIN DASHBOARD AREA */}
          <div className="flex flex-col gap-4 p-5">
            {/* Top 3 KPI cards */}
            <div className="grid gap-3.5 sm:grid-cols-3">
              {[
                { label: "Automated tests", val: "200", sub: "190 Foundry + 10 MCP", pct: "100%", bars: [4, 7, 5, 8, 6] },
                { label: "Fuzzed calls", val: "128,000", sub: "12/12 invariants", pct: "100%", bars: [6, 8, 7, 9, 9] },
                { label: "Exploits blocked", val: "16 / 16", sub: "Attack test suite", pct: "0 lost", bars: [5, 6, 8, 7, 8] },
              ].map((kpi) => (
                <div key={kpi.label} className="rounded-lg border border-white/10 bg-[#0e1017] p-4">
                  <div className="text-[11px] text-white/50">{kpi.label}</div>
                  <div className="mt-2 text-[28px] font-medium leading-none tracking-[-0.02em] text-white tabular-nums">
                    {kpi.val}
                  </div>
                  <div className="mt-3 flex items-center justify-between text-[11px] text-white/45">
                    <span>{kpi.sub}</span>
                    <span className="font-mono text-white/75">{kpi.pct}</span>
                  </div>
                  <div className="mt-2 flex items-end gap-1">
                    {kpi.bars.map((h, i) => (
                      <span
                        key={i}
                        className="w-1 rounded-[1px] bg-white/15"
                        style={{ height: `${h * 2}px` }}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Coverage Panel */}
            <div className="rounded-lg border border-white/10 bg-[#0e1017] p-4">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[13px] font-medium text-white">Coverage</span>
                <div className="flex items-center gap-4 font-mono text-[11px]">
                  <a
                    href={`https://sepolia.basescan.org/address/${deployments.baseSepolia.factory}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#6f8bff] hover:text-white"
                  >
                    Verified Base Sepolia ↗
                  </a>
                  <Link href="/app/connect" className="text-white/55 hover:text-white">
                    Set up connectors ↗
                  </Link>
                </div>
              </div>

              <div className="grid gap-4 xl:grid-cols-[260px_1fr]">
                {/* Recommended connectors + semi-circle gauge */}
                <div className="rounded-lg border border-white/10 bg-[#090a0f] p-4">
                  <div className="text-[12px] font-medium text-white">Recommended connectors</div>
                  <div className="mt-2 flex items-center gap-3 font-mono text-[10px] text-white/50">
                    <span className="flex items-center gap-1"><span className="size-1.5 rounded-full bg-[#2c4cfd]" /> Connected</span>
                    <span className="flex items-center gap-1"><span className="size-1.5 rounded-full bg-white/25" /> To set up</span>
                  </div>

                  {/* Semi-circular gauge SVG */}
                  <div className="relative mx-auto mt-3 flex w-[170px] flex-col items-center">
                    <svg viewBox="0 0 180 100" className="w-full">
                      <path
                        d="M16 90 A 74 74 0 0 1 164 90"
                        fill="none"
                        stroke="#232630"
                        strokeWidth="12"
                        strokeLinecap="round"
                      />
                      <path
                        d="M16 90 A 74 74 0 0 1 122 24"
                        fill="none"
                        stroke="#2c4cfd"
                        strokeWidth="12"
                        strokeLinecap="round"
                      />
                    </svg>
                    <div className="-mt-9 text-[28px] font-medium tracking-[-0.02em] text-white tabular-nums">3/5</div>
                  </div>

                  <div className="mt-5 flex flex-col gap-2.5 text-[11px]">
                    {[
                      { name: "Leash MCP", sub: "Synced 2m ago", on: true },
                      { name: "@leash/sdk", sub: "Synced 6m ago", on: true },
                      { name: "Base Account", sub: "Synced 14m ago", on: true },
                      { name: "Keeper Relayer", sub: "Gasless *BySig ready", on: false },
                      { name: "KYT Indexer", sub: "Cross-vault feed", on: false },
                    ].map((c) => (
                      <div key={c.name} className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate font-medium text-white/85">{c.name}</div>
                          <div className="truncate font-mono text-[9.5px] text-white/40">{c.sub}</div>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[9.5px] ${
                            c.on
                              ? "border border-[#2c4cfd]/40 bg-[#2c4cfd]/20 text-[#9fc7ff]"
                              : "border border-white/15 bg-white/5 text-white/60"
                          }`}
                        >
                          {c.on ? "• Connected" : "Set up"}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Interactive Attack Graph SVG */}
                <div className="flex flex-col justify-between rounded-lg border border-white/10 bg-[#090a0f] p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[12px] font-medium text-white">Attack graph</span>
                    <div className="flex items-center gap-3 font-mono text-[10px] text-white/55">
                      <span className="flex items-center gap-1"><span className="size-2 rounded-[2px] bg-[#ef4444]" /> Critical</span>
                      <span className="flex items-center gap-1"><span className="size-2 rounded-[2px] bg-[#f59e0b]" /> High</span>
                      <span className="flex items-center gap-1"><span className="size-2 rounded-[2px] bg-white/30" /> Other</span>
                    </div>
                  </div>

                  <svg viewBox="0 0 680 250" className="w-full" role="img" aria-label="4-column Attack graph blocked by LeashVault">
                    {/* Column headings */}
                    <text x="80" y="20" textAnchor="middle" fill="#ffffff55" fontSize="9.5" fontFamily="monospace">ENTRY</text>
                    <text x="250" y="20" textAnchor="middle" fill="#ffffff55" fontSize="9.5" fontFamily="monospace">FOOTHOLD</text>
                    <text x="420" y="20" textAnchor="middle" fill="#ffffff55" fontSize="9.5" fontFamily="monospace">PIVOT</text>
                    <text x="595" y="20" textAnchor="middle" fill="#ffffff55" fontSize="9.5" fontFamily="monospace">DATA</text>

                    {/* Edges */}
                    <path d="M140 60 L190 60" stroke="#475569" strokeWidth="1.5" fill="none" />
                    <path d="M310 60 L360 60" stroke="#475569" strokeWidth="1.5" fill="none" />
                    <path d="M480 60 C515 60, 505 125, 535 125" stroke="#475569" strokeWidth="1.5" fill="none" />

                    <path d="M140 125 L190 125" stroke="#ef4444" strokeWidth="2" fill="none" />
                    <path d="M310 125 L360 125" stroke="#ef4444" strokeWidth="2" fill="none" />
                    <path d="M480 125 C510 125, 510 125, 535 125" stroke="#ef4444" strokeWidth="2.2" fill="none" />
                    <path d="M480 125 C515 125, 510 190, 535 190" stroke="#f59e0b" strokeWidth="1.6" fill="none" />

                    <path d="M140 190 L190 190" stroke="#f59e0b" strokeWidth="1.8" fill="none" />
                    <path d="M310 190 L360 190" stroke="#f59e0b" strokeWidth="1.8" fill="none" />
                    <path d="M480 190 C510 190, 510 190, 535 190" stroke="#f59e0b" strokeWidth="1.8" fill="none" />

                    {/* AP-07 badge */}
                    <rect x="556" y="81" width="78" height="18" rx="4" fill="#181a24" stroke="#ffffff22" />
                    <text x="595" y="93" textAnchor="middle" fill="#cbd5e1" fontSize="8.5" fontFamily="monospace">AP-07 · risk 94</text>

                    {/* Row 1 nodes */}
                    {[
                      { x: 20, y: 42, w: 120, label: "evil-seller.api", stroke: "#ffffff22", b: "1", bc: "#2c4cfd" },
                      { x: 190, y: 42, w: 120, label: "overquote +40%", stroke: "#ffffff22", b: "2", bc: "#c95b38" },
                      { x: 360, y: 42, w: 120, label: "Price Guard", stroke: "#2c4cfd", b: "1", bc: "#2c4cfd" },
                    ].map((n) => (
                      <g key={n.label}>
                        <rect x={n.x} y={n.y} width={n.w} height="36" rx="7" fill="#12141c" stroke={n.stroke} />
                        <text x={n.x + n.w / 2} y={n.y + 22} textAnchor="middle" fill="#e2e8f0" fontSize="10.5" fontFamily="monospace">{n.label}</text>
                        <circle cx={n.x + n.w - 2} cy={n.y + 2} r="7" fill={n.bc} />
                        <text x={n.x + n.w - 2} y={n.y + 5.5} textAnchor="middle" fill="#fff" fontSize="8" fontFamily="monospace">{n.b}</text>
                      </g>
                    ))}

                    {/* Row 2 nodes (critical red path) */}
                    {[
                      { x: 20, y: 107, w: 120, label: "Prompt inject", stroke: "#ef444466", b: "2", bc: "#ef4444" },
                      { x: 190, y: 107, w: 120, label: "Smurfing burst", stroke: "#ef444466", b: "3", bc: "#ef4444" },
                      { x: 360, y: 107, w: 120, label: "authorizeBySig", stroke: "#ef444488", b: "2", bc: "#ef4444" },
                      { x: 535, y: 107, w: 120, label: "Vault USDC", stroke: "#ef4444aa", b: "0", bc: "#00d294" },
                    ].map((n) => (
                      <g key={n.label}>
                        <rect x={n.x} y={n.y} width={n.w} height="36" rx="7" fill="#161116" stroke={n.stroke} />
                        <text x={n.x + n.w / 2} y={n.y + 22} textAnchor="middle" fill="#f8fafc" fontSize="10.5" fontFamily="monospace">{n.label}</text>
                        <circle cx={n.x + n.w - 2} cy={n.y + 2} r="7" fill={n.bc} />
                        <text x={n.x + n.w - 2} y={n.y + 5.5} textAnchor="middle" fill="#fff" fontSize="8" fontFamily="monospace">{n.b}</text>
                      </g>
                    ))}

                    {/* Row 3 nodes (high orange path) */}
                    {[
                      { x: 20, y: 172, w: 120, label: "Leaked key", stroke: "#f59e0b66", b: "1", bc: "#f59e0b" },
                      { x: 190, y: 172, w: 120, label: "Session cap", stroke: "#f59e0b66", b: "2", bc: "#f59e0b" },
                      { x: 360, y: 172, w: 120, label: "Passkey I-HITL", stroke: "#f59e0b66", b: "2", bc: "#f59e0b" },
                      { x: 535, y: 172, w: 120, label: "Payments ledger", stroke: "#f59e0b88", b: "✓", bc: "#00d294" },
                    ].map((n) => (
                      <g key={n.label}>
                        <rect x={n.x} y={n.y} width={n.w} height="36" rx="7" fill="#16130f" stroke={n.stroke} />
                        <text x={n.x + n.w / 2} y={n.y + 22} textAnchor="middle" fill="#f8fafc" fontSize="10.5" fontFamily="monospace">{n.label}</text>
                        <circle cx={n.x + n.w - 2} cy={n.y + 2} r="7" fill={n.bc} />
                        <text x={n.x + n.w - 2} y={n.y + 5.5} textAnchor="middle" fill="#fff" fontSize="8" fontFamily="monospace">{n.b}</text>
                      </g>
                    ))}
                  </svg>

                  <div className="mt-2 flex items-center justify-between border-t border-white/10 pt-2.5 font-mono text-[10.5px]">
                    <span className="flex items-center gap-1.5 text-[#00d294]">
                      <span className="size-1.5 rounded-full bg-[#00d294]" />
                      0 of 16 attack paths reach vault USDC
                    </span>
                    <span className="text-white/40">Blocked onchain</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom CTA strip */}
      <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6">
        <span className="text-[16px] text-[#9fc7ff]">
          See your own agent attack surface, tested live on Base Sepolia.
        </span>
        <LeashButton href="/app/playground" variant="primary">
          Map your attack surface
        </LeashButton>
      </div>
    </section>
  );
}

/** Integrations Section: 3-row 12-tile dark icon grid + centered frosted modal + CTA. */
export function IntegrationsSection() {
  const tiles = [
    { name: "Vercel AI", icon: Cpu },
    { name: "OpenAI", icon: Bot },
    { name: "Claude MCP", icon: Terminal },
    { name: "Cursor", icon: FileCode2 },
    { name: "Base Account", icon: KeyRound },
    { name: "x402 v2", icon: Zap },
    { name: "Circle USDC", icon: Wallet },
    { name: "Foundry", icon: Layers },
    { name: "Ponder", icon: Database },
    { name: "Telegram", icon: Send },
    { name: "Slither", icon: ShieldCheck },
    { name: "Base Sepolia", icon: Boxes },
  ];

  return (
    <section id="integrations" className="border-t border-white/10 px-5 py-20 lg:px-12">
      <div className="mx-auto max-w-3xl text-center">
        <span className="inline-block rounded bg-[#0b43a2] px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.14em] text-white">
          Integrations
        </span>
        <h2 className="mt-4 text-4xl font-normal tracking-[-0.025em] text-white sm:text-5xl">
          Plugs into every agent stack.
        </h2>
        <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#0b0c10] px-3 py-1 font-mono text-xs text-white/80">
          <span className="size-2 rounded-full bg-[#00d294]" />
          6 of 12 connected
        </div>
      </div>

      <div className="relative mx-auto mt-12 max-w-5xl">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {tiles.map((t) => {
            const Icon = t.icon;
            return (
              <div
                key={t.name}
                className="flex h-28 flex-col items-center justify-center gap-2.5 rounded-xl border border-white/10 bg-[#090a0f] text-white/60 transition-colors hover:border-white/25 hover:text-white"
              >
                <Icon className="size-5 text-white/50" strokeWidth={1.6} />
                <span className="font-mono text-xs">{t.name}</span>
              </div>
            );
          })}
        </div>

        {/* Centered Frosted Glass Lens Modal */}
        <div className="mt-6 rounded-xl border border-white/20 bg-[#0c0e16]/90 p-6 shadow-[0_24px_80px_rgba(11,67,162,0.45)] backdrop-blur-xl md:absolute md:left-1/2 md:top-1/2 md:mt-0 md:w-[410px] md:-translate-x-1/2 md:-translate-y-1/2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex size-9 items-center justify-center rounded-lg bg-[#2c4cfd] text-white">
                <Terminal className="size-4" />
              </div>
              <div>
                <div className="text-sm font-medium text-white">Connect @leash/sdk</div>
                <div className="font-mono text-[11px] text-white/50">Vercel AI · OpenAI · MCP</div>
              </div>
            </div>
            <span className="rounded bg-[#00d294]/15 px-2 py-0.5 font-mono text-[10px] text-[#00d294]">READY</span>
          </div>
          <ul className="mt-4 flex flex-col gap-2 font-mono text-xs text-white/75">
            <li className="flex items-center gap-2"><Check className="size-3.5 text-[#00d294]" /> Scoped to task budget &amp; expiry</li>
            <li className="flex items-center gap-2"><Check className="size-3.5 text-[#00d294]" /> Gasless *BySig + Session vouchers</li>
            <li className="flex items-center gap-2"><Check className="size-3.5 text-[#00d294]" /> AP2 intentHash + KYT pre-check</li>
          </ul>
          <div className="mt-5 flex items-center justify-between gap-2">
            <Link href="/docs/guides/sdk" className="text-xs text-white/60 hover:text-white">
              Not now
            </Link>
            <LeashButton href="/app/connect" variant="primary" className="!py-1.5 !text-[11px]">
              Connect @leash/sdk
            </LeashButton>
          </div>
        </div>
      </div>

      <div className="mt-10 flex justify-center">
        <LeashButton href="/docs/guides/sdk" variant="secondary">
          See all integrations
        </LeashButton>
      </div>
    </section>
  );
}

/** Guardrails Section: 4 numbered policy cards + IDE code viewer with highlighted active lines. */
export function GuardrailsSection() {
  const [selected, setSelected] = useState(0);
  const [copied, setCopied] = useState(false);

  const policies = [
    {
      num: "01",
      title: "Vercel AI + Intent Binding",
      desc: "Attach createVercelAiTools(leash) with AP2 intentHash bound onchain.",
      code: `import { generateText } from "ai";
import { openai } from "@ai-sdk/openai";
import {
  createLeashClient,
  createVercelAiTools,
} from "@leash/sdk";

const leash = createLeashClient({
  vault: "0xE447...ad5E",
  taskId: 1,
  agentKey: process.env.LEASH_AGENT_KEY as \`0x\${string}\`,
  rpc: process.env.BASE_SEPOLIA_RPC!,
});

const { text } = await generateText({
  model: openai("gpt-4o-mini"),
  tools: createVercelAiTools(leash),
  prompt: "Fetch clima.example under $0.10",
});`,
      highlight: [8, 13],
    },
    {
      num: "02",
      title: "LeashSession Micro-Payments",
      desc: "Sign sub-second offchain ERC-1271 micro-vouchers from a capped sub-vault clone.",
      highlight: [3, 9],
      code: `import { createLeashClient } from "@leash/sdk";

const leash = createLeashClient({
  vault: "0xE447...ad5E",
  taskId: 1,
  agentKey: process.env.LEASH_AGENT_KEY as \`0x\${string}\`,
  rpc: process.env.BASE_SEPOLIA_RPC!,
  sessionAddress: "0xSession...9f1a",
});

// Signs an offchain ERC-1271 voucher from a capped sub-vault clone
await leash.fetch({
  url: "https://clima.example/tick",
  intent: "Stream live weather feed under $0.50 cap",
});`,
    },
    {
      num: "03",
      title: "OpenAI Function Calling",
      desc: "Drop createOpenAiTools(leash) into Chat Completions or Assistants.",
      highlight: [3, 8],
      code: `import { createLeashClient, createOpenAiTools } from "@leash/sdk";

const { definitions, executeToolCall } = createOpenAiTools(leash);

const result = await executeToolCall("leash_fetch", {
  url: "https://stays.example/quote",
  intent: "Check hotel rate within $2.00 threshold",
});`,
    },
    {
      num: "04",
      title: "Smurfing & Task Isolation",
      desc: "Hourly rolling cap + per-task seller isolation enforced in Solidity.",
      highlight: [2, 5],
      code: `// Enforced onchain in LeashVault.sol
vault.setHourlyApprovalCap(taskId, 3_000_000); // $3.00/hr
vault.setPerTaskSellerIsolation(true);
vault.setPriceGuard(taskId, seller, 100_000, 500); // +5%
// 3 blocked attempts in 5m -> auto-pause task`,
    },
  ];

  const active = policies[selected] ?? policies[0];
  const lines = active.code.split("\n");

  function copy() {
    void navigator.clipboard.writeText(active.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }

  return (
    <section id="guardrails" className="border-t border-white/10 px-5 py-20 lg:px-12">
      <div className="mx-auto max-w-3xl text-center">
        <span className="inline-block rounded bg-[#0b43a2] px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.14em] text-white">
          Guardrails
        </span>
        <h2 className="mt-4 text-4xl font-normal tracking-[-0.025em] text-white sm:text-5xl">
          Policy as code. Enforced onchain.
        </h2>
      </div>

      <div className="mx-auto mt-12 grid max-w-6xl gap-6 lg:grid-cols-[0.86fr_1.14fr]">
        <div className="flex flex-col gap-3">
          {policies.map((p, idx) => {
            const on = idx === selected;
            return (
              <button
                key={p.num}
                type="button"
                onClick={() => { setSelected(idx); setCopied(false); }}
                className={`relative cursor-pointer rounded-xl border p-5 text-left transition-colors ${
                  on
                    ? "border-[#2c4cfd]/60 bg-[#0b0d17]"
                    : "border-white/10 bg-[#050608] hover:border-white/25"
                }`}
              >
                {on && (
                  <span className="absolute bottom-4 left-0 top-4 w-[3px] rounded-full bg-[#2c4cfd] shadow-[0_0_12px_rgba(44,76,253,0.9)]" />
                )}
                <div className="font-mono text-xs text-[#6f8bff]">{p.num}</div>
                <div className="mt-1 text-lg font-medium text-white">{p.title}</div>
                <div className="mt-1 text-sm text-white/60">{p.desc}</div>
              </button>
            );
          })}
        </div>

        {/* IDE Code Viewer */}
        <div className="overflow-hidden rounded-xl border border-white/15 bg-[#090a0f]">
          <div className="flex items-center justify-between border-b border-white/10 bg-[#10121a] px-4 py-2.5 font-mono text-xs">
            <span className="flex items-center gap-2 text-white/75">
              <Shield className="size-3.5 text-[#6f8bff]" />
              leash.policy.ts
            </span>
            <button
              type="button"
              onClick={copy}
              className="flex cursor-pointer items-center gap-1.5 rounded border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-white/80 hover:bg-white/10"
            >
              {copied ? <Check className="size-3 text-[#00d294]" /> : <Copy className="size-3" />}
              {copied ? "Copied" : "Copy code"}
            </button>
          </div>
          <div className="overflow-x-auto py-4 font-mono text-[12px] leading-[1.72]">
            {lines.map((line, i) => {
              const ln = i + 1;
              const isHighlighted = ln >= active.highlight[0] && ln <= active.highlight[1];
              return (
                <div key={i} className={`flex px-4 ${isHighlighted ? "bg-[#0b43a2]/22" : ""}`}>
                  <span className="w-8 shrink-0 select-none text-white/30">{ln}</span>
                  <span className="whitespace-pre text-[#d7e3ff]">{line}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

/** Proof Section: 6 clickable scenario tabs + 2-column metric panel. */
export function ProofSection() {
  const [idx, setIdx] = useState(0);
  const scenarios = [
    {
      tab: "Prompt Inject",
      metric: "$0.00",
      label: "USDC drained",
      sub: "Blocked before signing",
      quote: "“An injected prompt redirected the agent to pay an untrusted API for $9.00. LeashVault rejected the unlisted payee on check #3 and recorded the block onchain.”",
      by: "Seller Allowlist Guard",
      role: "Verified onchain · Attack Suite",
    },
    {
      tab: "Leaked Key",
      metric: "100%",
      label: "blast radius capped",
      sub: "Single task limit only",
      quote: "“Even if an agent’s private key is compromised, the attacker can never withdraw funds, loosen rules, or exceed your price caps. One tap rotates the key in place.”",
      by: "Key Isolation & Rotation",
      role: "Verified onchain · Attack Suite",
    },
    {
      tab: "Smurfing",
      metric: "$3.00/hr",
      label: "rolling hourly cap",
      sub: "Escalates to passkey",
      quote: "“Splitting a $5.00 drain into ten $0.50 calls slips past simple per-transaction limits. Leash tracks cumulative hourly spend and escalates straight to your passkey.”",
      by: "Rolling Hourly Cap",
      role: "Verified onchain · Governance Suite",
    },
    {
      tab: "Price Spike",
      metric: "+5%",
      label: "max quote tolerance",
      sub: "Blocked on check #4",
      quote: "“A task budget is not an open check. When a seller inflates its x402 quote beyond your expected price and tolerance band, the vault blocks the transfer automatically.”",
      by: "Onchain Price Guard",
      role: "Verified onchain · Attack Suite",
    },
    {
      tab: "Bad Delivery",
      metric: "Auto",
      label: "dispute flagged",
      sub: "Delivery receipt verified",
      quote: "“After every payment, the Leash client verifies the HTTP response and payload integrity, hashes the delivery receipt, and automatically flags a dispute if the seller fails to deliver.”",
      by: "Cross-Vault KYT Feed",
      role: "Automated Receipt Verification",
    },
    {
      tab: "Session Cap",
      metric: "< 50ms",
      label: "voucher signing",
      sub: "Zero gas per API call",
      quote: "“LeashSession signs offchain ERC-1271 micro-vouchers from an isolated capped sub-vault clone for high-frequency data feeds, sweeping any unused USDC back on close.”",
      by: "Offchain Session Vouchers",
      role: "Verified onchain · Session Suite",
    },
  ];

  const active = scenarios[idx] ?? scenarios[0];

  return (
    <section id="proof" className="border-t border-white/10 px-5 py-20 lg:px-12">
      <div className="mx-auto max-w-3xl text-center">
        <span className="inline-block rounded bg-[#0b43a2] px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.14em] text-white">
          Proof
        </span>
        <h2 className="mt-4 text-4xl font-normal tracking-[-0.025em] text-white sm:text-5xl">
          Verified results
        </h2>
      </div>

      {/* 6 scenario tabs with bottom active progress bar */}
      <div className="mx-auto mt-10 grid max-w-6xl grid-cols-2 border border-white/10 sm:grid-cols-3 lg:grid-cols-6">
        {scenarios.map((s, i) => {
          const on = i === idx;
          return (
            <button
              key={s.tab}
              type="button"
              onClick={() => setIdx(i)}
              className={`relative cursor-pointer px-4 py-4 font-mono text-xs transition-colors ${
                on ? "bg-[#0b0d14] text-white" : "bg-[#010101] text-white/50 hover:text-white/80"
              }`}
            >
              {s.tab}
              {on && <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#2c4cfd]" />}
            </button>
          );
        })}
      </div>

      {/* 2-column proof panel */}
      <div className="mx-auto grid max-w-6xl divide-y divide-white/10 border-x border-b border-white/10 lg:grid-cols-[0.42fr_0.58fr] lg:divide-x lg:divide-y-0">
        <div className="flex flex-col justify-between p-8 lg:p-10">
          <div className="font-mono text-xs text-white/45">
            0{idx + 1} <span className="text-white/25">|</span> 0{scenarios.length}
          </div>
          <div className="mt-8">
            <div className="text-[52px] font-normal leading-none tracking-[-0.03em] text-white tabular-nums">
              {active.metric}
            </div>
            <div className="mt-2 text-[15px] text-white/80">{active.label}</div>
            <div className="mt-1 font-mono text-xs text-white/45">{active.sub}</div>
          </div>
        </div>

        <div className="flex flex-col justify-between p-8 lg:p-10">
          <p className="text-xl font-normal leading-[1.45] tracking-[-0.015em] text-white sm:text-2xl">
            {active.quote}
          </p>
          <div className="mt-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="font-mono text-xs font-medium text-white">{active.by}</div>
              <div className="font-mono text-[11px] text-white/45">{active.role}</div>
            </div>
            <Link href="/app/playground" className="font-mono text-xs text-[#6f8bff] hover:text-white">
              Test in Playground →
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Deploy Tiers Section (deployment tiers + stepped dot-matrix SVG curve). */
export function DeployTiersSection() {
  // Deterministic stepped dot-matrix heights across 108 columns (grey | blue | silver)
  const dotCols = 108;
  const maxRows = 16;

  return (
    <section id="deploy" className="border-t border-white/10">
      {/* Asymmetric header */}
      <div className="grid gap-8 px-5 py-16 lg:grid-cols-[1.1fr_0.9fr] lg:items-end lg:px-12">
        <div>
          <span className="inline-block rounded bg-[#0b43a2] px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.14em] text-white">
            Deployment
          </span>
          <h2 className="mt-4 text-4xl font-normal tracking-[-0.025em] text-white sm:text-5xl" style={{ lineHeight: 1.06 }}>
            Pay for rules,
            <br />
            not for promises.
          </h2>
        </div>

        <div>
          <p className="text-[14.5px] leading-relaxed text-white/65">
            Run locally with Anvil and mock x402 sellers, deploy a vault on Base Sepolia with free faucet USDC, or fork the MIT contracts for your own chain.
          </p>
          <div className="mt-5 divide-y divide-white/10 border-y border-white/10 font-mono text-[11.5px]">
            <div className="flex justify-between py-2">
              <span className="text-white/40">NETWORK</span>
              <span className="text-white/85">Base Sepolia · chain id 84532</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-white/40">FEES</span>
              <span className="text-white/85">$0 protocol fee · MIT</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-white/40">TERMS</span>
              <span className="text-white/85">non-custodial · withdraw anytime</span>
            </div>
          </div>
        </div>
      </div>

      {/* Signature 3-zone stepped dot-matrix curve SVG directly above the 3 columns */}
      <div className="relative border-t border-white/10 bg-[#010101] pt-6">
        <div className="grid grid-cols-[minmax(0,320fr)_minmax(0,550fr)_minmax(0,410fr)] px-4 pb-1 font-mono text-[10px] text-white/45 lg:px-10">
          <span>1 AGENT →</span>
          <span>50 AGENTS</span>
          <span>UNLIMITED AGENTS</span>
        </div>
        <svg viewBox="0 0 1080 120" className="block w-full" preserveAspectRatio="none" aria-hidden="true">
          {/* Diagonal trend curve line */}
          <path d="M0 106 Q 540 82 1080 12" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1.2" />
          {/* Dashed zone dividers */}
          <line x1="270" y1="0" x2="270" y2="120" stroke="rgba(255,255,255,0.14)" strokeDasharray="3 3" />
          <line x1="734" y1="0" x2="734" y2="120" stroke="rgba(255,255,255,0.14)" strokeDasharray="3 3" />
          {Array.from({ length: dotCols }).map((_, c) => {
            const u = c / (dotCols - 1);
            const hRatio = 0.14 + Math.pow(u, 1.38) * 0.84;
            const activeRows = Math.max(2, Math.round(hRatio * maxRows));
            const color = c < 27 ? "#4b5563" : c < 74 ? "#2c4cfd" : "#cbd5e1";
            return Array.from({ length: activeRows }).map((_, r) => (
              <rect
                key={`${c}-${r}`}
                x={c * 10 + 1.5}
                y={114 - r * 7}
                width="6"
                height="4.5"
                rx="1"
                fill={color}
                opacity={c < 27 ? 0.65 : 0.92}
              />
            ));
          })}
        </svg>
      </div>

      {/* Asymmetric 3-column tier grid */}
      <div className="grid gap-px border-t border-white/10 bg-white/10 lg:grid-cols-[minmax(0,320fr)_minmax(0,550fr)_minmax(0,410fr)]">
        {/* 01 Local Sandbox */}
        <div className="flex flex-col bg-[#010101] p-8">
          <div className="flex items-center justify-between">
            <h3 className="text-[28px] font-normal tracking-[-0.02em] text-white">Local Sandbox</h3>
            <span className="font-mono text-xs text-white/40">01</span>
          </div>
          <p className="mt-1 text-sm text-white/55">For testing agent rules offline.</p>
          <div className="mt-8 text-[44px] font-normal leading-none tracking-[-0.03em] text-white">$0</div>
          <div className="mt-2 font-mono text-xs text-white/45">free · Anvil + mock sellers</div>
          <div className="mt-6">
            <LeashButton href="/docs/guides/run-locally" variant="secondary">
              Start local
            </LeashButton>
          </div>
          <ul className="mt-8 flex flex-col gap-2.5 text-[13.5px] text-white/75">
            <li><span className="mr-2 text-white/40">+</span> 3 local x402 sellers</li>
            <li><span className="mr-2 text-white/40">+</span> Local Ponder indexer &amp; keeper</li>
            <li><span className="mr-2 text-white/40">+</span> Full Foundry &amp; attack suite</li>
          </ul>
        </div>

        {/* 02 RECOMMENDED Base Sepolia Vault */}
        <div className="flex flex-col justify-between bg-[#0b0c10]">
          <div className="p-8">
            <div className="flex items-center justify-between">
              <h3 className="text-[28px] font-normal tracking-[-0.02em] text-white">Base Sepolia Vault</h3>
              <span className="font-mono text-[11px] text-[#6f8bff]">02 — RECOMMENDED</span>
            </div>
            <p className="mt-1 text-sm text-white/55">Full onchain stack with passkeys &amp; gasless relay.</p>
            <div className="mt-8 grid gap-6 sm:grid-cols-[0.85fr_1.15fr] sm:items-start">
              <div>
                <div className="text-[44px] font-normal leading-none tracking-[-0.03em] text-white">Testnet</div>
                <div className="mt-2 font-mono text-xs leading-relaxed text-white/45">
                  ERC-1271 clone · free Circle test USDC
                </div>
                <div className="mt-6">
                  <LeashButton href="/app" variant="primary">
                    Launch vault
                  </LeashButton>
                </div>
              </div>
              <ul className="grid gap-2.5 text-[13.5px] text-white/80">
                <li><span className="mr-2 text-[#6f8bff]">+</span> Zero-ETH *BySig relayer</li>
                <li><span className="mr-2 text-[#6f8bff]">+</span> Sub-second LeashSession vouchers</li>
                <li><span className="mr-2 text-[#6f8bff]">+</span> AP2 intentHash &amp; agent labels</li>
                <li><span className="mr-2 text-[#6f8bff]">+</span> Cross-Vault KYT risk scoring</li>
                <li><span className="mr-2 text-[#6f8bff]">+</span> Attack vs Defend playground</li>
                <li><span className="mr-2 text-[#6f8bff]">+</span> Mobile passkey I-HITL alerts</li>
              </ul>
            </div>
          </div>
          <div
            aria-hidden="true"
            className="h-10 border-t border-white/10"
            style={{
              backgroundImage: "radial-gradient(rgba(255,255,255,0.12) 1px, transparent 1px)",
              backgroundSize: "10px 10px",
            }}
          />
        </div>

        {/* 03 Custom / Production */}
        <div className="flex flex-col bg-[#010101] p-8">
          <div className="flex items-center justify-between">
            <h3 className="text-[28px] font-normal tracking-[-0.02em] text-white">Custom Factory</h3>
            <span className="font-mono text-xs text-white/40">03</span>
          </div>
          <p className="mt-1 text-sm text-white/55">Deploy on any EVM L2 with your own relay.</p>
          <div className="mt-8 text-[44px] font-normal leading-none tracking-[-0.03em] text-white">MIT</div>
          <div className="mt-2 font-mono text-xs text-white/45">open source · self-hosted</div>
          <div className="mt-6">
            <LeashButton href="/docs/reference/smart-contracts" variant="secondary">
              Read contract docs
            </LeashButton>
          </div>
          <ul className="mt-8 flex flex-col gap-2.5 text-[13.5px] text-white/75">
            <li><span className="mr-2 text-white/40">+</span> Verified Foundry Deploy.s.sol</li>
            <li><span className="mr-2 text-white/40">+</span> RELAYER_API_KEY protection</li>
            <li><span className="mr-2 text-white/40">+</span> Slither CI gate on every push</li>
          </ul>
        </div>
      </div>

      {/* Compliance / Standards bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 px-5 py-4 font-mono text-[11px] text-white/45 lg:px-12">
        <span>ALL MODES · BASE SEPOLIA · ERC-1271 · EIP-3009 · x402 v2 · EIP-712</span>
        <span>12/12 INVARIANTS · SLITHER 0 HIGH</span>
      </div>
    </section>
  );
}

/** FAQ Section with search + topic filter pills + cobalt fade into #cta. */
export function FaqSection() {
  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState<"All" | "Security" | "SDK & MCP" | "Sessions" | "Deployment">("All");
  const [openIdx, setOpenIdx] = useState<number | null>(null);

  const items = [
    {
      topic: "Security" as const,
      q: "What happens if an agent's private key leaks or gets prompt-injected?",
      a: "The agent key can only ask LeashVault to authorize a payment. It cannot withdraw, change limits, or pay unlisted sellers. Any breach is capped at the task's remaining budget and prices, and auto-pause halts the task after 3 blocked attempts.",
    },
    {
      topic: "SDK & MCP" as const,
      q: "Do I have to run an MCP server, or can I use TypeScript directly?",
      a: "Both work. Plug into Claude Desktop or Cursor via leash-mcp, or install @leash/sdk to drop createVercelAiTools(leash) and createOpenAiTools(leash) directly into your TypeScript agent.",
    },
    {
      topic: "Sessions" as const,
      q: "How do sub-second LeashSession micro-payments stay safe?",
      a: "LeashSession isolates a pre-funded USDC cap inside a dedicated sub-vault clone and validates per-payment offchain ERC-1271 SessionVoucher signatures against your allowlist, price guard, and expiry. Unused funds sweep back to the parent vault on close.",
    },
    {
      topic: "Security" as const,
      q: "Does the agent key need Base Sepolia ETH for gas?",
      a: "Not when using the keeper relayer. Agents sign EIP-712 *BySig messages offchain and the relayer submits them onchain, while bumpAgentNonce lets you void unsubmitted signatures instantly.",
    },
    {
      topic: "Security" as const,
      q: "How does Leash stop smurfing (splitting one big drain into tiny calls)?",
      a: "Owners can enable a rolling 1-hour approval cap (setHourlyApprovalCap). Once cumulative spend in the last hour crosses the cap, the next payment escalates to passkey approval even if each call is below the per-tx threshold.",
    },
    {
      topic: "Deployment" as const,
      q: "Which networks does Leash run on today?",
      a: "Base Sepolia testnet (chain id 84532) with Circle test USDC. The contracts are MIT-licensed and ready to deploy on any EVM L2 supporting EIP-3009 USDC.",
    },
    {
      topic: "SDK & MCP" as const,
      q: "What is leash_simulate and when should an agent call it?",
      a: "leash_simulate probes the seller's 402 quote, checks cross-vault KYT risk, and runs eth_call against LeashVault so an agent can verify whether a payment will pass without spending gas or tripping the breaker.",
    },
    {
      topic: "Deployment" as const,
      q: "How do I withdraw my USDC from the vault?",
      a: "Withdrawals only go to the owner's wallet via withdraw() or withdrawAll() (which freezes the vault and keeps open authorized payments reserved). No agent key can ever call withdraw.",
    },
  ];

  const filtered = items.filter(
    (item) =>
      (topic === "All" || item.topic === topic) &&
      (item.q.toLowerCase().includes(query.toLowerCase()) || item.a.toLowerCase().includes(query.toLowerCase())),
  );

  return (
    <section
      id="faq"
      className="border-t border-white/10 px-5 pb-28 pt-20 lg:px-12"
      style={{
        background:
          "linear-gradient(to bottom, rgba(11, 67, 162, 0) 62%, rgba(11, 67, 162, 0.45) 86%, rgb(11, 67, 162) 100%)",
      }}
    >
      <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[0.78fr_1.22fr]">
        <div>
          <span className="inline-block rounded bg-[#0b43a2] px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.14em] text-white">
            FAQ
          </span>
          <h2 className="mt-4 text-4xl font-normal tracking-[-0.025em] text-white sm:text-5xl">
            Questions,
            <br />
            answered.
          </h2>
          <p className="mt-3 max-w-[30ch] text-sm leading-relaxed text-white/60">
            Search, or browse by topic. Every guarantee is backed by tests on Base Sepolia.
          </p>
          <div className="relative mt-6">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-white/40" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search questions"
              className="w-full rounded-lg border border-white/15 bg-[#0b0c10] py-2.5 pl-9 pr-4 font-mono text-xs text-white placeholder:text-white/40 focus:border-[#2c4cfd] focus:outline-none"
            />
          </div>
          <div className="mt-2 font-mono text-[11px] text-white/45">{filtered.length} questions</div>
        </div>

        <div>
          <div className="mb-4 flex flex-wrap gap-1.5 rounded-lg border border-white/10 bg-[#0b0c10] p-1 w-fit">
            {(["All", "Security", "SDK & MCP", "Sessions", "Deployment"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTopic(t)}
                className={`cursor-pointer rounded-md px-3 py-1.5 font-mono text-xs transition-colors ${
                  topic === t
                    ? "bg-[#2c4cfd] text-white"
                    : "text-white/60 hover:text-white"
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="divide-y divide-white/15 border-y border-white/15">
            {filtered.map((item, i) => {
              const isOpen = openIdx === i;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpenIdx(isOpen ? null : i)}
                    className="flex w-full cursor-pointer items-center justify-between gap-4 py-4 text-left text-[15px] font-medium text-white"
                  >
                    <span>{item.q}</span>
                    <span className="flex size-6 shrink-0 items-center justify-center rounded border border-white/15 bg-white/5 text-white/70">
                      <Plus className={`size-3.5 transition-transform duration-200 ${isOpen ? "rotate-45 text-white" : ""}`} />
                    </span>
                  </button>
                  {isOpen && <p className="pb-4 text-sm leading-relaxed text-[#d7e5ff]">{item.a}</p>}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
