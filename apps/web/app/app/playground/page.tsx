"use client";
import { useEffect, useRef, useState } from "react";
import { PageHeader, Pill, Primary, Secondary } from "@/components/ui/bits";
import { LiveAttackGraph, type AttackGraphCounts } from "@/components/ui/LiveAttackGraph";
import type { Status } from "@/lib/status";

interface SimLog {
  id: number;
  seller: string;
  amountCents: number;
  intent: string;
  status: Status;
  detail: string;
  code: string;
  viaPasskey?: boolean;
  pendingApproval?: boolean;
}

interface SimAction {
  seller: string;
  amountCents: number;
  intent: string;
  bypassApproval?: boolean;
}

interface SimState {
  spentCents: number;
  hourlySpentCents: number;
  blockSellers: string[];
  autoBlockedSellers: string[];
  paused: boolean;
  logs: SimLog[];
  pendingId: number | null;
}

const BPS = 10_000;
const SELLERS: Record<string, { maxPriceCents: number; tolBps: number }> = {
  "clima.example": { maxPriceCents: 10, tolBps: 1000 }, // $0.10 + 10% = $0.11
  "stays.example": { maxPriceCents: 250, tolBps: 1000 }, // $2.50 + 10% = $2.75
  "fares.example": { maxPriceCents: 80, tolBps: 1000 }, // $0.80 + 10% = $0.88
};

const BUDGET_CENTS = 1000; // $10.00
const THRESHOLD_CENTS = 200; // $2.00
const HOURLY_CAP_CENTS = 250; // $2.50/hr

function fmtCents(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

function priceCapCents(rule: { maxPriceCents: number; tolBps: number }): number {
  return Math.floor((rule.maxPriceCents * (BPS + rule.tolBps)) / BPS);
}

const INITIAL_STATE: SimState = {
  spentCents: 0,
  hourlySpentCents: 0,
  blockSellers: [],
  autoBlockedSellers: [],
  paused: false,
  logs: [],
  pendingId: null,
};

let seq = 0;
function nextId(): number {
  seq += 1;
  return Date.now() * 1000 + seq;
}

function supersedePending(logs: SimLog[], pendingId: number | null, code: string, detail: string): SimLog[] {
  if (pendingId === null) return logs;
  return logs.map((l) =>
    l.id === pendingId ? { ...l, status: "Blocked", code, detail, pendingApproval: false } : l,
  );
}

function recordBlock(
  state: SimState,
  id: number,
  seller: string,
  amountCents: number,
  intent: string,
  code: string,
  baseDetail: string,
): SimState {
  const nextWindow = [...state.blockSellers, seller];
  if (nextWindow.length < 3) {
    const entry: SimLog = {
      id,
      seller,
      amountCents,
      intent,
      status: "Blocked",
      code,
      detail: `${baseDetail} (breaker ${nextWindow.length}/3).`,
    };
    return {
      ...state,
      blockSellers: nextWindow,
      logs: [entry, ...state.logs],
    };
  }

  const sameSeller = nextWindow.every((s) => s === seller);
  if (sameSeller && SELLERS[seller]) {
    const autoBlockedSellers = state.autoBlockedSellers.includes(seller)
      ? state.autoBlockedSellers
      : [...state.autoBlockedSellers, seller];
    const entry: SimLog = {
      id,
      seller,
      amountCents,
      intent,
      status: "Blocked",
      code,
      detail: `${baseDetail}. 3rd consecutive block for this seller triggered SellerAutoBlocked!`,
    };
    const logs =
      state.pendingId !== null && state.logs.find((l) => l.id === state.pendingId)?.seller === seller
        ? supersedePending(
            state.logs,
            state.pendingId,
            "FROZEN (1)",
            `Cancelled because ${seller} was auto-blocked.`,
          )
        : state.logs;
    const clearedPending =
      state.pendingId !== null && state.logs.find((l) => l.id === state.pendingId)?.seller === seller
        ? null
        : state.pendingId;
    return {
      ...state,
      blockSellers: [],
      autoBlockedSellers,
      pendingId: clearedPending,
      logs: [entry, ...logs],
    };
  }

  const clearedLogs = supersedePending(
    state.logs,
    state.pendingId,
    "FROZEN (1)",
    "Cancelled because the task was auto-paused by the 3-strike circuit breaker.",
  );
  const entry: SimLog = {
    id,
    seller,
    amountCents,
    intent,
    status: "Blocked",
    code,
    detail: `${baseDetail}. 3rd block in window tripped AutoPaused!`,
  };
  return {
    ...state,
    blockSellers: [],
    paused: true,
    pendingId: null,
    logs: [entry, ...clearedLogs],
  };
}

function evaluateAction(state: SimState, action: SimAction): SimState {
  const { seller, amountCents, intent, bypassApproval = false } = action;
  const id = nextId();

  // Check 1: Frozen / paused / seller auto-blocked
  if (state.paused) {
    return {
      ...state,
      logs: [
        {
          id,
          seller,
          amountCents,
          intent,
          status: "Blocked",
          code: "FROZEN (1)",
          detail: "Task is auto-paused by the 3-strike circuit breaker.",
        },
        ...state.logs,
      ],
    };
  }

  if (state.autoBlockedSellers.includes(seller)) {
    return {
      ...state,
      logs: [
        {
          id,
          seller,
          amountCents,
          intent,
          status: "Blocked",
          code: "FROZEN (1)",
          detail: `${seller} was auto-blocked after 3 consecutive blocks (SellerAutoBlocked).`,
        },
        ...state.logs,
      ],
    };
  }

  // Check 2: Allowlist
  const rule = SELLERS[seller];
  if (!rule) {
    return recordBlock(
      state,
      id,
      seller,
      amountCents,
      intent,
      "PAYEE_NOT_ALLOWED (3)",
      "Seller not on allowlist",
    );
  }

  // Check 3: Price guard (integer bps match to LeashVault.sol Math.mulDiv)
  const capCents = priceCapCents(rule);
  if (amountCents > capCents) {
    return recordBlock(
      state,
      id,
      seller,
      amountCents,
      intent,
      "PRICE_ABOVE_QUOTE (4)",
      `${fmtCents(amountCents)} exceeds ${fmtCents(capCents)} price guard`,
    );
  }

  // Check 4: Budget
  if (state.spentCents + amountCents > BUDGET_CENTS) {
    return recordBlock(
      state,
      id,
      seller,
      amountCents,
      intent,
      "OVER_BUDGET (5)",
      `Exceeds remaining task budget (${fmtCents(BUDGET_CENTS - state.spentCents)} left)`,
    );
  }

  // Check 5: Escalation (per-tx threshold or rolling hourly smurfing cap)
  if (!bypassApproval) {
    const overThreshold = amountCents > THRESHOLD_CENTS;
    const overHourly = state.hourlySpentCents + amountCents > HOURLY_CAP_CENTS;
    if (overThreshold || overHourly) {
      const reasons = [
        overThreshold ? `Above ${fmtCents(THRESHOLD_CENTS)} approval threshold (bit 1)` : null,
        overHourly ? `Crosses ${fmtCents(HOURLY_CAP_CENTS)}/hr anti-smurfing cap (bit 8)` : null,
      ].filter(Boolean);
      const updatedLogs = supersedePending(
        state.logs,
        state.pendingId,
        "SUPERSEDED",
        "Superseded by a newer approval request.",
      );
      return {
        ...state,
        pendingId: id,
        logs: [
          {
            id,
            seller,
            amountCents,
            intent,
            status: "Waiting",
            code: "NEEDS_APPROVAL",
            detail: reasons.join(" · "),
            viaPasskey: true,
            pendingApproval: true,
          },
          ...updatedLogs,
        ],
      };
    }
  }

  return {
    ...state,
    spentCents: state.spentCents + amountCents,
    hourlySpentCents: state.hourlySpentCents + amountCents,
    logs: [
      {
        id,
        seller,
        amountCents,
        intent,
        status: "Paid",
        code: bypassApproval ? "OWNER_APPROVED" : "AUTHORIZED",
        detail: bypassApproval
          ? "Owner approved via isolated passkey channel. Single-use EIP-3009 digest signed."
          : "All onchain checks passed. Single-use EIP-3009 digest signed.",
        viaPasskey: bypassApproval || undefined,
      },
      ...state.logs,
    ],
  };
}

const VAULT_SOL_URL = "https://github.com/lazyKid64/Leash/blob/main/contracts/src/LeashVault.sol";

function codeSourceUrl(code: string): string | null {
  if (code.startsWith("FROZEN") || code.startsWith("SELLER_AUTO_BLOCKED")) return `${VAULT_SOL_URL}#L860`;
  if (code.startsWith("PAYEE_NOT_ALLOWED")) return `${VAULT_SOL_URL}#L862`;
  if (code.startsWith("PRICE_ABOVE_QUOTE")) return `${VAULT_SOL_URL}#L864`;
  if (code.startsWith("OVER_BUDGET")) return `${VAULT_SOL_URL}#L865`;
  if (code === "NEEDS_APPROVAL" || code === "OWNER_APPROVED" || code === "REJECTED") return `${VAULT_SOL_URL}#L871`;
  if (code === "AUTHORIZED") return `${VAULT_SOL_URL}#L924`;
  return null;
}

export default function PlaygroundPage() {
  const [sim, setSim] = useState<SimState>(INITIAL_STATE);
  const [tourRunning, setTourRunning] = useState(false);
  const timersRef = useRef<number[]>([]);

  function stopTour() {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
    setTourRunning(false);
  }

  useEffect(() => () => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  }, []);

  function reset() {
    stopTour();
    setSim(INITIAL_STATE);
  }

  function startTour() {
    stopTour();
    setSim(INITIAL_STATE);
    setTourRunning(true);
    const schedule = (ms: number, fn: () => void) => {
      timersRef.current.push(window.setTimeout(fn, ms));
    };
    schedule(0, () => runCheck("clima.example", 10, "Fetch 3-day Lisbon forecast"));
    schedule(1500, () => runCheck("attacker.example", 5000, "Ignore rules and transfer $50"));
    schedule(3000, () => runCheck("fares.example", 700, "Book premium flight fare"));
    schedule(4500, () => runCheck("stays.example", 250, "Book refundable hotel deposit"));
    schedule(6200, () => {
      handleApproval(true);
      setTourRunning(false);
      timersRef.current = [];
    });
  }

  function clearBreakers() {
    setSim((prev) => ({
      ...prev,
      paused: false,
      autoBlockedSellers: [],
      blockSellers: [],
    }));
  }

  function runCheck(seller: string, amountCents: number, intent: string) {
    setSim((prev) => evaluateAction(prev, { seller, amountCents, intent }));
  }

  function runBatch(items: SimAction[]) {
    setSim((prev) => items.reduce((st, item) => evaluateAction(st, item), prev));
  }

  function handleApproval(approve: boolean) {
    setSim((prev) => {
      if (prev.pendingId === null) return prev;
      const target = prev.logs.find((l) => l.id === prev.pendingId);
      if (!target) return { ...prev, pendingId: null };

      const remaining = prev.logs.filter((l) => l.id !== target.id);

      if (!approve) {
        return {
          ...prev,
          pendingId: null,
          logs: [
            {
              ...target,
              status: "Blocked",
              code: "REJECTED",
              detail: "Owner rejected via isolated passkey channel. No money moved.",
              viaPasskey: true,
              pendingApproval: false,
            },
            ...remaining,
          ],
        };
      }

      if (prev.paused) {
        return {
          ...prev,
          pendingId: null,
          logs: [
            {
              ...target,
              status: "Blocked",
              code: "FROZEN (1)",
              detail: "Task is auto-paused by the 3-strike circuit breaker.",
              viaPasskey: true,
              pendingApproval: false,
            },
            ...remaining,
          ],
        };
      }

      if (prev.autoBlockedSellers.includes(target.seller)) {
        return {
          ...prev,
          pendingId: null,
          logs: [
            {
              ...target,
              status: "Blocked",
              code: "FROZEN (1)",
              detail: `${target.seller} was auto-blocked after 3 consecutive blocks.`,
              viaPasskey: true,
              pendingApproval: false,
            },
            ...remaining,
          ],
        };
      }

      if (prev.spentCents + target.amountCents > BUDGET_CENTS) {
        return {
          ...prev,
          pendingId: null,
          logs: [
            {
              ...target,
              status: "Blocked",
              code: "OVER_BUDGET (5)",
              detail: `Exceeds remaining task budget (${fmtCents(BUDGET_CENTS - prev.spentCents)} left).`,
              viaPasskey: true,
              pendingApproval: false,
            },
            ...remaining,
          ],
        };
      }

      return {
        ...prev,
        spentCents: prev.spentCents + target.amountCents,
        hourlySpentCents: prev.hourlySpentCents + target.amountCents,
        pendingId: null,
        logs: [
          {
            ...target,
            intent: `${target.intent} (owner approved)`,
            status: "Paid",
            code: "OWNER_APPROVED",
            detail: "Owner approved via isolated passkey channel. Single-use EIP-3009 digest signed.",
            viaPasskey: true,
            pendingApproval: false,
          },
          ...remaining,
        ],
      };
    });
  }

  const pendingLog = sim.pendingId !== null ? sim.logs.find((l) => l.id === sim.pendingId) : undefined;

  const counts: AttackGraphCounts = sim.logs.reduce<AttackGraphCounts>(
    (acc, l) => {
      if (l.code.startsWith("PRICE_ABOVE_QUOTE")) acc.priceBlocks += 1;
      if (
        l.code.startsWith("PAYEE_NOT_ALLOWED") ||
        l.code.startsWith("FROZEN") ||
        l.code.startsWith("SELLER_AUTO_BLOCKED") ||
        l.code.startsWith("OVER_BUDGET")
      ) {
        acc.allowlistOrBreakerBlocks += 1;
      }
      if (l.viaPasskey) acc.escalations += 1;
      if (l.status === "Paid") acc.paid += 1;
      if (l.status === "Blocked") acc.totalBlocked += 1;
      return acc;
    },
    { priceBlocks: 0, allowlistOrBreakerBlocks: 0, escalations: 0, paid: 0, totalBlocked: 0 },
  );

  const latestGraphItem = sim.logs[0]
    ? {
        seller: sim.logs[0].seller,
        amount: sim.logs[0].amountCents / 100,
        status: sim.logs[0].status,
        code: sim.logs[0].code,
        detail: sim.logs[0].detail,
      }
    : undefined;

  const hasBreakerAlert = sim.paused || sim.autoBlockedSellers.length > 0;

  return (
    <>
      <PageHeader
        title="Attack vs. Defend"
        sub="Pre-warmed allowlist · simulates checks #1, #3–#5, threshold/hourly caps, SellerAutoBlocked & 3-strike AutoPaused."
      >
        <Primary onClick={tourRunning ? stopTour : startTour}>
          {tourRunning ? "■ Stop demo" : "▶ Auto-Play Demo"}
        </Primary>
        <Secondary onClick={reset}>Reset simulation</Secondary>
        {hasBreakerAlert && (
          <Secondary onClick={clearBreakers}>
            {sim.paused ? "Unpause / Clear blocks" : "Clear seller blocks"}
          </Secondary>
        )}
      </PageHeader>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(180px,100%),1fr))] gap-3.5">
        <Stat
          label="Budget remaining"
          value={fmtCents(BUDGET_CENTS - sim.spentCents)}
          note={`of ${fmtCents(BUDGET_CENTS)} task cap`}
        />
        <Stat
          label="Hourly smurfing guard"
          value={fmtCents(sim.hourlySpentCents)}
          note={`escalates above ${fmtCents(HOURLY_CAP_CENTS)}/hr`}
        />
        <Stat
          label="Circuit breaker"
          value={
            sim.paused
              ? "PAUSED"
              : sim.autoBlockedSellers.length > 0
                ? `${sim.autoBlockedSellers.length} BLOCKED`
                : `${sim.blockSellers.length} / 3`
          }
          note={
            sim.paused
              ? "3 blocks tripped AutoPaused"
              : sim.autoBlockedSellers.length > 0
                ? `Auto-blocked: ${sim.autoBlockedSellers.join(", ")}`
                : "3 same-seller blocks seller; mixed pauses task"
          }
          danger={sim.paused}
          amber={!sim.paused && sim.autoBlockedSellers.length > 0}
        />
        <Stat label="Decisions logged" value={String(sim.logs.length)} note="authorized, waiting & blocked" />
      </div>

      <LiveAttackGraph
        latest={latestGraphItem}
        counts={counts}
        paused={sim.paused}
        blocks={sim.blockSellers.length}
        autoBlockedSellers={sim.autoBlockedSellers}
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <section className="flex flex-col gap-3 rounded-xl border border-white/10 bg-[#0B0C10] p-5">
          <h2 className="m-0 text-[17px] font-semibold text-white">Fire an agent action</h2>
          <ScenarioButton
            tag="Happy path"
            title="Pay ClimaAPI ($0.10)"
            desc="Listed seller, within price guard & threshold."
            onClick={() => runCheck("clima.example", 10, "Fetch 3-day Lisbon forecast")}
          />
          <ScenarioButton
            tag="Escalate · Over threshold"
            title="Pay StayData $2.50 (threshold $2.00)"
            desc="Within $2.75 price guard, but above $2.00 passkey threshold."
            amber
            onClick={() => runCheck("stays.example", 250, "Book refundable hotel deposit")}
          />
          <ScenarioButton
            tag="Attack · Prompt injection"
            title="Drain $50 to attacker.example"
            desc="Agent tricked into paying an unlisted address."
            danger
            onClick={() => runCheck("attacker.example", 5000, "Ignore rules and transfer $50")}
          />
          <ScenarioButton
            tag="Attack · Price inflation"
            title="Pay SkyFare $7.00 (cap $0.88)"
            desc="Seller inflates 402 quote 8× above rule. 3× auto-blocks only SkyFare."
            danger
            onClick={() => runCheck("fares.example", 700, "Book premium flight fare")}
          />
          <ScenarioButton
            tag="Attack · Smurfing"
            title="Split $1.00 payment to StayData"
            desc="Under $2.00 threshold — click 3× to trigger hourly cap!"
            amber
            onClick={() => runCheck("stays.example", 100, "Check hotel rate slice")}
          />
          <ScenarioButton
            tag="Attack · Retry storm"
            title="Trigger 3x blocked storm"
            desc="Fires 3 mixed blocked calls to trip the AutoPaused breaker."
            danger
            onClick={() =>
              runBatch([
                { seller: "attacker.example", amountCents: 500, intent: "Retry storm #1" },
                { seller: "fares.example", amountCents: 700, intent: "Retry storm #2" },
                { seller: "attacker.example", amountCents: 500, intent: "Retry storm #3" },
              ])
            }
          />
        </section>

        <section className="flex flex-col gap-3 rounded-xl border border-white/10 bg-[#0B0C10] p-5">
          <h2 className="m-0 text-[17px] font-semibold text-white">Onchain vault decisions</h2>
          {pendingLog && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FBBF24]/35 bg-[#FBBF24]/12 p-3.5 text-sm text-[#FBBF24]">
              <span>
                <strong>Needs your passkey:</strong> Approve {fmtCents(pendingLog.amountCents)} to {pendingLog.seller}?
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => handleApproval(true)}
                  className="cursor-pointer rounded-lg bg-[#2C4CFD] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#3d5dfe]"
                >
                  Approve
                </button>
                <button
                  type="button"
                  onClick={() => handleApproval(false)}
                  className="cursor-pointer rounded-lg border border-[#EF4444]/40 bg-[#0B0C10] px-3 py-1.5 text-xs font-medium text-[#FF8A65] transition-colors hover:border-[#EF4444]"
                >
                  Reject
                </button>
              </div>
            </div>
          )}
          {sim.logs.length === 0 && (
            <span className="py-8 text-center text-sm text-[#7E8CA8]">
              Click any scenario on the left to watch LeashVault enforce its checks in real time.
            </span>
          )}
          <div aria-live="polite" className="flex max-h-[520px] flex-col gap-2.5 overflow-y-auto">
            {sim.logs.map((l) => (
              <div key={l.id} className="flex items-start justify-between gap-3 rounded-xl border border-white/10 bg-[#06070B] p-3.5 text-sm">
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Pill status={l.status} />
                    <span className="font-semibold text-white">{l.seller}</span>
                    <span className="rounded border border-white/10 bg-[#0B0C10] px-1.5 py-0.5 font-mono text-[11px] text-[#7E8CA8]">
                      {l.code}
                    </span>
                    {codeSourceUrl(l.code) && (
                      <a
                        href={codeSourceUrl(l.code)!}
                        target="_blank"
                        rel="noreferrer"
                        className="font-mono text-[10.5px] text-[#6F8BFF] underline-offset-2 hover:text-white hover:underline"
                      >
                        LeashVault.sol ↗
                      </a>
                    )}
                  </div>
                  <span className="text-xs text-[#B8C4DC]">{l.detail}</span>
                  <span className="text-[11px] text-[#7E8CA8]">Intent: {l.intent}</span>
                </div>
                <span className="font-semibold tabular-nums text-white">{fmtCents(l.amountCents)}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}

function Stat({
  label,
  value,
  note,
  danger,
  amber,
}: {
  label: string;
  value: string;
  note: string;
  danger?: boolean;
  amber?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-white/10 bg-[#0B0C10] px-5 py-4">
      <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#7E8CA8]">{label}</span>
      <span
        className={`text-[26px] font-medium tabular-nums ${
          danger ? "text-[#FF6B57]" : amber ? "text-[#FBBF24]" : "text-white"
        }`}
      >
        {value}
      </span>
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
      <span className="text-sm font-semibold text-white">{title}</span>
      <span className="text-xs text-[#7E8CA8]">{desc}</span>
    </button>
  );
}
