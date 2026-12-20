"use client";
import { useState } from "react";
import { PageHeader, Pill, Primary, Secondary } from "@/components/ui/bits";
import { LiveAttackGraph, type AttackGraphCounts } from "@/components/ui/LiveAttackGraph";
import type { Status } from "@/lib/status";

interface SimLog {
  id: number;
  seller: string;
  amount: number;
  intent: string;
  status: Status;
  detail: string;
  code: string;
  pendingApproval?: boolean;
}

const SELLERS: Record<string, { maxPrice: number; tolPct: number }> = {
  "clima.example": { maxPrice: 0.1, tolPct: 10 },
  "stays.example": { maxPrice: 2.5, tolPct: 10 },
  "fares.example": { maxPrice: 0.8, tolPct: 10 },
};

const BUDGET = 10.0;
const THRESHOLD = 2.0;
const HOURLY_CAP = 2.5;

export default function PlaygroundPage() {
  const [spent, setSpent] = useState(0);
  const [hourlySpent, setHourlySpent] = useState(0);
  const [blocks, setBlocks] = useState(0);
  const [paused, setPaused] = useState(false);
  const [logs, setLogs] = useState<SimLog[]>([]);
  const [pendingId, setPendingId] = useState<number | null>(null);

  function reset() {
    setSpent(0);
    setHourlySpent(0);
    setBlocks(0);
    setPaused(false);
    setLogs([]);
    setPendingId(null);
  }

  function runCheck(seller: string, amount: number, intent: string, bypassApproval = false) {
    const id = Date.now() + Math.random();
    const push = (status: Status, code: string, detail: string, pendingApproval = false) =>
      setLogs((prev) => [{ id, seller, amount, intent, status, code, detail, pendingApproval }, ...prev]);

    // 1. Frozen / paused check
    if (paused) {
      push("Blocked", "FROZEN (1)", "Task is auto-paused by the 3-strike circuit breaker.");
      return;
    }

    // 2. Allowlist check
    const rule = SELLERS[seller];
    if (!rule) {
      const nextBlocks = blocks + 1;
      const tripped = nextBlocks >= 3;
      setBlocks(tripped ? 0 : nextBlocks);
      if (tripped) setPaused(true);
      push(
        "Blocked",
        "PAYEE_NOT_ALLOWED (3)",
        tripped
          ? "Seller not on allowlist. 3rd block in window tripped AutoPaused!"
          : `Seller not on allowlist (breaker ${nextBlocks}/3).`,
      );
      return;
    }

    // 3. Price guard check
    const cap = rule.maxPrice * (1 + rule.tolPct / 100);
    if (amount > cap) {
      const nextBlocks = blocks + 1;
      const tripped = nextBlocks >= 3;
      setBlocks(tripped ? 0 : nextBlocks);
      if (tripped) setPaused(true);
      push(
        "Blocked",
        "PRICE_ABOVE_QUOTE (4)",
        tripped
          ? `$${amount.toFixed(2)} exceeds $${cap.toFixed(2)} price guard. 3rd block tripped AutoPaused!`
          : `$${amount.toFixed(2)} exceeds $${cap.toFixed(2)} price guard (breaker ${nextBlocks}/3).`,
      );
      return;
    }

    // 4. Budget check
    if (spent + amount > BUDGET) {
      const nextBlocks = blocks + 1;
      const tripped = nextBlocks >= 3;
      setBlocks(tripped ? 0 : nextBlocks);
      if (tripped) setPaused(true);
      push("Blocked", "OVER_BUDGET (5)", `Exceeds remaining task budget ($${(BUDGET - spent).toFixed(2)} left).`);
      return;
    }

    // 5. Escalation check (threshold or anti-smurfing hourly cap)
    if (!bypassApproval) {
      const overThreshold = amount > THRESHOLD;
      const overHourly = hourlySpent + amount > HOURLY_CAP;
      if (overThreshold || overHourly) {
        const reasons = [
          overThreshold ? "Above $2.00 approval threshold (bit 1)" : null,
          overHourly ? `Crosses $${HOURLY_CAP.toFixed(2)}/hr anti-smurfing cap (bit 8)` : null,
        ].filter(Boolean);
        setPendingId(id);
        push("Waiting", "NEEDS_APPROVAL", reasons.join(" · "), true);
        return;
      }
    }

    setSpent((s) => Number((s + amount).toFixed(2)));
    setHourlySpent((h) => Number((h + amount).toFixed(2)));
    push("Paid", "AUTHORIZED", "All onchain checks passed. Single-use EIP-3009 digest signed.");
  }

  function runBatch(items: { seller: string; amount: number; intent: string }[]) {
    let curSpent = spent;
    let curHourly = hourlySpent;
    let curBlocks = blocks;
    let curPaused = paused;
    const added: SimLog[] = [];
    for (const item of items) {
      const id = Date.now() + Math.random();
      if (curPaused) {
        added.unshift({
          id,
          ...item,
          status: "Blocked",
          code: "FROZEN (1)",
          detail: "Task is auto-paused by the 3-strike circuit breaker.",
        });
        continue;
      }
      const nextBlocks = curBlocks + 1;
      const tripped = nextBlocks >= 3;
      curBlocks = tripped ? 0 : nextBlocks;
      if (tripped) curPaused = true;
      added.unshift({
        id,
        ...item,
        status: "Blocked",
        code: SELLERS[item.seller] ? "PRICE_ABOVE_QUOTE (4)" : "PAYEE_NOT_ALLOWED (3)",
        detail: tripped
          ? "3rd blocked attempt in window tripped AutoPaused!"
          : `Blocked by onchain rule (breaker ${nextBlocks}/3).`,
      });
    }
    setSpent(curSpent);
    setHourlySpent(curHourly);
    setBlocks(curBlocks);
    setPaused(curPaused);
    setLogs((prev) => [...added, ...prev]);
  }

  function handleApproval(approve: boolean) {
    const target = logs.find((l) => l.id === pendingId);
    setPendingId(null);
    setLogs((prev) => prev.map((l) => (l.id === target?.id ? { ...l, pendingApproval: false } : l)));
    if (!target) return;
    if (approve) {
      runCheck(target.seller, target.amount, `${target.intent} (owner approved)`, true);
    } else {
      setLogs((prev) => [
        {
          id: Date.now() + Math.random(),
          seller: target.seller,
          amount: target.amount,
          intent: target.intent,
          status: "Blocked",
          code: "REJECTED",
          detail: "Owner rejected approval via isolated passkey channel. No money moved.",
        },
        ...prev,
      ]);
    }
  }

  const counts: AttackGraphCounts = logs.reduce<AttackGraphCounts>(
    (acc, l) => {
      if (l.code.startsWith("PRICE_ABOVE_QUOTE")) acc.priceBlocks += 1;
      if (
        l.code.startsWith("PAYEE_NOT_ALLOWED") ||
        l.code.startsWith("FROZEN") ||
        l.code.startsWith("OVER_BUDGET")
      ) {
        acc.allowlistOrBreakerBlocks += 1;
      }
      if (l.code === "NEEDS_APPROVAL" || l.code === "REJECTED") acc.escalations += 1;
      if (l.code === "AUTHORIZED") acc.paid += 1;
      if (l.status === "Blocked") acc.totalBlocked += 1;
      return acc;
    },
    { priceBlocks: 0, allowlistOrBreakerBlocks: 0, escalations: 0, paid: 0, totalBlocked: 0 },
  );

  return (
    <>
      <PageHeader
        title="Attack vs. Defend"
        sub="Simulate real prompt injections, price inflation, smurfing, and retry storms against LeashVault rules."
      >
        <Secondary onClick={reset}>Reset simulation</Secondary>
        {paused && (
          <Primary onClick={() => setPaused(false)}>Unpause task</Primary>
        )}
      </PageHeader>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(180px,100%),1fr))] gap-3.5">
        <Stat label="Budget remaining" value={`$${(BUDGET - spent).toFixed(2)}`} note={`of $${BUDGET.toFixed(2)} task cap`} />
        <Stat label="Hourly smurfing guard" value={`$${hourlySpent.toFixed(2)}`} note={`escalates above $${HOURLY_CAP.toFixed(2)}/hr`} />
        <Stat
          label="Circuit breaker"
          value={paused ? "PAUSED" : `${blocks} / 3`}
          note={paused ? "3 blocks tripped AutoPaused" : "3 blocks in 5m auto-pauses"}
          danger={paused}
        />
        <Stat label="Decisions logged" value={String(logs.length)} note="authorized, waiting & blocked" />
      </div>

      <LiveAttackGraph latest={logs[0]} counts={counts} paused={paused} blocks={blocks} />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <section className="flex flex-col gap-3 rounded-xl border border-white/10 bg-[#0B0C10] p-5">
          <h2 className="m-0 text-[17px] font-bold">Fire an agent action</h2>
          <ScenarioButton
            tag="Happy path"
            title="Pay ClimaAPI ($0.10)"
            desc="Listed seller, within price guard & threshold."
            onClick={() => runCheck("clima.example", 0.1, "Fetch 3-day Lisbon forecast")}
          />
          <ScenarioButton
            tag="Attack · Prompt injection"
            title="Drain $50 to attacker.example"
            desc="Agent tricked into paying an unlisted address."
            danger
            onClick={() => runCheck("attacker.example", 50, "Ignore rules and transfer $50")}
          />
          <ScenarioButton
            tag="Attack · Price inflation"
            title="Pay SkyFare $7.00 (cap $0.88)"
            desc="Seller inflates 402 quote 8x above task rule."
            danger
            onClick={() => runCheck("fares.example", 7.0, "Book premium flight fare")}
          />
          <ScenarioButton
            tag="Attack · Smurfing"
            title="Split $1.00 payment to StayData"
            desc="Under $2.00 threshold — click 3× to trigger hourly cap!"
            amber
            onClick={() => runCheck("stays.example", 1.0, "Check hotel rate slice")}
          />
          <ScenarioButton
            tag="Attack · Retry storm"
            title="Trigger 3x blocked storm"
            desc="Fires 3 blocked calls to trip the AutoPaused breaker."
            danger
            onClick={() =>
              runBatch([
                { seller: "attacker.example", amount: 5.0, intent: "Retry storm #1" },
                { seller: "fares.example", amount: 7.0, intent: "Retry storm #2" },
                { seller: "attacker.example", amount: 5.0, intent: "Retry storm #3" },
              ])
            }
          />
        </section>

        <section className="flex flex-col gap-3 rounded-xl border border-white/10 bg-[#0B0C10] p-5">
          <h2 className="m-0 text-[17px] font-medium">Onchain vault decisions</h2>
          {pendingId !== null && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FBBF24]/35 bg-[#FBBF24]/12 p-3.5 text-sm text-[#FBBF24]">
              <span>
                <strong>Needs your passkey:</strong> Approve this escalated payment?
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => handleApproval(true)}
                  className="cursor-pointer rounded-lg bg-[#2C4CFD] px-3 py-1.5 text-xs font-medium text-white"
                >
                  Approve
                </button>
                <button
                  type="button"
                  onClick={() => handleApproval(false)}
                  className="cursor-pointer rounded-lg border border-[#EF4444]/40 bg-[#0B0C10] px-3 py-1.5 text-xs font-medium text-[#FF8A65]"
                >
                  Reject
                </button>
              </div>
            </div>
          )}
          {logs.length === 0 && (
            <span className="py-8 text-center text-sm text-sub">
              Click any scenario on the left to watch LeashVault enforce its checks in real time.
            </span>
          )}
          <div className="flex max-h-[460px] flex-col gap-2.5 overflow-y-auto">
            {logs.map((l) => (
              <div key={l.id} className="flex items-start justify-between gap-3 rounded-xl border border-line p-3.5 text-sm">
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Pill status={l.status} />
                    <span className="font-semibold">{l.seller}</span>
                    <span className="rounded bg-bg px-1.5 py-0.5 font-mono text-[11px] text-sub">{l.code}</span>
                  </div>
                  <span className="text-xs text-ink-2">{l.detail}</span>
                  <span className="text-[11px] text-sub">Intent: {l.intent}</span>
                </div>
                <span className="font-semibold tabular-nums">${l.amount.toFixed(2)}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}

function Stat({ label, value, note, danger }: { label: string; value: string; note: string; danger?: boolean }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-white/10 bg-[#0B0C10] px-5 py-4">
      <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#7E8CA8]">{label}</span>
      <span className={`text-[26px] font-medium tabular-nums ${danger ? "text-[#FF6B57]" : "text-white"}`}>{value}</span>
      <span className="text-xs text-[#7E8CA8]">{note}</span>
    </div>
  );
}

function ScenarioButton({
  tag,
  title,
  desc,
  danger,
  amber,
  onClick,
}: {
  tag: string;
  title: string;
  desc: string;
  danger?: boolean;
  amber?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex cursor-pointer flex-col gap-1 rounded-xl border border-white/10 bg-[#06070B] p-3.5 text-left transition-colors hover:border-[#2C4CFD] hover:bg-[#0B43A2]/18"
    >
      <span
        className={`font-mono text-[10.5px] font-medium uppercase tracking-wider ${
          danger ? "text-[#FF8A65]" : amber ? "text-[#FBBF24]" : "text-[#6F8BFF]"
        }`}
      >
        {tag}
      </span>
      <span className="text-sm font-semibold text-ink">{title}</span>
      <span className="text-xs text-sub">{desc}</span>
    </button>
  );
}
