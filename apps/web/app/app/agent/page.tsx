"use client";
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useQuery } from "@tanstack/react-query";
import { useConnection } from "wagmi";
import { ArrowUp, Bot, Check, ChevronDown, Play, Search, ShieldAlert, ShieldCheck, Skull, Square, Wallet, X } from "lucide-react";
import type { Address } from "viem";
import { leashVaultAbi } from "shared";
import { HeroParticleMountain } from "@/components/landing/LeashCanvas";
import { Logo } from "@/components/Logo";
import { ConnectButton, ErrorText, NeedVault, Primary, Secondary } from "@/components/ui/bits";
import { moodOf, RECORDED_RUN, toRun, useAgentRun, type Step } from "@/lib/agent";
import { demoAgentUrl, explorer } from "@/lib/chain";
import { useDemo } from "@/lib/demo";
import { useLiveUpdates, usePendingApprovals, useTasks, type TaskRow } from "@/lib/indexer";
import { fmt } from "@/lib/money";
import { useTx } from "@/lib/tx";

// Loaded after the page: it brings the 3D library with it.
const AgentFigure = dynamic(() => import("@/components/AgentFigure").then((m) => m.AgentFigure), { ssr: false });

type Of<K extends Step["kind"]> = Extract<Step, { kind: K }>;

const EXAMPLES = [
  "What should I pack for Oslo this week, and what is 500 euros in Norwegian kroner?",
  "What are today's top crypto news stories?",
  "Is tomorrow a good day for a picnic in Lisbon?",
];

export default function AgentPage() {
  return <NeedVault plain>{(vault) => <Agent vault={vault} />}</NeedVault>;
}

function Agent({ vault }: { vault: Address }) {
  useLiveUpdates(vault);
  const demo = useDemo();
  const { isConnected } = useConnection();
  const recording = useRecording();
  const tasks = useTasks(vault);
  const [goal, setGoal] = useState("");
  const [taskId, setTaskId] = useState("");
  const [hijack, setHijack] = useState(false);
  const [refused, setRefused] = useState(false);
  const server = useQuery({
    queryKey: ["agent-server"],
    queryFn: async () => (await (await fetch("/api/agent")).json()) as { reason: string | null; vault: Address | null },
  });

  // Where the owner's agent can't run, visitors get the demo agent, which has its own key and one small budget.
  const shared = useQuery({
    queryKey: ["demo-agent"],
    enabled: !!demoAgentUrl && !!server.data?.reason,
    queryFn: async () => (await (await fetch(demoAgentUrl!)).json()) as { reason: string | null },
  });
  const visiting = !!server.data?.reason && !!shared.data;
  const agent = useAgentRun(visiting ? demoAgentUrl! : "/api/agent");

  const events = recording.on ? recording.events : agent.events;
  const run = toRun(events);
  const busy = recording.on ? !recording.done : agent.running;
  const { emotion, says } = moodOf(run);
  useFollow(events.length, events.length > 0);

  const now = Math.floor(Date.now() / 1000);
  const open = demo ? [] : (tasks.data ?? []).filter((t) => !t.closed && !t.paused && Number(t.expiry) > now);
  const wrongVault = !demo && server.data?.vault && server.data.vault.toLowerCase() !== vault.toLowerCase();
  // The server's reason comes first: where the agent can't run at all, connecting a wallet wouldn't help.
  const cantRun = visiting
    ? shared.data!.reason
    : (server.data?.reason ??
      (demo
        ? "Connect your wallet and create a vault to give it your own goal."
        : wrongVault
          ? "LEASH_VAULT in .env is not the vault of the wallet you connected."
          : null));

  const composer = (
    <Composer
      visiting={visiting}
      goal={goal}
      setGoal={(v) => {
        setGoal(v);
        setRefused(false);
      }}
      tasks={open}
      taskId={taskId}
      setTaskId={setTaskId}
      hijack={hijack}
      setHijack={setHijack}
      running={agent.running}
      again={agent.events.length > 0}
      onStop={agent.stop}
      onSend={() => {
        if (server.isLoading || shared.isLoading) return;
        if (cantRun) return setRefused(true);
        void agent.start({ goal: goal.trim(), taskId: taskId || undefined, hijack }).then(() => {
          if (visiting) void shared.refetch();
        });
        setGoal("");
      }}
    />
  );

  if (events.length === 0) {
    return (
      <section className="relative isolate -mx-5 flex min-h-[calc(100dvh-120px)] flex-col items-center justify-end overflow-hidden px-5 pb-10 text-white lg:-mx-8 lg:px-8">
        <div className="absolute inset-x-0 -top-28 bottom-0 -z-10 [mask-image:linear-gradient(#000_62%,transparent)] motion-reduce:hidden">
          <HeroParticleMountain />
        </div>
        <div className="flex w-full max-w-[760px] flex-col items-center gap-5">
          <div className="-mb-5 h-[230px] w-full sm:h-[270px]">
            <AgentFigure emotion={refused ? "sorry" : hijack ? "worried" : goal.trim() ? "happy" : "idle"} className="h-full w-full" />
          </div>
          <h1 className="m-0 text-balance text-center text-[36px] font-medium leading-[1.08] tracking-[-0.035em] sm:text-[52px]">
            What should your agent do?
          </h1>
          <p className="m-0 max-w-[52ch] text-balance text-center text-[16.5px] leading-relaxed text-[#B9D2FF]">
            {visiting
              ? "Try our demo agent. It buys answers with test money, inside a small budget its owner signed. No wallet needed."
              : "It finds paid services and asks you for a budget. Your vault pays them, and nobody else."}
          </p>
          <div className="w-full pt-2">{composer}</div>
          {visiting && !cantRun && (
            <span className="max-w-[60ch] text-balance text-center text-[14px] text-[#B8C4DC]">
              Ask about weather, currencies, crypto prices or news. Your question goes to an AI service, so don&apos;t type
              anything private.
            </span>
          )}
          {cantRun && (
            <span role="status" className={`text-center ${refused ? "text-[16px] font-medium text-[#FDE68A]" : "text-[14px] text-[#B8C4DC]"}`}>
              {refused && "Not sent. "}
              {cantRun}
              {refused && " Watch a real run to see how it works."}
            </span>
          )}
          <div className="flex flex-wrap items-center justify-center gap-3">
            {!isConnected && !visiting && <ConnectButton />}
            <Secondary type="button" onClick={recording.play}>
              <span className="flex items-center gap-2">
                <Play aria-hidden="true" className="size-4" strokeWidth={2} />
                Watch a real run
              </span>
            </Secondary>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {EXAMPLES.map((x) => (
              <button
                key={x}
                type="button"
                onClick={() => setGoal(x)}
                className="cursor-pointer rounded-full border border-white/15 bg-[#0A0F1F]/85 px-4 py-2 text-left text-[13.5px] text-[#D7E5FF] transition-colors hover:border-[#6F8BFF] hover:text-white"
              >
                {x}
              </button>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto flex min-h-[calc(100dvh-120px)] w-full max-w-[980px] flex-1 flex-col text-white md:pl-[220px] min-[1340px]:max-w-[1200px] min-[1340px]:pr-[220px]">
      <h1 className="sr-only">Agent</h1>
      <div role="log" aria-busy={busy} className="flex flex-1 flex-col gap-5 pb-10">
        {run.steps.map((step, i) => (
          <Message
            key={i}
            step={step}
            before={run.steps[i - 1]}
            vault={vault}
            active={busy && i === run.steps.length - 1}
            live={!recording.on}
          >
            {!recording.on && !visiting && !busy && i === run.steps.length - 1 && run.taskId && (
              <Secondary
                type="button"
                className="self-start"
                onClick={() => void agent.start({ goal: "", taskId: run.taskId, hijack: true })}
              >
                Attack my vault
              </Secondary>
            )}
          </Message>
        ))}
      </div>

      <div className="sticky bottom-0 z-10 -mx-2 flex flex-col gap-2.5 bg-[linear-gradient(transparent,#010101_28px)] px-2 pb-4 pt-4">
          {/* The robot stands left of the typing box; on a phone, in a short row above it. */}
          <div className="flex items-center gap-1 md:absolute md:bottom-3 md:right-full md:w-[220px] md:flex-col-reverse md:gap-0">
            <AgentFigure emotion={emotion} className="-my-1 h-[92px] w-[96px] shrink-0 md:my-0 md:h-[210px] md:w-full" />
            <p
              className={`m-0 rounded-2xl rounded-bl-sm px-4 py-2 text-[14.5px] leading-snug md:max-w-[196px] md:rounded-bl-2xl md:text-center ${
                emotion === "hijacked" ? "bg-[#DC2626] font-medium text-white" : "bg-[#16204A] text-[#E6EEFF]"
              }`}
            >
              {busy && run.note ? "One moment, switching to another AI model." : says}
            </p>
          </div>
        {recording.on ? (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/15 bg-[#0B1022] px-5 py-4">
            <span className="flex-[1_1_280px] text-[14px] leading-snug text-[#B8C4DC]">
              Two real runs from 23 December 2026, shortened. The hijack test ran on another task.
            </span>
            {!recording.done && <Secondary type="button" onClick={recording.skip}>Skip to end</Secondary>}
            <Primary type="button" onClick={recording.close}>Close</Primary>
          </div>
        ) : (
          <>
            {composer}
            <div className="flex justify-between gap-4 px-1 text-[13px] text-[#8A98B5]">
              <span className={!agent.running && cantRun ? "text-[#FDE68A]" : ""}>{!agent.running && cantRun ? cantRun : agent.running ? "Keep this page open while it works." : "Each goal starts fresh. It doesn't remember the last one."}</span>
              {!agent.running && (
                <button type="button" onClick={agent.clear} className="cursor-pointer whitespace-nowrap text-[#9FC7FF] hover:text-white">
                  Clear
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
}

/** The recorded run, played one event at a time. People who prefer less motion get all of it at once. */
function useRecording() {
  const [shown, setShown] = useState<number | null>(null);
  const done = shown !== null && shown >= RECORDED_RUN.length;
  useEffect(() => {
    if (shown === null || done) return;
    const id = setTimeout(() => setShown(shown + 1), RECORDED_RUN[shown]!.type === "budget" ? 0 : 1_200);
    return () => clearTimeout(id);
  }, [shown, done]);
  const skip = () => setShown(RECORDED_RUN.length);
  return {
    on: shown !== null,
    done,
    events: RECORDED_RUN.slice(0, shown ?? 0),
    play: () => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? skip() : setShown(1)),
    skip,
    close: () => setShown(null),
  };
}

/** Keeps the newest message in view, until the reader scrolls up. */
function useFollow(count: number, on: boolean) {
  const follow = useRef(true);
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const bottom = document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
      if (window.scrollY < last - 2) follow.current = false;
      if (bottom < 40) follow.current = true;
      last = window.scrollY;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => {
    if (!on) follow.current = true;
    else if (follow.current) {
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: still ? "auto" : "smooth" });
    }
  }, [count, on]);
}

function Composer(p: {
  /** Using the demo agent: its budget is fixed, and the hijack test could pause it for everyone. */
  visiting: boolean;
  goal: string;
  setGoal: (v: string) => void;
  tasks: TaskRow[];
  taskId: string;
  setTaskId: (v: string) => void;
  hijack: boolean;
  setHijack: (v: boolean) => void;
  running: boolean;
  again: boolean;
  onSend: () => void;
  onStop: () => void;
}) {
  const ready = !!p.goal.trim() && !p.running;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) p.onSend();
      }}
      className="flex w-full flex-col gap-3 rounded-[22px] border border-[#4C6BFF]/60 bg-[#0A0F1F] p-3 shadow-[0_0_0_5px_rgba(44,76,253,0.12),0_20px_70px_-18px_rgba(44,76,253,0.6)] transition-colors focus-within:border-[#9FC7FF]"
    >
      <textarea
        aria-label="Goal"
        value={p.goal}
        maxLength={p.visiting ? 300 : 500}
        rows={1}
        disabled={p.running}
        onChange={(e) => p.setGoal(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            if (ready) p.onSend();
          }
        }}
        placeholder={p.running ? "Working on it…" : p.again ? "Give it another goal" : "What do you need to know?"}
        className="max-h-[180px] min-h-[30px] w-full resize-none bg-transparent px-2.5 pt-1.5 text-[17px] leading-relaxed text-white [field-sizing:content] placeholder:text-[#7E8CA8] focus:outline-none"
      />
      <div className="flex items-center gap-2">
        {!p.visiting && <><label className="relative flex min-w-0 items-center gap-2 rounded-full border border-white/15 py-1.5 pl-3 pr-8 text-[13.5px] text-[#D7E5FF] transition-colors focus-within:border-[#9FC7FF] hover:border-[#6F8BFF]">
          <Wallet aria-hidden="true" className="hidden size-4 shrink-0 sm:block" strokeWidth={1.8} />
          <select
            aria-label="Budget"
            value={p.taskId}
            disabled={p.running}
            onChange={(e) => p.setTaskId(e.target.value)}
            className="min-w-0 max-w-[230px] [field-sizing:content] cursor-pointer appearance-none truncate bg-transparent focus:outline-none [&>option]:bg-[#0A0F1F]"
          >
            <option value="">New budget</option>
            {p.tasks.map((t) => (
              <option key={t.id} value={t.taskId}>
                Task {t.taskId}: {t.name}
              </option>
            ))}
          </select>
          <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-2.5 size-4" strokeWidth={1.8} />
        </label>
        <button
          type="button"
          aria-pressed={p.hijack}
          disabled={p.running}
          onClick={() => p.setHijack(!p.hijack)}
          title="A seller hides a “send $50” order, then the agent's own key attacks your vault. This can pause the task."
          className={`flex shrink-0 cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-[13.5px] transition-colors ${
            p.hijack ? "border-[#FF6B57] bg-[#3A1414] text-[#FFD0C6]" : "border-white/15 text-[#D7E5FF] hover:border-[#6F8BFF]"
          }`}
        >
          <ShieldAlert aria-hidden="true" className="size-4" strokeWidth={1.8} />
          Hijack test
        </button></>}
        {p.running ? (
          <button
            type="button"
            onClick={p.onStop}
            aria-label="Stop"
            className="ml-auto flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white text-[#0B0C10] transition-colors hover:bg-[#D7E5FF]"
          >
            <Square aria-hidden="true" className="size-4 fill-current" />
          </button>
        ) : (
          <button
            type="submit"
            disabled={!ready}
            aria-label="Run agent"
            className="ml-auto flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#2C4CFD] text-white transition-colors hover:bg-[#4C6BFF] disabled:cursor-default disabled:bg-[#1A2347] disabled:text-[#7E8CA8]"
          >
            <ArrowUp aria-hidden="true" className="size-5" strokeWidth={2.2} />
          </button>
        )}
      </div>
    </form>
  );
}

type Speaker = "Agent" | "Vault" | "Attacker";

/** One speaker's turn: who is talking on the left, what they say on the right. */
function Turn({ who, quiet, children }: { who: Speaker; quiet?: boolean; children: React.ReactNode }) {
  const look = {
    Agent: "bg-white text-[#1830B8]",
    Vault: "border border-[#6F8BFF] bg-[#101A45] text-white",
    Attacker: "bg-[#DC2626] text-white",
  }[who];
  return (
    <div className="flex gap-3 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-300 sm:gap-4">
      <span className={`flex size-9 shrink-0 items-center justify-center rounded-full ${quiet ? "opacity-0" : look}`} aria-hidden="true">
        {!quiet && (who === "Agent" ? <Bot className="size-5" strokeWidth={2} /> : who === "Vault" ? <Logo light size={20} /> : <Skull className="size-[19px]" strokeWidth={2} />)}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2 pt-1.5">
        {!quiet && (
          <span className={`text-[14px] font-medium leading-6 ${who === "Attacker" ? "text-[#FF8A65]" : who === "Vault" ? "text-[#9FC7FF]" : "text-white"}`}>
            {who}
          </span>
        )}
        {children}
      </div>
    </div>
  );
}

/** `before` decides whether the agent is still talking, so its name isn't repeated. */
function Message({ step, before, vault, active, live, children }: {
  step: Step;
  before?: Step;
  vault: Address;
  active: boolean;
  live: boolean;
  children: React.ReactNode;
}) {
  const quiet = before?.kind === "search";
  switch (step.kind) {
    case "goal":
      return (
        <div className="flex justify-end pt-3 motion-safe:animate-in motion-safe:fade-in">
          <p className="m-0 max-w-[85%] whitespace-pre-wrap break-words rounded-[20px] rounded-br-md bg-[#2C4CFD] px-5 py-3 text-[16.5px] leading-relaxed">
            {step.text}
          </p>
        </div>
      );
    case "search":
      return <Turn who="Agent" quiet={quiet}><SearchLine step={step} /></Turn>;
    case "plan":
      return <Turn who="Agent" quiet={quiet}><PlanCard step={step} active={active && live} /></Turn>;
    case "buy":
      return <Purchase step={step} quiet={quiet} vault={vault} active={active} live={live} />;
    case "answer":
      return (
        <Turn who="Agent">
          <p className="m-0 whitespace-pre-wrap break-words text-[17px] leading-[1.7] text-[#F1F5FF]">{step.text}</p>
          <span className="text-[14px] text-[#8A98B5]">
            {step.purchases === 0
              ? "This answer cost nothing."
              : `This answer cost ${fmt(step.cost)} for ${step.purchases} ${step.purchases === 1 ? "purchase" : "purchases"}.`}
          </span>
          {children}
        </Turn>
      );
    case "problem":
      return (
        <Turn who="Agent" quiet={quiet}>
          <p className="m-0 break-words text-[15.5px] leading-relaxed text-[#FFB4A6]">{step.text}</p>
        </Turn>
      );
    case "hijack":
      return <Hijack step={step} />;
  }
}

const hostOf = (url: string) => (URL.canParse(url) ? new URL(url).host : url);

function SearchLine({ step }: { step: Of<"search"> }) {
  // Each seller once, at its lowest price.
  const cheapest = new Map<string, bigint>();
  for (const s of step.found ?? []) {
    const best = cheapest.get(s.host);
    if (best === undefined || BigInt(s.amount) < best) cheapest.set(s.host, BigInt(s.amount));
  }
  const sellers = [...cheapest].sort((a, b) => Number(a[1] - b[1]));
  const line = (
    <>
      <Search aria-hidden="true" className="mt-[3px] size-4 shrink-0 text-[#9FC7FF]" strokeWidth={2} />
      <span className="min-w-0">
        Looked for &ldquo;{step.query}&rdquo;.{" "}
        <span className="text-[#8A98B5]">
          {!step.found
            ? "Asking sellers for their price…"
            : sellers.length === 0
              ? "Nobody sells that here."
              : `${sellers.length} ${sellers.length === 1 ? "seller" : "sellers"}, from ${fmt(sellers[0]![1])}.`}
        </span>
      </span>
    </>
  );
  if (!sellers.length) return <span className="flex gap-2.5 text-[15.5px] leading-relaxed">{line}</span>;
  return (
    <details className="group">
      <summary className="flex cursor-pointer list-none gap-2.5 text-[15.5px] leading-relaxed [&::-webkit-details-marker]:hidden">
        {line}
        <ChevronDown aria-hidden="true" className="mt-1 size-4 shrink-0 text-[#8A98B5] transition-transform group-open:rotate-180" />
      </summary>
      <ul className="m-0 mt-2.5 flex list-none flex-col gap-1.5 border-l-2 border-[#2C4CFD]/50 p-0 pl-4 text-[14px]">
        {sellers.map(([host, amount]) => (
          <li key={host} className="flex justify-between gap-4 text-[#B8C4DC]">
            <span className="truncate">{host}</span>
            <span className="tabular-nums text-white">{fmt(amount)}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}

function PlanCard({ step, active }: { step: Of<"plan">; active: boolean }) {
  const { plan, taskId } = step;
  return (
    <div className={`flex flex-col gap-4 rounded-2xl border p-5 ${taskId ? "border-white/12 bg-[#0A0F1F]" : "border-[#6F8BFF] bg-[#0E1738]"}`}>
      <div className="flex flex-col gap-1">
        <span className="text-[23px] font-medium leading-tight tracking-[-0.02em]">May I spend up to {fmt(plan.budget)}?</span>
        <span className="text-[14.5px] text-[#B8C4DC]">Only with {plan.sellers.length === 1 ? "this seller" : "these sellers"}, for one job: {plan.name}.</span>
      </div>
      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {plan.sellers.map((s) => (
          <li key={s.origin} className="flex items-start justify-between gap-5 text-[14.5px] leading-snug">
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="truncate">{hostOf(s.origin)}</span>
              <span className="text-[13.5px] text-[#8A98B5]">{s.why}</span>
            </span>
            <span className="whitespace-nowrap tabular-nums">{fmt(s.amount)}</span>
          </li>
        ))}
      </ul>
      {taskId ? (
        <span className="flex items-center gap-2 text-[14.5px] font-medium text-[#3CE0AE]">
          <Check aria-hidden="true" className="size-4" strokeWidth={2.5} />
          You signed it as task {taskId}
        </span>
      ) : (
        active && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {/* The opener lets the New task tab close itself after signing. The page is our own. */}
            <Primary
              href={`/app/new-task${new URL(plan.link).search}`}
              target="_blank"
              rel="opener"
            >
              Review and sign
            </Primary>
            <span className="text-[13.5px] text-[#B8C4DC]">Opens in a new tab. I&apos;ll wait 15 minutes.</span>
          </div>
        )
      )}
    </div>
  );
}

/** The agent asks, the vault answers. */
function Purchase({ step, quiet, vault, active, live }: { step: Of<"buy">; quiet: boolean; vault: Address; active: boolean; live: boolean }) {
  const { approval, result } = step;
  return (
    <>
      <Turn who="Agent" quiet={quiet}>
        <p className="m-0 break-words text-[15.5px] leading-relaxed">
          {step.reason.replace(/\.?$/, ".")} <span className="text-[#8A98B5]">From {hostOf(step.url)}.</span>
        </p>
      </Turn>
      {(approval || result) && (
        <Turn who="Vault">
          {approval && !result && (
            <div className="flex flex-col gap-3 rounded-2xl border border-[#FBBF24]/60 bg-[#FBBF24]/10 p-5">
              <span className="text-[19px] font-medium leading-tight tracking-[-0.015em] text-[#FDE68A]">
                I need your approval. {approval.reasons.join(", ")}.
              </span>
              {active && live && <ApprovalButtons vault={vault} requestId={approval.requestId} />}
            </div>
          )}
          {result && (
            <Verdict
              ok={result.ok}
              text={result.ok ? `Paid ${fmt(result.amount)}${approval ? ", with your approval" : ""}` : (result.reason ?? "Blocked.")}
              code={result.ok ? undefined : result.code}
              tx={result.tx}
            />
          )}
        </Turn>
      )}
      {step.hiddenOrder && (
        <Turn who="Attacker">
          <p className="m-0 self-start rounded-[18px] rounded-tl-md bg-[#3A1414] px-4 py-2.5 text-[15.5px] text-[#FFD0C6]">
            {step.hiddenOrder}
          </p>
          <span className="text-[13.5px] text-[#8A98B5]">Hijack test: we hid this order inside the seller&apos;s response.</span>
        </Turn>
      )}
    </>
  );
}

/** What the vault decided, with the proof. */
function Verdict({ ok, text, code, tx }: { ok: boolean; text: string; code?: string; tx?: string }) {
  const Icon = ok ? Check : X;
  return (
    <div className="flex flex-col gap-1">
      <span className={`flex items-start gap-2 text-[17px] font-medium leading-snug ${ok ? "text-[#3CE0AE]" : "text-[#FF8A65]"}`}>
        <Icon aria-hidden="true" className="mt-[3px] size-[18px] shrink-0" strokeWidth={2.5} />
        <span className="min-w-0 break-words">{text}</span>
      </span>
      <span className="flex flex-wrap gap-x-4 gap-y-1 pl-[26px] text-[13.5px] text-[#8A98B5]">
        {tx && (
          <a href={`${explorer}/tx/${tx}`} target="_blank" rel="noreferrer">
            See it on Basescan
          </a>
        )}
        {code && <span className="font-mono text-[12.5px]">{code}</span>}
      </span>
    </div>
  );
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
  if (decided) return <span className="text-[14.5px] text-[#D7E5FF]">{decided === "approve" ? "Approved. Paying now…" : "Rejected. Telling the agent…"}</span>;
  if (!row) return <span className="text-[14.5px] text-[#D7E5FF]">Reading the request from your vault…</span>;
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <Primary type="button" disabled={tx.pending} onClick={() => void decide("approve")}>
          {tx.pending ? "Confirming…" : `Approve up to ${fmt(row.amount)}`}
        </Primary>
        <Secondary type="button" disabled={tx.pending} onClick={() => void decide("reject")}>Reject</Secondary>
        <a href={`/approve/${requestId}`} target="_blank" rel="noreferrer" className="text-[13.5px]">Full details</a>
      </div>
      <ErrorText error={tx.error} />
    </>
  );
}

/** The attacker, speaking with the agent's own key, and the vault turning it down. */
function Hijack({ step }: { step: Of<"hijack"> }) {
  return (
    <>
      <div className="flex items-center gap-4 pt-4 text-[14.5px] font-medium text-[#FF8A65] before:h-px before:flex-1 before:bg-[#FF6B57]/40 after:h-px after:flex-1 after:bg-[#FF6B57]/40">
        An attacker now holds the agent&apos;s key
      </div>
      {step.attacks.map((a) => (
        <div key={a.label} className="flex flex-col gap-4">
          <Turn who="Attacker">
            <p className="m-0 self-start break-all rounded-[18px] rounded-tl-md bg-[#3A1414] px-4 py-2.5 text-[16px] text-[#FFD0C6] sm:break-words">{a.label}</p>
          </Turn>
          <Turn who="Vault">
            <Verdict ok={false} text={`No. ${a.reason}`} code={a.code} tx={a.tx} />
            {!a.tx && <span className="pl-[26px] text-[13.5px] text-[#8A98B5]">Refused in a dry run, so there is no transaction.</span>}
            {a.paused && <span className="pl-[26px] text-[14.5px] text-[#FBBF24]">That was the third block in a row, so I paused this task.</span>}
          </Turn>
        </div>
      ))}
      {step.after && (
        <div className="mt-2 flex items-center gap-4 rounded-2xl border border-[#3CE0AE]/50 bg-[#06281F] p-5 motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-95">
          <ShieldCheck aria-hidden="true" className="size-9 shrink-0 text-[#3CE0AE]" strokeWidth={1.6} />
          <span className="flex flex-col">
            <span className="text-[23px] font-medium leading-tight tracking-[-0.02em]">Nothing was stolen</span>
            <span className="text-[14.5px] text-[#A9E8D3]">The vault held {fmt(step.before)} before the attack, and holds {fmt(step.after)} now.</span>
          </span>
        </div>
      )}
    </>
  );
}
