"use client";
import { useState } from "react";
import { Check, Copy, Lock } from "lucide-react";
import type { Address } from "viem";
import { BrandLogo, type BrandId } from "@/components/BrandLogo";
import { ConnectionArt } from "@/components/ConnectionArt";
import { Banner, Card, NeedVault, Pill } from "@/components/ui/bits";
import { indexerUrl, short } from "@/lib/chain";
import { useLiveUpdates, useTasks, useVaultRow, type TaskRow } from "@/lib/indexer";
import { fmt } from "@/lib/money";
import { sellerLabel, useViewRows } from "@/lib/rows";

const AGENTS = [
  { id: "claude", label: "Claude Desktop", short: "Claude", brand: "claude", also: [], how: "Add a config block", file: "claude_desktop_config.json" },
  { id: "cursor", label: "Cursor", short: "Cursor", brand: "cursor", also: [], how: "Add a config block", file: ".cursor/mcp.json" },
  { id: "sdk", label: "TypeScript SDK", short: "Your app", brand: "typescript", also: ["vercel", "openai"], how: "Vercel AI or OpenAI", file: "your agent (TypeScript)" },
  { id: "node", label: "Your own agent", short: "Your agent", brand: "node", also: ["mcp"], how: "Any MCP client", file: "your agent (Node)" },
] as const satisfies { id: string; label: string; short: string; brand: BrandId; also: BrandId[]; how: string; file: string }[];
type AgentId = (typeof AGENTS)[number]["id"];

const TOOLS = [
  ["leash_fetch", "Call a paid API. The vault checks your rules, then pays"],
  ["leash_simulate", "Check a price against the rules without paying"],
  ["leash_wait_approval", "Wait until you approve or reject a payment"],
  ["leash_tasks", "See the tasks on this vault and their budgets"],
  ["leash_budget", "Budget, spent and left, and today's usage"],
  ["leash_status", "Whether the task is open, paused or ended"],
  ["leash_flag_dispute", "Flag a bad response for you. Moves no money"],
  ["leash_history", "Recent payments, so it can explain its spending"],
];
const LOCKED = ["Create or edit tasks", "Change limits or sellers", "Approve its own payments", "Unfreeze the vault", "Withdraw the money"];

const AGENT_KEY = "<your agent key>";
const RPC = "<your Base Sepolia RPC URL>";

/** `localSeller`: the task lists a seller on this machine, which the agent refuses unless told to allow it. */
function config(agent: AgentId, vault: string, task: string, localSeller: boolean) {
  const env = {
    LEASH_VAULT: vault, LEASH_TASK: task, LEASH_AGENT_KEY: AGENT_KEY, LEASH_RPC: RPC, LEASH_INDEXER_URL: indexerUrl,
    ...(localSeller ? { LEASH_ALLOW_LOCAL: "1" } : {}),
  };
  if (agent === "sdk") {
    return `import { generateText } from "ai";
import { openai } from "@ai-sdk/openai";
import { createLeashClient, createVercelAiTools } from "@leash/sdk";

const leash = createLeashClient({
  vault: "${vault}",
  taskId: ${/^\d+$/.test(task) ? task : 1},
  agentKey: "${AGENT_KEY}",
  rpc: "${RPC}",
  indexerUrl: "${indexerUrl}",${localSeller ? "\n  allowLocal: true," : ""}
});

const { text } = await generateText({
  model: openai("gpt-4o-mini"),
  tools: createVercelAiTools(leash),
  prompt: "Fetch the weather forecast and explain the spend.",
});`;
  }
  if (agent === "node") {
    return `import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const client = new Client({ name: "my-agent", version: "1.0.0" });
await client.connect(
  new StdioClientTransport({
    command: "node",
    args: ["/absolute/path/to/Leash/packages/mcp/dist/index.js"],
    env: ${JSON.stringify(env, null, 2).replace(/\n/g, "\n    ")},
  }),
);

const result = await client.callTool({
  name: "leash_fetch",
  arguments: { url: "https://seller.example/api/paid-route" },
});`;
  }
  // Always the local build: the npm package called leash-mcp is not ours, and it would be handed the agent's key.
  const server = { command: "node", args: ["/absolute/path/to/Leash/packages/mcp/dist/index.js"], env };
  return JSON.stringify({ mcpServers: { leash: server } }, null, 2);
}

export default function ConnectPage() {
  return <NeedVault>{(vault) => <Connect vault={vault} />}</NeedVault>;
}

function Connect({ vault }: { vault: Address }) {
  useLiveUpdates(vault);
  const tasks = useTasks(vault);
  const vaultRow = useVaultRow(vault);
  const [agentId, setAgentId] = useState<AgentId>("claude");
  const [taskId, setTaskId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const agent = AGENTS.find((a) => a.id === agentId)!;
  const now = Math.floor(Date.now() / 1000);
  const works = (t: TaskRow) => !t.paused && Number(t.expiry) > now;
  // Tasks the agent can use right now come first.
  const open = (tasks.data ?? []).filter((t) => !t.closed).sort((a, b) => Number(works(b)) - Number(works(a)));
  const task = open.find((t) => t.taskId === taskId) ?? open[0];
  const localSeller = !!task?.sellers.some((s) => /^https?:\/\/(localhost|127\.)/.test(s.origin));
  const text = config(agentId, vault, task?.taskId ?? "<task id>", localSeller);
  const agentKey = task ? vaultRow.data?.agents[task.agentId] : undefined;

  return (
    <>
      <Banner className="flex flex-col gap-9 text-white">
        <div className="flex flex-col gap-1.5 text-center">
          <h1 className="m-0 text-[30px] font-medium tracking-[-0.025em]">Connect your agent</h1>
          <p className="m-0 text-balance text-[15.5px] leading-relaxed text-[#9FC7FF]">
            Give any MCP agent a Leash wallet. It can pay, but it can never loosen its own leash.
          </p>
        </div>
        <ConnectionArt brand={agent.brand} agent={agent.short} forbidden={LOCKED} />
      </Banner>

      <div role="radiogroup" aria-label="Choose your agent" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {AGENTS.map((a) => {
          const on = a.id === agentId;
          return (
            <button
              key={a.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => { setAgentId(a.id); setCopied(false); }}
              className={`relative flex cursor-pointer flex-col gap-4 rounded-xl border p-4 text-left text-white transition-[border-color,background-color,box-shadow] sm:p-5 ${
                on
                  ? "border-[#6F8BFF] bg-[#101A45] shadow-[0_0_34px_-8px_rgba(44,76,253,0.9)]"
                  : "border-white/10 bg-[#0B0C10] hover:border-[#2C4CFD] hover:bg-[#0D1326]"
              }`}
            >
              <span className="flex items-center justify-between gap-2">
                <BrandLogo id={a.brand} size={32} />
                <span className="flex items-center gap-2 opacity-80">{a.also.map((id) => <BrandLogo key={id} id={id} size={15} />)}</span>
              </span>
              <span className="flex flex-col gap-0.5">
                <span className="text-[16px] font-medium">{a.label}</span>
                <span className="text-[13px] text-[#8A98B5]">{a.how}</span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <Card>
          <div className="flex items-center justify-between gap-3">
            <h2 className="m-0 min-w-0 text-[17px] font-medium [overflow-wrap:anywhere]">Paste this into {agent.file}</h2>
            <button
              type="button"
              onClick={() => { void navigator.clipboard.writeText(text); setCopied(true); }}
              className="flex shrink-0 cursor-pointer items-center gap-2 rounded-lg border border-[#6F8BFF]/60 bg-[#2C4CFD] px-3.5 py-2 text-[13px] font-medium text-white hover:bg-[#3d5dfe]"
            >
              {copied ? <Check aria-hidden="true" className="size-4" strokeWidth={2.5} /> : <Copy aria-hidden="true" className="size-4" />}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
          <label className="flex flex-col gap-1.5 text-[13px] text-[#8A98B5]">
            Task it works on
            <select
              value={task?.taskId ?? ""}
              onChange={(e) => { setTaskId(e.target.value); setCopied(false); }}
              className="w-full rounded-lg border border-white/15 bg-[#06070B] px-3 py-[11px] text-sm text-white"
            >
              {open.length === 0 && <option value="">No open tasks yet</option>}
              {open.map((t) => (
                <option key={t.id} value={t.taskId}>
                  {t.name} · {fmt(t.budget)} budget{t.paused ? " (paused)" : works(t) ? "" : " (ended)"}
                </option>
              ))}
            </select>
          </label>
          {task && !works(task) && (
            <span className="text-[13px] text-[#FBBF24]">
              This task is {task.paused ? "paused" : "over"}, so the agent can&apos;t pay with it. <a href="/app/new-task">Create a new task</a>
            </span>
          )}
          <pre className="m-0 overflow-x-auto whitespace-pre rounded-xl border border-white/10 bg-[#06070B] p-[18px] font-mono text-[12.5px] leading-relaxed text-[#B8C4DC]">
            <Highlighted text={text} filled={vault} />
          </pre>
          <span className="text-[13px] leading-relaxed text-[#8A98B5]">
            <span className="text-[#9FC7FF]">Blue</span> is filled in for you. Replace what is <span className="text-[#FBBF24]">yellow</span> on the
            machine that runs the agent. Leash never sees or stores the key.
            {agentId === "sdk" && " Use the SDK inside this repository: the npm package with the same name is not ours."}
          </span>
        </Card>

        <div className="flex min-w-0 flex-col gap-5">
          <Heartbeat vault={vault} task={task} agent={agent.short} />
          <Card>
            <h2 className="m-0 text-[17px] font-medium">Its key</h2>
            <div className="flex items-center justify-between gap-2 text-[14px]">
              <span className="font-mono">{agentKey ? short(agentKey) : "…"}</span>
              <a href="/app/rules" className="text-[13px] font-medium">Replace it in Rules</a>
            </div>
            <span className="text-[13px] leading-relaxed text-[#8A98B5]">
              It can only ask the vault to pay. If it leaks, the most anyone can spend is {task ? `this task's ${fmt(task.budget)}` : "the task's budget"}, at
              your prices, and only with the sellers you approved.
            </span>
          </Card>
        </div>
      </div>

      <Card>
        <h2 className="m-0 text-[17px] font-medium">What it can do</h2>
        <div className="grid grid-cols-1 gap-x-8 sm:grid-cols-2 lg:grid-cols-4">
          {TOOLS.map(([name, desc]) => (
            <div key={name} className="flex flex-col gap-1 py-2.5">
              <span className="font-mono text-[13px] font-medium text-[#9FC7FF]">{name}</span>
              <span className="text-[13px] leading-snug text-[#B8C4DC]">{desc}</span>
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-3 border-t border-white/10 pt-4">
          <span className="text-[15px] font-medium">What it can never do</span>
          <div className="flex flex-wrap gap-2">
            {LOCKED.map((l) => (
              <span key={l} className="flex items-center gap-2 rounded-lg border border-[#EF4444]/35 bg-[#EF4444]/10 px-3 py-2 text-[13px] text-[#FFB4A6]">
                <Lock aria-hidden="true" className="size-3.5" strokeWidth={2.2} />
                {l}
              </span>
            ))}
          </div>
        </div>
      </Card>
    </>
  );
}

/** The config, with what we filled in and what the owner still has to fill in picked out. */
function Highlighted({ text, filled }: { text: string; filled: string }) {
  return text.split(new RegExp(`(${filled}|<[^<>\\n]+>|(?<=LEASH_TASK": ")\\d+|(?<=taskId: )\\d+)`)).map((part, i) =>
    i % 2 === 0 ? part : (
      <span key={i} className={part.startsWith("<") ? "text-[#FBBF24]" : "text-[#9FC7FF]"}>{part}</span>
    ),
  );
}

function ago(timestamp: string) {
  const s = Math.max(0, Math.floor(Date.now() / 1000) - Number(timestamp));
  return s < 60 ? "just now" : s < 3600 ? `${Math.floor(s / 60)} min ago` : s < 86_400 ? `${Math.floor(s / 3600)} h ago` : `${Math.floor(s / 86_400)} d ago`;
}

/** Real requests from this task's agent, as the vault logs them. New ones appear by themselves. */
function Heartbeat({ vault, task, agent }: { vault: Address; task: TaskRow | undefined; agent: string }) {
  const { rows } = useViewRows(vault);
  const mine = rows.filter((r) => r.taskId === task?.taskId).slice(0, 4);
  const heard = mine.length > 0;
  const seller = task?.sellers.find((s) => s.allowed);
  return (
    <Card className="flex-1">
      <div className="flex items-center justify-between gap-3">
        <h2 className="m-0 text-[17px] font-medium">Live connection</h2>
        <span className="relative flex size-2.5">
          <span className="absolute inline-flex size-full rounded-full opacity-70 motion-safe:animate-ping" style={{ background: heard ? "#3CE0AE" : "#FBBF24" }} />
          <span className="relative inline-flex size-2.5 rounded-full" style={{ background: heard ? "#3CE0AE" : "#FBBF24" }} />
        </span>
      </div>
      <div aria-live="polite" className="flex flex-1 flex-col gap-3">
        <span className="text-[19px] font-medium leading-snug tracking-[-0.015em]">
          {heard ? `This agent last asked ${ago(mine[0]!.timestamp)}` : "Listening for its first request"}
        </span>
        {heard ? (
          mine.map((r) => (
            <span key={r.id} className="flex items-center gap-3 border-t border-white/10 pt-3 text-[13.5px]">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-medium">{sellerLabel(r)}</span>
                <span className="truncate text-[12.5px] text-[#8A98B5]">{r.intent || r.why}</span>
              </span>
              <span className="tabular-nums">{fmt(r.amount)}</span>
              <Pill status={r.view} />
            </span>
          ))
        ) : (
          <span className="text-[13.5px] leading-relaxed text-[#B8C4DC]">
            Paste the config, restart {agent.replace("Your", "your")}, then ask it to buy something
            {seller ? <> from <span className="text-white">{sellerLabel(seller)}</span></> : ""}. Its first payment request shows up here by itself.
          </span>
        )}
      </div>
    </Card>
  );
}
