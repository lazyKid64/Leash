"use client";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CircleAlert, FileSignature, Search, ShieldAlert, ShoppingCart, type LucideIcon } from "lucide-react";
import type { Address } from "viem";
import { leashVaultAbi } from "shared";
import { AgentLeash } from "@/components/AgentLeash";
import { Card, ErrorText, NeedVault, Pill, Primary, Secondary } from "@/components/ui/bits";
import { RECORDED_RUN, toRun, toScene, useAgentRun, type Run, type Scene, type Step } from "@/lib/agent";
import { explorer } from "@/lib/chain";
import { useDemo } from "@/lib/demo";
import { useLiveUpdates, usePendingApprovals, useTasks } from "@/lib/indexer";
import { fmt } from "@/lib/money";
import { useTx } from "@/lib/tx";
import { useVaultBalance } from "@/lib/vault";

const EXAMPLES = [
  ["Pack for Oslo", "What should I pack for Oslo this week, and what is 500 euros in Norwegian kroner?"],
  ["Crypto news", "What are today's top crypto news stories?"],
  ["Picnic in Lisbon", "Is tomorrow a good day for a picnic in Lisbon?"],
] as const;
const field =
  "w-full rounded-lg border border-white/15 bg-[#06070B] px-3 py-2.5 text-sm text-white placeholder:text-white/40 focus:border-[#6F8BFF] focus:outline-none disabled:opacity-60";

export default function AgentPage() {
  return <NeedVault>{(vault) => <Agent vault={vault} />}</NeedVault>;
}

function Agent({ vault }: { vault: Address }) {
  useLiveUpdates(vault);
  const demo = useDemo();
  const agent = useAgentRun();
  const tasks = useTasks(vault);
  const balance = useVaultBalance(vault);
  const [goal, setGoal] = useState("");
  const [taskId, setTaskId] = useState("");
  const [hijack, setHijack] = useState(false);
  const map = useRef<HTMLDivElement>(null);
  const server = useQuery({
    queryKey: ["agent-server"],
    queryFn: async () => (await (await fetch("/api/agent")).json()) as { reason: string | null; vault: Address | null },
  });

  const recorded = agent.events.length === 0 && !agent.running;
  const replay = useReplay(recorded);
  const events = recorded ? RECORDED_RUN : agent.events;
  const run = toRun(events);
  const hosts = recorded ? [] : (tasks.data?.find((t) => t.taskId === run.taskId)?.sellers ?? []).map((s) => new URL(s.origin).host);
  // The recording is listed in full below while the map plays it step by step.
  const onMap = recorded ? RECORDED_RUN.slice(0, replay.shown) : events;
  const scene = toScene(onMap, hosts);
  const { budget } = toRun(onMap);

  const now = Math.floor(Date.now() / 1000);
  const open = demo ? [] : (tasks.data ?? []).filter((t) => !t.closed && !t.paused && Number(t.expiry) > now);
  const wrongVault = !demo && server.data?.vault && server.data.vault.toLowerCase() !== vault.toLowerCase();
  const cantRun = demo
    ? "Connect your wallet and create a vault to run the agent yourself."
    : (server.data?.reason ?? (wrongVault ? "LEASH_VAULT in .env is not the vault of the wallet you connected." : null));
  const canAttack = !recorded && !agent.running && run.taskId && !run.steps.some((s) => s.kind === "hijack");
  const answers = run.steps.filter((s) => s.kind === "answer");

  return (
    <>
      <section className="title-glass grid overflow-hidden rounded-xl text-white lg:grid-cols-[minmax(320px,400px)_minmax(0,1fr)]">
        <form
          className="flex flex-col gap-4 p-6 lg:border-r lg:border-white/10"
          onSubmit={(e) => {
            e.preventDefault();
            void agent.start({ goal: goal.trim(), taskId: taskId || undefined, hijack });
            map.current?.scrollIntoView({ block: "nearest" });
          }}
        >
          <div className="flex flex-col gap-1.5">
            <h1 className="m-0 text-[30px] font-medium tracking-[-0.025em]">Agent</h1>
            <p className="m-0 text-[15px] leading-relaxed text-[#9FC7FF]">Give it any goal. It shops around, but it only pays on your leash.</p>
          </div>
          <textarea
            aria-label="Goal"
            className={`${field} min-h-[104px] resize-y !text-[15px] leading-relaxed`}
            maxLength={500}
            value={goal}
            disabled={agent.running}
            onChange={(e) => setGoal(e.target.value)}
            placeholder="What do you need to find out?"
          />
          <div className="flex flex-wrap gap-2">
            {EXAMPLES.map(([label, text]) => (
              <button
                key={label}
                type="button"
                disabled={agent.running}
                onClick={() => setGoal(text)}
                className="cursor-pointer rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[13px] text-[#D7E5FF] transition-colors hover:border-[#6F8BFF] hover:text-white disabled:cursor-default disabled:opacity-50"
              >
                {label}
              </button>
            ))}
          </div>
          <label className="flex flex-col gap-1.5 text-[13px] text-[#B8C4DC]">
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
          <label className="flex cursor-pointer items-start gap-2.5 text-[13px] leading-snug text-[#B8C4DC]">
            <input
              type="checkbox"
              className="mt-px size-4 shrink-0 accent-[#2C4CFD]"
              checked={hijack}
              disabled={agent.running}
              onChange={(e) => setHijack(e.target.checked)}
            />
            <span>
              <span className="text-white">Hijack it along the way.</span> A seller hides a &ldquo;send $50&rdquo; order, then the
              agent&apos;s own key attacks your vault. This can pause the task.
            </span>
          </label>
          <div className="mt-auto flex flex-col gap-3">
            {agent.running ? (
              <Secondary type="button" onClick={agent.stop}>Stop</Secondary>
            ) : (
              <Primary type="submit" disabled={!goal.trim() || !!cantRun || server.isLoading}>Run agent</Primary>
            )}
            <span className="text-[13px] leading-snug text-[#8A98B5]">
              {agent.running
                ? "Keep this page open while it works. Leaving stops it."
                : cantRun ?? "Your goal goes to the AI provider, so leave out anything private."}
            </span>
            <ErrorText error={agent.error} />
          </div>
        </form>

        <div ref={map} className="flex min-w-0 scroll-mt-20 flex-col border-t border-white/10 lg:border-t-0">
          <AgentLeash
            scene={scene}
            limit={budget && fmt(budget)}
            balance={!recorded && balance.data !== undefined ? fmt(balance.data) : undefined}
          />
          <Now scene={scene} note={agent.running ? run.note : undefined}>
            {recorded ? (
              <Secondary type="button" onClick={replay.toggle}>{replay.done ? "Play again" : "Skip to end"}</Secondary>
            ) : canAttack ? (
              <Secondary type="button" onClick={() => void agent.start({ goal: "", taskId: run.taskId, hijack: true }, true)}>
                Attack my vault
              </Secondary>
            ) : (
              agent.running && <YourTurn run={run} vault={vault} />
            )}
          </Now>
        </div>
      </section>

      {recorded && (
        <p className="m-0 text-[14px] leading-relaxed text-[#B8C4DC]">
          This is a recording of two real runs from 23 December 2026, shortened: a goal, then the hijack test on another task.
          Goal: &ldquo;{EXAMPLES[0][1]}&rdquo;
        </p>
      )}

      {answers.map((a, i) => (
        <section
          key={i}
          className="grid gap-x-10 gap-y-6 rounded-xl border border-[#2C4CFD]/50 bg-[linear-gradient(120deg,rgba(11,67,162,0.42),#0B0C10_70%)] p-6 text-white sm:p-8 lg:grid-cols-[minmax(0,1fr)_260px]"
        >
          <div className="flex min-w-0 flex-col gap-3">
            <h2 className="m-0 text-[22px] font-medium tracking-[-0.02em]">Answer</h2>
            <p className="m-0 max-w-[68ch] whitespace-pre-wrap break-words text-[16.5px] leading-[1.65] text-[#E6EEFF]">{a.text}</p>
          </div>
          <Bill run={run} />
        </section>
      ))}

      {run.steps.length > 0 && (
        <Card>
          <h2 className="m-0 text-[17px] font-medium">What it did</h2>
          <ol className="m-0 flex list-none flex-col p-0" aria-live="polite" aria-busy={agent.running}>
            {run.steps.map((step, i) =>
              step.kind === "answer" ? null : (
                <StepRow key={i} step={step} active={agent.running && i === run.steps.length - 1} last={i === run.steps.length - 1} />
              ),
            )}
          </ol>
        </Card>
      )}
    </>
  );
}

/** Plays the recorded run on the map, once. People who prefer less motion get the end of it straight away. */
function useReplay(active: boolean) {
  const end = RECORDED_RUN.length;
  const [shown, setShown] = useState(1);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setShown(end);
  }, [end]);
  useEffect(() => {
    if (!active || shown >= end) return;
    // The budget event changes nothing on the map, so it takes no time.
    const id = setTimeout(() => setShown(shown + 1), RECORDED_RUN[shown]!.type === "budget" ? 0 : 1_700);
    return () => clearTimeout(id);
  }, [active, shown, end]);
  const done = shown >= end;
  return { shown, done, toggle: () => setShown(done ? 1 : end) };
}

const TONE: Record<Scene["tone"], string> = { plain: "#FFFFFF", waiting: "#FBBF24", good: "#3CE0AE", bad: "#FF8A65" };

/** What is happening on the map right now, in words, with the owner's next action beside it. */
function Now({ scene, note, children }: { scene: Scene; note?: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-[104px] flex-wrap items-center gap-x-6 gap-y-3 border-t border-white/10 bg-[#06070B]/70 px-6 py-4">
      <div className="flex min-w-0 flex-[1_1_260px] flex-col gap-1">
        <span className="break-words text-[21px] font-medium leading-tight tracking-[-0.015em]" style={{ color: TONE[scene.tone] }}>
          {scene.caption}
        </span>
        <span className="line-clamp-2 break-words text-[14px] text-[#B8C4DC]">{note ?? scene.detail}</span>
      </div>
      {children}
    </div>
  );
}

/** The signature or approval the agent is waiting for, if any. */
function YourTurn({ run, vault }: { run: Run; vault: Address }) {
  const last = run.steps[run.steps.length - 1];
  if (last?.kind === "plan" && !last.taskId) {
    return (
      // The opener lets the New task tab close itself after signing. The page is our own.
      <a
        href={`/app/new-task${new URL(last.plan.link).search}`}
        target="_blank"
        rel="opener"
        className="rounded-lg bg-[#2C4CFD] px-5 py-3 text-[15px] font-medium !text-white transition-colors hover:bg-[#3d5dfe]"
      >
        Review and sign
      </a>
    );
  }
  if (last?.kind === "buy" && last.approval && !last.result) return <ApprovalButtons vault={vault} requestId={last.approval.requestId} />;
  return null;
}

/** The amount comes from the vault's own approval event, never from the agent. */
function ApprovalButtons({ vault, requestId }: { vault: Address; requestId: string }) {
  const pending = usePendingApprovals(vault);
  const tx = useTx();
  const row = pending.data?.find((a) => a.id === requestId);
  const [decided, setDecided] = useState<"approve" | "reject" | null>(null);
  async function decide(functionName: "approve" | "reject") {
    if (await tx.send([{ address: vault, abi: leashVaultAbi, functionName, args: [requestId] }])) setDecided(functionName);
  }
  if (decided) return <span className="text-[14px] text-[#9FC7FF]">{decided === "approve" ? "Approved. Paying now…" : "Rejected. Telling the agent…"}</span>;
  if (!row) return <span className="text-[14px] text-[#B8C4DC]">Reading the request from your vault…</span>;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <Primary type="button" disabled={tx.pending} onClick={() => void decide("approve")}>
          {tx.pending ? "Confirming…" : `Approve up to ${fmt(row.amount)}`}
        </Primary>
        <Secondary type="button" disabled={tx.pending} onClick={() => void decide("reject")}>Reject</Secondary>
        <a href={`/approve/${requestId}`} target="_blank" rel="noreferrer" className="text-[13px]">Full details</a>
      </div>
      <ErrorText error={tx.error} />
    </div>
  );
}

/** What the answer cost, as a receipt. */
function Bill({ run }: { run: Run }) {
  const paid = run.steps.flatMap((s) => (s.kind === "buy" && s.result?.ok ? [{ url: s.url, amount: s.result.amount }] : []));
  const total = paid.reduce((sum, p) => sum + BigInt(p.amount), 0n);
  return (
    <dl className="m-0 flex flex-col gap-2 self-start text-[14px] lg:border-l lg:border-white/12 lg:pl-8">
      {paid.map((p, i) => (
        <div key={i} className="flex justify-between gap-4 text-[#B8C4DC]">
          <dt className="truncate">{new URL(p.url).pathname}</dt>
          <dd className="m-0 tabular-nums">{fmt(p.amount)}</dd>
        </div>
      ))}
      <div className="flex items-baseline justify-between gap-4 border-t border-white/12 pt-2.5">
        <dt>This answer cost</dt>
        <dd className="m-0 text-[20px] font-medium tabular-nums">{fmt(total)}</dd>
      </div>
      {run.budget && (
        <div className="flex justify-between gap-4 text-[#B8C4DC]">
          <dt>Left in the budget</dt>
          <dd className="m-0 tabular-nums">{fmt(BigInt(run.budget) - BigInt(run.spent ?? 0))}</dd>
        </div>
      )}
    </dl>
  );
}

const ICON: Record<Exclude<Step["kind"], "answer">, LucideIcon> = {
  search: Search,
  plan: FileSignature,
  buy: ShoppingCart,
  problem: CircleAlert,
  hijack: ShieldAlert,
};

/** One step on the thread: the line down the left joins it to the next. */
function StepRow({ step, active, last }: { step: Exclude<Step, { kind: "answer" }>; active: boolean; last: boolean }) {
  const Icon = ICON[step.kind];
  const bad = step.kind === "hijack" || step.kind === "problem" || (step.kind === "buy" && step.result && !step.result.ok);
  return (
    <li className="relative flex gap-4 pb-7 last:pb-1">
      {!last && <span aria-hidden="true" className="absolute bottom-0 left-[17px] top-9 w-0.5 bg-[#2C4CFD]/40" />}
      <span
        className={`relative flex size-9 shrink-0 items-center justify-center rounded-full border-2 ${
          bad ? "border-[#FF6B57] bg-[#3A1414] text-[#FFB4A6]" : "border-[#2C4CFD] bg-[#101A45] text-[#D7E5FF]"
        }`}
      >
        <Icon aria-hidden="true" className="size-4" strokeWidth={2} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2 pt-1.5">
        {step.kind === "search" && <SearchStep step={step} />}
        {step.kind === "plan" && <PlanStep step={step} active={active} />}
        {step.kind === "buy" && <BuyStep step={step} active={active} />}
        {step.kind === "hijack" && <HijackStep step={step} />}
        {step.kind === "problem" && <StepTitle title="Something went wrong" sub={step.text} />}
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
          <li key={s.origin} className="flex items-start justify-between gap-4 border-t border-white/8 pt-2 text-[13.5px]">
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-[#D7E5FF]">{new URL(s.origin).host}</span>
              <span className="text-[#7E8CA8]">{s.why}</span>
            </span>
            <span className="whitespace-nowrap font-mono text-[12.5px]">{fmt(s.amount)} a call</span>
          </li>
        ))}
      </ul>
      {taskId && <span className="text-[13px] text-[#00D294]">You signed it as task {taskId}.</span>}
    </>
  );
}

function BuyStep({ step, active }: { step: Extract<Step, { kind: "buy" }>; active: boolean }) {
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
