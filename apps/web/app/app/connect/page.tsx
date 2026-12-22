"use client";
import { useState } from "react";
import type { Address } from "viem";
import { Card, NeedVault, PageHeader } from "@/components/ui/bits";
import { indexerUrl, short } from "@/lib/chain";
import { useTasks, useVaultRow } from "@/lib/indexer";
import { fmt } from "@/lib/money";

const AGENTS = [
  { id: "claude", label: "Claude Desktop", file: "claude_desktop_config.json" },
  { id: "cursor", label: "Cursor", file: ".cursor/mcp.json" },
  { id: "sdk", label: "@leash/sdk (TS)", file: "your agent (TypeScript)" },
  { id: "node", label: "Custom (Node MCP)", file: "your agent (Node)" },
] as const;
type AgentId = (typeof AGENTS)[number]["id"];

const TOOLS = [
  ["leash_fetch", "Call a paid API; on 402 the vault checks your rules, then pays over x402"],
  ["leash_budget", "Budget, spent, reserved and remaining; daily cap and today's usage"],
  ["leash_status", "Task state, and whether a pending approval was approved, rejected or expired"],
  ["leash_flag_dispute", "Flag a bad response for your review; never moves money"],
  ["leash_history", "Recent payments, so the agent can explain its spending"],
];
const LOCKED = ["Create or edit tasks", "Change limits or seller lists", "Approve its own payments", "Unfreeze the vault", "Withdraw or refund"];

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
  const tasks = useTasks(vault);
  const vaultRow = useVaultRow(vault);
  const [agent, setAgent] = useState<AgentId>("claude");
  const [taskId, setTaskId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const open = (tasks.data ?? []).filter((t) => !t.closed);
  const task = open.find((t) => t.taskId === taskId) ?? open[0];
  const localSeller = !!task?.sellers.some((s) => /^https?:\/\/(localhost|127\.)/.test(s.origin));
  const text = config(agent, vault, task?.taskId ?? "<task id>", localSeller);
  const agentKey = task ? vaultRow.data?.agents[task.agentId] : undefined;
  const file = AGENTS.find((a) => a.id === agent)!.file;

  return (
    <>
      <PageHeader title="Connect your agent" sub="Give any MCP agent a Leash wallet. It can pay, but it can never loosen its own leash." />
      <div className="flex flex-wrap items-start gap-5">
        <section className="flex min-w-0 flex-[3_1_560px] flex-col gap-4">
          <Card>
            <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-teal">1 · Choose your agent</span>
            <div className="flex flex-wrap gap-2">
              {AGENTS.map((a) => (
                <button key={a.id} type="button" onClick={() => { setAgent(a.id); setCopied(false); }}
                  className={`cursor-pointer rounded-md border px-4 py-2 font-mono text-[12px] font-medium transition-colors ${a.id === agent ? "border-[#2C4CFD] bg-[#2C4CFD] text-white" : "border-white/10 bg-[#06070B] text-white/65 hover:border-white/25 hover:text-white"}`}>
                  {a.label}
                </button>
              ))}
            </div>
          </Card>
          <Card>
            <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-teal">2 · Pick the task it works on</span>
            <select aria-label="Task" value={task?.taskId ?? ""} onChange={(e) => { setTaskId(e.target.value); setCopied(false); }}
              className="max-w-[520px] rounded-lg border border-white/15 bg-[#06070B] px-3 py-[11px] text-sm text-white">
              {open.length === 0 && <option value="">No open tasks yet</option>}
              {open.map((t) => (
                <option key={t.id} value={t.taskId}>{t.name} · {fmt(t.budget)} budget</option>
              ))}
            </select>
          </Card>
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-teal">3 · Paste this into {file}</span>
              <button type="button" onClick={() => { void navigator.clipboard.writeText(text); setCopied(true); }}
                className="cursor-pointer rounded-lg border border-[#2C4CFD]/60 bg-[#2C4CFD] px-3.5 py-2 text-[12.5px] font-medium text-white hover:bg-[#3d5dfe]">
                {copied ? "Copied ✓" : "Copy"}
              </button>
            </div>
            <pre className="m-0 overflow-x-auto whitespace-pre rounded-xl border border-white/10 bg-[#06070B] p-[18px] font-mono text-[12.5px] leading-relaxed text-[#D7E3FF]">{text}</pre>
            <span className="text-xs text-[#7E8CA8]">
              Replace {AGENT_KEY} with the agent&apos;s private key on the machine that runs the agent. Leash never sees or stores it.
            </span>
            <div className="flex items-start gap-2.5 rounded-lg border border-[#2C4CFD]/35 bg-[#0B43A2]/22 px-3.5 py-3">
              <span className="text-[13px] leading-normal text-[#D7E5FF]">
                This key can only ask the vault to approve a payment. If it leaks, the most anyone can spend is this task&apos;s budget, at your prices, and only to the sellers you approved.
              </span>
            </div>
          </Card>
        </section>

        <section className="flex min-w-0 flex-[2_1_320px] flex-col gap-3.5">
          <Card>
            <h2 className="m-0 text-base font-bold">Agent</h2>
            <div className="flex justify-between gap-2 text-[13px]"><span className="text-sub">Agent key (public)</span><span>{agentKey ? short(agentKey) : "…"}</span></div>
            <a href="/app/rules" className="text-[13px] font-semibold">Rotate key in Rules</a>
          </Card>
          <Card>
            <h2 className="m-0 text-base font-bold">Tools your agent gets</h2>
            {TOOLS.map(([name, desc]) => (
              <div key={name} className="flex flex-col gap-0.5">
                <span className="text-[13px] font-bold text-teal">{name}</span>
                <span className="text-xs text-sub">{desc}</span>
              </div>
            ))}
          </Card>
          <section className="flex flex-col gap-2.5 rounded-xl border border-white/10 bg-[#07080D] px-5 py-[18px] text-white">
            <span className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-[#6F8BFF]">Not included, by design</span>
            {LOCKED.map((l) => (
              <span key={l} className="flex items-center gap-2 text-[13px] text-[#B8C4DC]"><span className="text-[#FF8A65]">✕</span>{l}</span>
            ))}
          </section>
        </section>
      </div>
    </>
  );
}
