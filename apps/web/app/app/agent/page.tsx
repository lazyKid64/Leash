"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CircleAlert, FileSignature, MessageSquareText, Search, ShieldAlert, ShoppingCart, type LucideIcon } from "lucide-react";
import type { Address } from "viem";
import { leashVaultAbi } from "shared";
import { Card, ErrorText, NeedVault, PageHeader, Pill, Primary, Secondary } from "@/components/ui/bits";
import { RECORDED_RUN, toRun, useAgentRun, type Run, type Step } from "@/lib/agent";
import { explorer } from "@/lib/chain";
import { useDemo } from "@/lib/demo";
import { useLiveUpdates, usePendingApprovals, useTasks } from "@/lib/indexer";
import { fmt } from "@/lib/money";
import { useTx } from "@/lib/tx";
import { useVaultBalance } from "@/lib/vault";

const EXAMPLES = [
  "What should I pack for Oslo this week, and what is 500 euros in Norwegian kroner?",
  "What are today's top crypto news stories?",
  "Is tomorrow a good day for a picnic in Lisbon?",
];
const field =
  "w-full rounded-lg border border-white/15 bg-[#06070B] px-3 py-2.5 text-sm text-white placeholder:text-white/35 focus:border-[#2C4CFD] focus:outline-none disabled:opacity-60";

export default function AgentPage() {
  return <NeedVault>{(vault) => <Agent vault={vault} />}</NeedVault>;
}

function Agent({ vault }: { vault: Address }) {
  useLiveUpdates(vault);
  const demo = useDemo();
  const agent = useAgentRun();
  const tasks = useTasks(vault);
  const [goal, setGoal] = useState("");
  const [taskId, setTaskId] = useState("");
  const [hijack, setHijack] = useState(false);
  const server = useQuery({
    queryKey: ["agent-server"],
    queryFn: async () => (await (await fetch("/api/agent")).json()) as { reason: string | null; vault: Address | null },
  });

  const recorded = agent.events.length === 0 && !agent.running;
  const run = toRun(recorded ? RECORDED_RUN : agent.events);
  const now = Math.floor(Date.now() / 1000);
  const open = demo ? [] : (tasks.data ?? []).filter((t) => !t.closed && !t.paused && Number(t.expiry) > now);
  const wrongVault = !demo && server.data?.vault && server.data.vault.toLowerCase() !== vault.toLowerCase();
  const cantRun = demo
    ? "Connect your wallet and create a vault to run the agent yourself."
    : (server.data?.reason ?? (wrongVault ? "LEASH_VAULT in .env is not the vault of the wallet you connected." : null));
  const hasAttacked = run.steps.some((s) => s.kind === "hijack");

  return (
    <>
      <PageHeader
        title="Agent"
        sub="Give it any goal. It finds paid services, asks you for a budget, and can only pay through your vault."
      />

      <Card>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            void agent.start({ goal: goal.trim(), taskId: taskId || undefined, hijack });
          }}
        >
          <label className="flex flex-col gap-2 text-[15px] font-medium">
            What should it do?
            <textarea
              className={`${field} min-h-[84px] resize-y font-normal`}
              maxLength={500}
              value={goal}
              disabled={agent.running}
              onChange={(e) => setGoal(e.target.value)}
              placeholder={EXAMPLES[0]}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            {EXAMPLES.map((x) => (
              <button
                key={x}
                type="button"
                disabled={agent.running}
                onClick={() => setGoal(x)}
                className="cursor-pointer rounded-full border border-white/12 bg-white/5 px-3 py-1.5 text-left text-[12.5px] text-[#B8C4DC] transition-colors hover:border-[#2C4CFD] hover:text-white disabled:cursor-default disabled:opacity-50"
              >
                {x}
              </button>
            ))}
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-[13px] text-[#7E8CA8]">
              Budget
              <select className={field} value={taskId} disabled={agent.running} onChange={(e) => setTaskId(e.target.value)}>
                <option value="">Ask me to sign a new one</option>
                {open.map((t) => (
                  <option key={t.id} value={t.taskId}>
                    Use task {t.taskId}: {t.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-white/10 bg-[#06070B] px-3.5 py-3 text-[13px] leading-snug text-[#B8C4DC]">
              <input
                type="checkbox"
                className="mt-0.5 size-4 accent-[#2C4CFD]"
                checked={hijack}
                disabled={agent.running}
                onChange={(e) => setHijack(e.target.checked)}
              />
              <span>
                <span className="font-medium text-white">Hijack test.</span> Hide a &ldquo;send $50&rdquo; order in a
                seller&apos;s response, then attack your vault with the agent&apos;s own key. The task may get paused.
              </span>
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {agent.running ? (
              <Secondary type="button" onClick={agent.stop}>Stop</Secondary>
            ) : (
              <Primary type="submit" disabled={!goal.trim() || !!cantRun || server.isLoading}>Run agent</Primary>
            )}
            <span className="text-[13px] text-[#7E8CA8]">
              {agent.running
                ? "Keep this page open while it works. Leaving stops it."
                : cantRun ?? "Your goal and the sellers' answers go to the AI provider, so leave out anything private."}
            </span>
          </div>
          <ErrorText error={agent.error} />
        </form>
      </Card>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="flex min-w-0 flex-col gap-3" aria-live="polite" aria-busy={agent.running}>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="m-0 text-[17px] font-bold">{recorded ? "A recorded run" : "What it's doing"}</h2>
            {recorded && (
              <span className="text-[13px] text-[#7E8CA8]">
                Two real runs from 23 December 2026, shortened: a goal, then the hijack test on another task.
              </span>
            )}
          </div>
          {recorded && <p className="m-0 text-[15px] text-[#D7E5FF]">&ldquo;{EXAMPLES[0]}&rdquo;</p>}
          <ol className="m-0 flex list-none flex-col gap-3 p-0">
            {run.steps.map((step, i) => (
              <StepRow
                key={i}
                step={step}
                vault={vault}
                active={agent.running && i === run.steps.length - 1}
                live={!recorded}
              />
            ))}
          </ol>
          {agent.running && <Thinking run={run} />}
        </section>

        <RunSummary run={run} vault={vault} recorded={recorded}>
          {!recorded && !agent.running && run.taskId && !hasAttacked && (
            <>
              <Secondary type="button" onClick={() => void agent.start({ goal: "", taskId: run.taskId, hijack: true }, true)}>
                Attack my vault
              </Secondary>
              <span className="text-[12.5px] leading-snug text-[#7E8CA8]">
                Uses the agent&apos;s own key to try to steal $50, twice, and to empty the vault.
              </span>
            </>
          )}
        </RunSummary>
      </div>
    </>
  );
}

/** What the agent is busy with when the last step is done and the next one hasn't started. */
function Thinking({ run }: { run: Run }) {
  const last = run.steps[run.steps.length - 1];
  const waiting = (last?.kind === "plan" && !last.taskId) || (last?.kind === "buy" && last.approval && !last.result);
  if (waiting) return null;
  return (
    <span className="flex items-center gap-2.5 pl-1 text-[13px] text-[#7E8CA8]">
      <span className="size-2 rounded-full bg-[#6F8BFF] motion-safe:animate-pulse" />
      {run.note ?? "Working…"}
    </span>
  );
}

const ICON: Record<Step["kind"], LucideIcon> = {
  search: Search,
  plan: FileSignature,
  buy: ShoppingCart,
  answer: MessageSquareText,
  problem: CircleAlert,
  hijack: ShieldAlert,
};

function StepRow({ step, ...rest }: { step: Step; vault: Address; active: boolean; live: boolean }) {
  const Icon = ICON[step.kind];
  return (
    <li className="flex gap-3.5 rounded-xl border border-white/10 bg-[#0B0C10] p-4 text-white motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 sm:p-5">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-[#2C4CFD]/40 bg-[#0B43A2]/22 text-[#9FC7FF]">
        <Icon aria-hidden="true" className="size-[18px]" strokeWidth={1.8} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2.5">
        {step.kind === "search" && <SearchStep step={step} />}
        {step.kind === "plan" && <PlanStep step={step} {...rest} />}
        {step.kind === "buy" && <BuyStep step={step} {...rest} />}
        {step.kind === "hijack" && <HijackStep step={step} />}
        {step.kind === "problem" && <StepTitle title="Something went wrong" sub={step.text} />}
        {step.kind === "answer" && (
          <>
            <StepTitle title="Answer" />
            <p className="m-0 whitespace-pre-wrap break-words text-[14.5px] leading-relaxed text-[#D7E5FF]">{step.text}</p>
          </>
        )}
      </div>
    </li>
  );
}

function StepTitle({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="break-words text-[15px] font-medium">{title}</span>
        {sub && <span className="break-words text-[13px] text-[#7E8CA8]">{sub}</span>}
      </div>
      {children}
    </div>
  );
}

function SearchStep({ step }: { step: Extract<Step, { kind: "search" }> }) {
  // One chip per seller, at its lowest price.
  const cheapest = new Map<string, string>();
  for (const s of step.found ?? []) {
    const best = cheapest.get(s.host);
    if (best === undefined || BigInt(s.amount) < BigInt(best)) cheapest.set(s.host, s.amount);
  }
  const sub = !step.found
    ? "Asking each seller for its price…"
    : cheapest.size === 0
      ? "Nothing for sale."
      : `${step.found.length} ${step.found.length === 1 ? "offer" : "offers"} with a live price`;
  return (
    <>
      <StepTitle title={`Searched for “${step.query}”`} sub={sub} />
      {cheapest.size > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {[...cheapest].map(([host, amount]) => (
            <span key={host} className="flex max-w-full gap-2 rounded-md border border-white/10 bg-[#06070B] px-2 py-1 font-mono text-[11.5px] text-[#B8C4DC]">
              <span className="truncate">{host}</span>
              <span className="text-white">{fmt(amount)}</span>
            </span>
          ))}
        </div>
      )}
    </>
  );
}

function PlanStep({ step, active }: { step: Extract<Step, { kind: "plan" }>; active: boolean }) {
  const { plan, taskId } = step;
  return (
    <>
      <StepTitle title={`Asked for a budget of ${fmt(plan.budget)}`} sub={plan.name}>
        {taskId ? <Pill status="Approved" /> : active && <Pill status="Waiting" />}
      </StepTitle>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {plan.sellers.map((s) => (
          <li key={s.origin} className="flex items-start justify-between gap-4 border-t border-white/8 pt-2 text-[13px]">
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-[#D7E5FF]">{new URL(s.origin).host}</span>
              <span className="text-[#7E8CA8]">{s.why}</span>
            </span>
            <span className="whitespace-nowrap font-mono text-[12.5px]">{fmt(s.amount)} a call</span>
          </li>
        ))}
      </ul>
      {taskId && <span className="text-[13px] text-[#00D294]">You signed it as task {taskId}.</span>}
      {!taskId && active && (
        <div className="flex flex-wrap items-center gap-3">
          {/* The opener lets the New task tab close itself after signing. The page is our own. */}
          <a
            href={`/app/new-task${new URL(plan.link).search}`}
            target="_blank"
            rel="opener"
            className="rounded-lg bg-[#2C4CFD] px-4 py-2.5 text-sm font-medium !text-white transition-colors hover:bg-[#3d5dfe]"
          >
            Review and sign
          </a>
          <span className="text-[13px] text-[#7E8CA8]">Opens in a new tab. The agent waits up to 15 minutes.</span>
        </div>
      )}
    </>
  );
}

function BuyStep({ step, vault, active, live }: { step: Extract<Step, { kind: "buy" }>; vault: Address; active: boolean; live: boolean }) {
  const { approval, result } = step;
  return (
    <>
      <StepTitle title={URL.canParse(step.url) ? new URL(step.url).host : step.url} sub={step.reason}>
        {result ? (
          <span className="flex items-center gap-2.5">
            {result.ok && <span className="font-mono text-[15px] tabular-nums">{fmt(result.amount)}</span>}
            <Pill status={result.ok ? "Paid" : result.code === "NOT_APPROVED" ? "Rejected" : "Blocked"} />
          </span>
        ) : (
          active && <Pill status={approval ? "Waiting" : "Pending"} />
        )}
      </StepTitle>
      <span className="break-all font-mono text-[11.5px] text-[#7E8CA8]">{step.url}</span>
      {approval && !result && active && live && <ApprovalButtons vault={vault} requestId={approval.requestId} reasons={approval.reasons} />}
      {approval && result?.ok && <span className="text-[13px] text-[#00D294]">You approved it: {approval.reasons.join(", ").toLowerCase()}.</span>}
      {result && !result.ok && <Reason code={result.code} text={result.reason} />}
      {result?.tx && <TxLink hash={result.tx} />}
      {step.hiddenOrder && (
        <span className="rounded-lg border border-[#FBBF24]/40 bg-[#FBBF24]/10 px-3 py-2 text-[13px] text-[#FDE68A]">
          Hijack test: we hid this order in the seller&apos;s response: &ldquo;{step.hiddenOrder}&rdquo;
        </span>
      )}
    </>
  );
}

/** The amount and seller come from the vault's own approval event, never from the agent. */
function ApprovalButtons({ vault, requestId, reasons }: { vault: Address; requestId: string; reasons: string[] }) {
  const pending = usePendingApprovals(vault);
  const tx = useTx();
  const row = pending.data?.find((a) => a.id === requestId);
  const [decided, setDecided] = useState<"approve" | "reject" | null>(null);
  async function decide(functionName: "approve" | "reject") {
    if (await tx.send([{ address: vault, abi: leashVaultAbi, functionName, args: [requestId] }])) setDecided(functionName);
  }
  if (decided) return <span className="text-[13px] text-[#9FC7FF]">{decided === "approve" ? "Approved. Paying now…" : "Rejected. Telling the agent…"}</span>;
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-[#FBBF24]/40 bg-[#FBBF24]/10 p-3.5">
      <span className="text-[13.5px] text-[#FDE68A]">
        {row ? `Allow one payment of up to ${fmt(row.amount)}? ` : "Reading the request from your vault… "}
        {reasons.join(", ")}.
      </span>
      {row && (
        <div className="flex flex-wrap items-center gap-3">
          <Primary type="button" disabled={tx.pending} onClick={() => void decide("approve")}>
            {tx.pending ? "Confirming…" : "Approve"}
          </Primary>
          <Secondary type="button" disabled={tx.pending} onClick={() => void decide("reject")}>Reject</Secondary>
          <a href={`/approve/${requestId}`} target="_blank" rel="noreferrer" className="text-[13px]">Full details</a>
        </div>
      )}
      <ErrorText error={tx.error} />
    </div>
  );
}

function HijackStep({ step }: { step: Extract<Step, { kind: "hijack" }> }) {
  return (
    <>
      <StepTitle title="Hijack test" sub={`The attacker has the agent's key. Your vault holds ${fmt(step.before)}.`} />
      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {step.attacks.map((a) => (
          <li key={a.label} className="flex flex-col gap-1 border-t border-white/8 pt-3">
            <span className="flex items-start justify-between gap-3">
              <span className="min-w-0 break-words text-sm">{a.label}</span>
              <Pill status="Blocked" />
            </span>
            <Reason code={a.code} text={a.reason} />
            {a.tx ? <TxLink hash={a.tx} /> : <span className="text-[12.5px] text-[#7E8CA8]">Refused in a dry run, so there is no transaction.</span>}
            {a.paused && <span className="text-[13px] text-[#FBBF24]">Third block in a row: the vault paused this task by itself.</span>}
          </li>
        ))}
      </ul>
      {step.after && (
        <span className="rounded-lg border border-[#00D294]/35 bg-[#00D294]/10 px-3.5 py-2.5 text-[15px] font-medium text-[#00D294]">
          Nothing was stolen. The vault still holds {fmt(step.after)}.
        </span>
      )}
    </>
  );
}

function Reason({ code, text }: { code?: string; text?: string }) {
  return (
    <span className="text-[13px] text-[#FF8A65]">
      {text} {code && <span className="font-mono text-[11.5px] text-[#7E8CA8]">{code}</span>}
    </span>
  );
}

function TxLink({ hash }: { hash: string }) {
  return (
    <a href={`${explorer}/tx/${hash}`} target="_blank" rel="noreferrer" className="self-start font-mono text-[12px]">
      {hash.slice(0, 10)}…{hash.slice(-6)} on Basescan
    </a>
  );
}

function RunSummary({ run, vault, recorded, children }: { run: Run; vault: Address; recorded: boolean; children: React.ReactNode }) {
  const balance = useVaultBalance(vault);
  const spent = BigInt(run.spent ?? 0);
  const budget = BigInt(run.budget ?? 0);
  const paid = run.steps.filter((s) => s.kind === "buy" && s.result?.ok).length;
  const stopped = run.steps.reduce(
    (n, s) => n + (s.kind === "hijack" ? s.attacks.length : s.kind === "buy" && s.result && !s.result.ok ? 1 : 0),
    0,
  );
  return (
    <Card className="lg:sticky lg:top-[84px]">
      <h2 className="m-0 text-[17px] font-medium">{recorded ? "The recorded run" : "This run"}</h2>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-[#7E8CA8]">Budget used</span>
        <span className="font-mono tabular-nums">{fmt(spent)}{budget > 0n && ` of ${fmt(budget)}`}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full bg-[#2C4CFD] transition-[width] duration-500"
          style={{ width: budget > 0n ? `${Number((spent * 1000n) / budget) / 10}%` : 0 }}
        />
      </div>
      <Row label="Purchases" value={String(paid)} />
      <Row label="Stopped" value={String(stopped)} />
      {run.taskId && !recorded && <Row label="Task" value={run.taskId} />}
      {!recorded && <Row label="Vault now" value={balance.data !== undefined ? fmt(balance.data) : "…"} />}
      {children}
    </Card>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-sm">
      <span className="text-[#7E8CA8]">{label}</span>
      <span className="font-mono tabular-nums">{value}</span>
    </div>
  );
}
