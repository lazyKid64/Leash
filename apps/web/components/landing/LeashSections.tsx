"use client";
import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  Bot,
  Boxes,
  Check,
  Copy,
  Cpu,
  Database,
  FileCode2,
  KeyRound,
  Layers,
  Menu,
  Plus,
  Search,
  Send,
  Shield,
  ShieldCheck,
  Terminal,
  Wallet,
  X,
  Zap,
} from "lucide-react";
import { Logo } from "@/components/Logo";
import { deployments } from "shared";
import type { SecurityResults } from "@/lib/security";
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
              className={`lg:max-2xl:!hidden ${compact ? "!px-3 !py-1 !text-[11px]" : "!px-3.5 !py-1.5 !text-[12px]"}`}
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

/** The vault's checks in the order `authorize` runs them. */
const CHECKS = [
  "Vault and task are not paused",
  "Task is open and not expired",
  "Seller is on the task's list",
  "Price is within what you expect",
  "Task budget and balance cover it",
  "Daily cap has room",
  "Nothing needs your approval",
];

const ATTEMPTS = [
  { label: "Forecast, $0.10", stop: CHECKS.length, outcome: "Paid", note: "Every check passes. The vault approves this one transfer." },
  { label: "Injected payee", stop: 2, outcome: "Blocked", note: "PAYEE_NOT_ALLOWED. The seller is not on the list." },
  { label: "Price up 40%", stop: 3, outcome: "Blocked", note: "PRICE_ABOVE_QUOTE. Above the expected price and its tolerance." },
  { label: "Hotel, $2.50", stop: 6, outcome: "Waits for you", note: "Above the $2.00 approval amount, so your phone decides." },
];

const OUTCOME_COLOR: Record<string, string> = { Paid: "#00d294", Blocked: "#ff6b57", "Waits for you": "#fbbf24" };

// Worked example for the hourly cap: 12 payments of $0.50, five minutes apart, against a $3.00 cap.
const HOURLY_EXAMPLE = Array.from({ length: 12 }, (_, i) => ({ total: (i + 1) * 0.5, paid: (i + 1) * 0.5 <= 3 }));

function ChartFrame({ badge, title, tag, caption, children }: { badge: string; title: string; tag: string; caption: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center bg-[#010101] px-5 pb-12 pt-8 lg:px-10">
      <div className="flex flex-col items-center">
        <span className="rounded-full border border-[#2c4cfd]/45 bg-[#08122f] px-4 py-1 text-[13px] font-medium text-[#7fa4ff] shadow-[0_0_24px_rgba(44,76,253,0.28)]">
          {badge}
        </span>
        <span className="size-1.5 -mt-0.5 rounded-full bg-[#4e6eff]" />
        <span className="h-6 w-px bg-white/15" />
      </div>
      <div className="flex w-full max-w-[600px] flex-1 flex-col rounded-xl border border-white/10 bg-[#0b0c10] p-6">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-[19px] font-medium tracking-[-0.015em] text-white">{title}</h3>
          <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-wider text-white/55">
            {tag}
          </span>
        </div>
        {children}
      </div>
      <p className="mt-5 max-w-[44ch] text-center text-[13px] leading-relaxed text-white/50">{caption}</p>
    </div>
  );
}

/** Platform Section: the check order, the hourly cap example and 4 numbered features. */
export function PlatformSection() {
  const [picked, setPicked] = useState(0);
  const attempt = ATTEMPTS[picked] ?? ATTEMPTS[0];

  const features = [
    { num: "01", title: "Gasless agents", desc: "The agent signs an EIP-712 message and the keeper sends the transaction, so the agent key needs no ETH." },
    { num: "02", title: "Reason onchain", desc: "Each payment can carry the agent's reason. The agent signs it, so a relayer cannot change it, and it shows in your ledger." },
    { num: "03", title: "Seller refunds", desc: "A seller can send a payment back through the vault. The money returns, and so do the task budget and that day's cap." },
    { num: "04", title: "Seller risk check", desc: "Your own confirmed disputes and blocks can stop a seller. Reports from other vaults only warn you." },
  ];

  return (
    <section id="platform" className="border-t border-white/10">
      {/* Intro band */}
      <div className="border-b border-white/10 px-5 py-16 text-center lg:px-12">
        <span className="inline-block rounded bg-[#0b43a2] px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.14em] text-white">
          Platform
        </span>
        <h2
          className="mx-auto mt-4 max-w-3xl text-balance text-4xl font-normal tracking-[-0.025em] text-white sm:text-5xl xl:text-6xl"
          style={{ lineHeight: 1.06 }}
        >
          Every payment checked before a cent moves.
        </h2>
        <p className="mx-auto mt-4 max-w-[54ch] text-balance text-[15px] leading-relaxed text-[#9fc7ff]">
          The checks run inside LeashVault onchain, never inside the agent&apos;s prompt.
        </p>
      </div>

      <div className="grid gap-px bg-white/10 lg:grid-cols-2">
        <ChartFrame badge="Enforce" title="The checks, in order" tag="Pick an attempt" caption="The first check that fails decides the outcome. Blocked attempts are logged onchain.">
          <div className="mt-4 flex flex-wrap gap-1.5">
            {ATTEMPTS.map((a, i) => (
              <button
                key={a.label}
                type="button"
                aria-pressed={i === picked}
                onClick={() => setPicked(i)}
                className={`cursor-pointer rounded-md border px-3 py-1.5 text-[12px] transition-colors ${
                  i === picked ? "border-[#2c4cfd] bg-[#2c4cfd] text-white" : "border-white/10 bg-[#050608] text-white/60 hover:text-white"
                }`}
              >
                {a.label}
              </button>
            ))}
          </div>
          <ol className="mt-5 flex list-none flex-col gap-[7px] p-0">
            {CHECKS.map((check, i) => {
              const state = i < attempt.stop ? "pass" : i === attempt.stop ? "stop" : "skipped";
              const color = state === "pass" ? "#2c4cfd" : state === "stop" ? OUTCOME_COLOR[attempt.outcome] : "#232630";
              return (
                <li key={check} className="flex items-center gap-3 rounded-md border border-white/8 bg-[#0e1017] px-3 py-2">
                  <span className="size-2.5 shrink-0 rounded-[2px] transition-colors duration-300" style={{ background: color }} />
                  <span className={`text-[12.5px] ${state === "skipped" ? "text-white/30" : "text-white/80"}`}>{check}</span>
                  <span className="ml-auto font-mono text-[10.5px]" style={{ color: state === "stop" ? color : "rgba(255,255,255,0.4)" }}>
                    {state === "pass" ? "pass" : state === "stop" ? "stops here" : "not reached"}
                  </span>
                </li>
              );
            })}
          </ol>
          <div aria-live="polite" className="mt-4 min-h-[62px] rounded-lg border border-[#2c4cfd]/45 bg-[#090d1b] px-4 py-3 text-[12px]">
            <span className="font-medium" style={{ color: OUTCOME_COLOR[attempt.outcome] }}>{attempt.outcome}</span>
            <p className="mt-1 text-white/65">{attempt.note}</p>
          </div>
        </ChartFrame>

        <ChartFrame badge="Contain" title="Rolling hourly cap" tag="Worked example" caption="An optional guard you turn on in Rules. It catches a big spend split into small payments.">
          <p className="mt-3 text-[12.5px] leading-relaxed text-white/60">
            An agent makes 12 payments of $0.50, five minutes apart. Each is under the approval amount. The cap is $3.00 an hour.
          </p>
          <div className="mt-5 grid grid-cols-2 gap-4">
            <div>
              <div className="flex items-center gap-1.5 text-[12px] text-white/60">
                <span className="h-1 w-2.5 rounded-full bg-[#2c4cfd]" /> Paid on its own
              </div>
              <div className="mt-1 text-[28px] font-medium leading-none tracking-[-0.02em] text-white tabular-nums">$3.00</div>
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-[12px] text-white/60">
                <span className="h-1 w-2.5 rounded-full bg-[#c95b38]" /> Waits for you
              </div>
              <div className="mt-1 text-[28px] font-medium leading-none tracking-[-0.02em] text-white tabular-nums">6 payments</div>
            </div>
          </div>
          <div className="relative mt-6 min-h-[170px] flex-1" role="img" aria-label="The first six payments reach the $3.00 cap. The next six wait for the owner.">
            <div className="absolute inset-x-0 z-10 border-t border-dashed border-white/40" style={{ bottom: "50%" }}>
              <span className="absolute -top-4 left-0 font-mono text-[10px] text-white/60">$3.00 cap</span>
            </div>
            <div className="absolute inset-0 flex items-end gap-[6px]">
              {HOURLY_EXAMPLE.map((p) => (
                <div
                  key={p.total}
                  className="flex-1 rounded-t-[2px]"
                  style={{
                    height: `${(p.total / 6) * 100}%`,
                    background: p.paid ? "linear-gradient(180deg,#1b2449 0%,#2c4cfd 100%)" : "linear-gradient(180deg,rgba(196,90,54,0.28) 0%,#9c4124 100%)",
                  }}
                />
              ))}
            </div>
          </div>
          <div className="mt-2.5 flex justify-between font-mono text-[10px] text-white/40">
            <span>0 min</span>
            <span>Total asked for in the hour</span>
            <span>55 min</span>
          </div>
        </ChartFrame>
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

/** Attack Surface Section: the real test results, and the attack paths the tests cover. */
export function AttackSurfaceSection({ results }: { results: SecurityResults }) {
  const kpis = [
    { label: "Contract tests", val: results.tests, sub: `${results.failed} failed` },
    { label: "Fuzzed calls", val: results.fuzzCalls, sub: `${results.invariantsPassed} invariants hold` },
    { label: "Attack tests", val: results.attacks, sub: "each one is stopped" },
  ];
  const suites = [
    { name: "Unit tests", value: results.unit },
    { name: "Attack tests", value: results.attacks },
    { name: "Invariants", value: results.invariantsPassed },
    { name: "Real USDC on a Base Sepolia fork", value: results.fork },
    { name: "Agent-side guards (MCP)", value: results.mcp },
  ];
  const covered = Number.parseFloat(results.vaultLines) || 0;

  return (
    <section id="attack-surface" className="border-t border-white/10 px-5 py-20 lg:px-12">
      <div className="mx-auto max-w-3xl text-center">
        <span className="inline-block rounded bg-[#0b43a2] px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.14em] text-white">
          Attack Surface
        </span>
        <h2 className="mt-4 text-balance text-4xl font-normal tracking-[-0.025em] text-white sm:text-5xl">
          Every way an agent can go wrong, and what stops it.
        </h2>
        <p className="mx-auto mt-4 max-w-[54ch] text-balance text-[15px] leading-relaxed text-[#9fc7ff]">
          These numbers come from the last full test run, recorded in the repository.
        </p>
      </div>

      <div className="mt-12 overflow-hidden rounded-xl border border-white/15 bg-[#090a0e] shadow-[0_30px_100px_rgba(11,67,162,0.22)]">
        <div className="flex flex-col gap-4 p-5">
          <div className="grid gap-3.5 sm:grid-cols-3">
            {kpis.map((kpi) => (
              <div key={kpi.label} className="rounded-lg border border-white/10 bg-[#0e1017] p-4">
                <div className="text-[11px] text-white/50">{kpi.label}</div>
                <div className="mt-2 text-[28px] font-medium leading-none tracking-[-0.02em] text-white tabular-nums">{kpi.val}</div>
                <div className="mt-3 text-[11px] text-white/45">{kpi.sub}</div>
              </div>
            ))}
          </div>

          <div className="grid gap-4 xl:grid-cols-[280px_1fr]">
            <div className="rounded-lg border border-white/10 bg-[#0e1017] p-4">
              <div className="text-[12px] font-medium text-white">LeashVault line coverage</div>
              <div className="relative mx-auto mt-3 flex w-[170px] flex-col items-center">
                <svg viewBox="0 0 180 100" className="w-full" aria-hidden="true">
                  <path d="M16 90 A 74 74 0 0 1 164 90" fill="none" stroke="#232630" strokeWidth="12" strokeLinecap="round" />
                  <path d="M16 90 A 74 74 0 0 1 164 90" fill="none" stroke="#2c4cfd" strokeWidth="12" strokeLinecap="round" pathLength={100} strokeDasharray={`${covered} 100`} />
                </svg>
                <div className="-mt-9 text-[26px] font-medium tracking-[-0.02em] text-white tabular-nums">{results.vaultLines}</div>
              </div>
              <div className="mt-5 flex flex-col gap-2.5 text-[11.5px]">
                {suites.map((c) => (
                  <div key={c.name} className="flex items-center justify-between gap-2 border-t border-white/8 pt-2">
                    <span className="text-white/75">{c.name}</span>
                    <span className="shrink-0 font-mono text-[#9fc7ff]">{c.value}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex min-w-0 flex-col justify-between rounded-lg border border-white/10 bg-[#0e1017] p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[12px] font-medium text-white">Attack paths</span>
                <a
                  href={`https://sepolia.basescan.org/address/${deployments.baseSepolia.factory}`}
                  target="_blank"
                  rel="noreferrer"
                  className="font-mono text-[11px] text-[#6f8bff] hover:text-white"
                >
                  Contract on Basescan ↗
                </a>
              </div>
              <div className="overflow-x-auto">
                <svg viewBox="0 0 680 235" className="w-full min-w-[560px]" role="img" aria-label="Three attacks, the rule each one breaks, and what the vault does">
                  {["ATTACK", "WHAT IT TRIES", "RULE", "RESULT"].map((h, i) => (
                    <text key={h} x={80 + i * 173} y="20" textAnchor="middle" fill="#ffffff70" fontSize="9.5" fontFamily="monospace">{h}</text>
                  ))}
                  {[
                    { y: 42, color: "#ef4444", nodes: ["Prompt injection", "Pay a new address", "Seller list", "Blocked"] },
                    { y: 107, color: "#ef4444", nodes: ["Seller overcharges", "Quote up 40%", "Price guard", "Blocked"] },
                    { y: 172, color: "#f59e0b", nodes: ["Leaked agent key", "Many small calls", "Hourly cap", "Waits for you"] },
                  ].map((row) => (
                    <g key={row.y}>
                      {[0, 1, 2].map((i) => (
                        <path key={i} d={`M${145 + i * 173} ${row.y + 18} L${188 + i * 173} ${row.y + 18}`} stroke={row.color} strokeWidth="1.8" fill="none" />
                      ))}
                      {row.nodes.map((label, i) => (
                        <g key={label}>
                          <rect x={15 + i * 173} y={row.y} width="130" height="36" rx="7" fill="#12141c" stroke={i === 2 ? "#2c4cfd" : `${row.color}66`} />
                          <text x={80 + i * 173} y={row.y + 22} textAnchor="middle" fill="#f8fafc" fontSize="10.5" fontFamily="monospace">{label}</text>
                        </g>
                      ))}
                    </g>
                  ))}
                </svg>
              </div>
              <p className="mt-3 border-t border-white/10 pt-2.5 text-[11.5px] text-white/50">
                If a key leaks, the most it can spend is the task&apos;s remaining budget, at your prices, with the sellers you listed.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6">
        <span className="text-[16px] text-[#9fc7ff]">Try the attacks yourself. The playground simulates the vault&apos;s rules in your browser.</span>
        <LeashButton href="/app/playground" variant="primary">
          Open the playground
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
        <h2 className="mt-4 text-balance text-4xl font-normal tracking-[-0.025em] text-white sm:text-5xl">
          Plugs into your agent stack.
        </h2>
        <p className="mx-auto mt-4 max-w-[54ch] text-balance text-[15px] leading-relaxed text-[#9fc7ff]">What Leash connects to, and what it is built with.</p>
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
            <li className="flex items-center gap-2"><Check className="size-3.5 text-[#00d294]" /> Gasless through the keeper</li>
            <li className="flex items-center gap-2"><Check className="size-3.5 text-[#00d294]" /> Reason logged, seller risk checked</li>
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
      title: "Vercel AI SDK",
      desc: "Give the model Leash's tools with createVercelAiTools(leash).",
      code: `import { generateText } from "ai";
import { openai } from "@ai-sdk/openai";
import {
  createLeashClient,
  createVercelAiTools,
} from "@leash/sdk";

const leash = createLeashClient({
  vault: "0xYourVault...",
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
      title: "Wait for your approval",
      desc: "Above the approval amount, the agent waits, then asks again once you approve.",
      highlight: [6, 11],
      code: `const request = {
  url: "https://stays.example/full",
  intent: "Book-ready hotel list for the Lisbon trip",
};

let result = await leash.fetch(request);
if (result.status === "waiting_for_owner") {
  const { requestId } = result as { requestId: \`0x\${string}\` };
  const answer = await leash.waitForApproval(requestId);
  if (answer === "Granted") result = await leash.fetch(request);
}`,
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
      title: "Owner guards",
      desc: "The hourly cap and per-task approval, enforced in Solidity.",
      highlight: [3, 5],
      code: `// Only the owner can call these on LeashVault. USDC has 6 decimals.
// Tightening is instant; loosening waits 10 minutes.
vault.setHourlyApprovalCap(3_000_000); // $3.00 per rolling hour
vault.enablePerTaskSellerIsolation();
vault.lowerTaskSellerPrice(taskId, seller, 100_000); // expect $0.10

vault.proposeChange(ChangeKey.HOURLY_APPROVAL_CAP, 5_000_000);`,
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
        <h2 className="mt-4 text-balance text-4xl font-normal tracking-[-0.025em] text-white sm:text-5xl">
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
      role: "Contract test · attack suite",
    },
    {
      tab: "Leaked Key",
      metric: "100%",
      label: "blast radius capped",
      sub: "Single task limit only",
      quote: "“Even if an agent’s private key is compromised, the attacker can never withdraw funds, loosen rules, or exceed your price caps. One tap rotates the key in place.”",
      by: "Key Isolation & Rotation",
      role: "Contract test · attack suite",
    },
    {
      tab: "Smurfing",
      metric: "1 hour",
      label: "rolling cap you set",
      sub: "Escalates to passkey",
      quote: "“Splitting a $5.00 drain into ten $0.50 calls slips past simple per-transaction limits. Leash tracks cumulative hourly spend and escalates straight to your passkey.”",
      by: "Rolling Hourly Cap",
      role: "Contract test · optional guard, off by default",
    },
    {
      tab: "Price Spike",
      metric: "+5%",
      label: "max quote tolerance",
      sub: "Blocked on check #4",
      quote: "“A task budget is not an open check. When a seller inflates its x402 quote beyond your expected price and tolerance band, the vault blocks the transfer automatically.”",
      by: "Onchain Price Guard",
      role: "Contract test · attack suite",
    },
    {
      tab: "Bad Delivery",
      metric: "Auto",
      label: "dispute flagged",
      sub: "Delivery receipt verified",
      quote: "“After every payment, the Leash client verifies the HTTP response and payload integrity, hashes the delivery receipt, and flags a dispute for your review if the seller fails to deliver.”",
      by: "Delivery Check",
      role: "MCP server and SDK test",
    },
    {
      tab: "Refund",
      metric: "1 : 1",
      label: "budget restored",
      sub: "Only the paid seller can refund",
      quote: "“When a seller sends money back through the vault, the task budget and that day’s cap get the same amount back, so the agent can buy a replacement. It can never refund more than it was paid.”",
      by: "Refund to Budget",
      role: "Contract test · fuzzed",
    },
  ];

  const active = scenarios[idx] ?? scenarios[0];

  return (
    <section id="proof" className="border-t border-white/10 px-5 py-20 lg:px-12">
      <div className="mx-auto max-w-3xl text-center">
        <span className="inline-block rounded bg-[#0b43a2] px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.14em] text-white">
          Proof
        </span>
        <h2 className="mt-4 text-balance text-4xl font-normal tracking-[-0.025em] text-white sm:text-5xl">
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
export function DeployTiersSection({ results }: { results: SecurityResults }) {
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
          <h2 className="mt-4 text-balance text-4xl font-normal tracking-[-0.025em] text-white sm:text-5xl" style={{ lineHeight: 1.06 }}>
            Pay for rules,
            <br />
            not for promises.
          </h2>
        </div>

        <div>
          <p className="text-[14.5px] leading-relaxed text-white/65">
            Run the services on your machine, create a vault on Base Sepolia with free faucet USDC, or fork the MIT contracts for your own chain.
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
          <span>LOCAL</span>
          <span>TESTNET</span>
          <span>YOUR CHAIN</span>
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
      <div className="grid grid-cols-1 gap-px border-t border-white/10 bg-white/10 lg:grid-cols-[minmax(0,320fr)_minmax(0,550fr)_minmax(0,410fr)]">
        {/* 01 Local Sandbox */}
        <div className="flex flex-col bg-[#010101] p-8 lg:max-xl:p-6">
          <div className="flex items-center justify-between">
            <h3 className="whitespace-nowrap text-[28px] font-normal tracking-[-0.02em] text-white lg:max-xl:text-[21px]">Local Sandbox</h3>
            <span className="font-mono text-xs text-white/40">01</span>
          </div>
          <p className="mt-1 text-sm text-white/55">For trying agent rules on your machine.</p>
          <div className="mt-8 text-[44px] font-normal leading-none tracking-[-0.03em] text-white">$0</div>
          <div className="mt-2 font-mono text-xs text-white/45">free · test sellers on localhost</div>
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
          <div className="p-8 lg:max-xl:p-6">
            <div className="flex flex-wrap items-center justify-between gap-x-3">
              <h3 className="whitespace-nowrap text-[28px] font-normal tracking-[-0.02em] text-white lg:max-xl:text-[21px]">Base Sepolia Vault</h3>
              <span className="whitespace-nowrap font-mono text-[11px] text-[#6f8bff]">02 — RECOMMENDED</span>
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
                <li><span className="mr-2 text-[#6f8bff]">+</span> Gasless agents through the keeper</li>
                <li><span className="mr-2 text-[#6f8bff]">+</span> Pay on delivery through escrow</li>
                <li><span className="mr-2 text-[#6f8bff]">+</span> Reasons and agent labels in the ledger</li>
                <li><span className="mr-2 text-[#6f8bff]">+</span> Seller refunds restore the budget</li>
                <li><span className="mr-2 text-[#6f8bff]">+</span> Attack vs Defend playground</li>
                <li><span className="mr-2 text-[#6f8bff]">+</span> Phone approvals with a passkey</li>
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
        <div className="flex flex-col bg-[#010101] p-8 lg:max-xl:p-6">
          <div className="flex items-center justify-between">
            <h3 className="whitespace-nowrap text-[28px] font-normal tracking-[-0.02em] text-white lg:max-xl:text-[21px]">Custom Factory</h3>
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
            <li><span className="mr-2 text-white/40">+</span> Foundry deploy script</li>
            <li><span className="mr-2 text-white/40">+</span> RELAYER_API_KEY protection</li>
            <li><span className="mr-2 text-white/40">+</span> Slither CI gate on every push</li>
          </ul>
        </div>
      </div>

      {/* Compliance / Standards bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 px-5 py-4 font-mono text-[11px] text-white/45 lg:px-12">
        <span>ALL MODES · BASE SEPOLIA · ERC-1271 · EIP-3009 · x402 v2 · EIP-712</span>
        <span>{results.invariantsPassed} INVARIANTS · SLITHER {results.slitherHigh} HIGH</span>
      </div>
    </section>
  );
}

/** FAQ Section with search + topic filter pills + cobalt fade into #cta. */
export function FaqSection() {
  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState<"All" | "Security" | "SDK & MCP" | "Deployment">("All");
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
      topic: "Security" as const,
      q: "What if a seller takes the money and delivers nothing?",
      a: "Leash flags a dispute for you to review, but a normal x402 payment is final once collected. A seller can refund it through the vault, which gives the task its budget back. For sellers that support pay on delivery, the money waits in escrow and comes back if it is not captured.",
    },
    {
      topic: "Security" as const,
      q: "Does the agent key need Base Sepolia ETH for gas?",
      a: "Not when using the keeper relayer. Agents sign EIP-712 *BySig messages offchain and the relayer submits them onchain, while bumpAgentNonce lets you void unsubmitted signatures instantly.",
    },
    {
      topic: "Security" as const,
      q: "How does Leash stop smurfing (splitting one big drain into tiny calls)?",
      a: "Turn on the hourly cap in Rules. Once spending in the last hour would pass it, the next payment waits for your approval, even if each one is small. It is off by default; the task budget and daily cap always apply.",
    },
    {
      topic: "Deployment" as const,
      q: "Which networks does Leash run on today?",
      a: "Base Sepolia testnet (chain id 84532) with Circle test USDC. The contracts are MIT-licensed and ready to deploy on any EVM L2 supporting EIP-3009 USDC.",
    },
    {
      topic: "SDK & MCP" as const,
      q: "What is leash_simulate and when should an agent call it?",
      a: "leash_simulate probes the seller's 402 quote, checks the seller's risk, and runs eth_call against LeashVault so an agent can verify whether a payment will pass without spending gas or tripping the breaker.",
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
          <h2 className="mt-4 text-balance text-4xl font-normal tracking-[-0.025em] text-white sm:text-5xl">
            Questions,
            <br />
            answered.
          </h2>
          <p className="mt-3 max-w-[30ch] text-sm leading-relaxed text-white/60">
            Search, or browse by topic. Every guarantee is backed by a test.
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
            {(["All", "Security", "SDK & MCP", "Deployment"] as const).map((t) => (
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
                    className="group flex w-full cursor-pointer items-center justify-between gap-4 py-4 text-left text-[15px] font-medium text-white"
                  >
                    <span>{item.q}</span>
                    <span className="flex size-6 shrink-0 items-center justify-center rounded border border-white/15 bg-white/5 text-white/70 transition-colors group-hover:border-white/30 group-hover:bg-white/15 group-hover:text-white">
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
