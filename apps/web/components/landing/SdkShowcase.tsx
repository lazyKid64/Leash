"use client";
import { useState } from "react";
import Link from "next/link";

const TABS = [
  {
    id: "vercel",
    label: "Vercel AI SDK",
    badge: "generateText({ tools })",
    code: `import { generateText } from "ai";
import { openai } from "@ai-sdk/openai";
import { createLeashClient, createVercelAiTools } from "@leash/sdk";

const leash = createLeashClient({
  vault: "0xYourVault...",
  taskId: 1,
  agentKey: process.env.LEASH_AGENT_KEY as \`0x\${string}\`,
  rpc: process.env.BASE_SEPOLIA_RPC!,
});

const { text } = await generateText({
  model: openai("gpt-4o-mini"),
  tools: createVercelAiTools(leash),
  prompt: "Fetch the 5-day forecast from https://clima.example/forecast",
});`,
  },
  {
    id: "openai",
    label: "OpenAI Tools",
    badge: "Function Calling",
    code: `import OpenAI from "openai";
import { createLeashClient, createOpenAiTools } from "@leash/sdk";

const leash = createLeashClient({
  vault: "0xYourVault...",
  taskId: 1,
  agentKey: process.env.LEASH_AGENT_KEY as \`0x\${string}\`,
  rpc: process.env.BASE_SEPOLIA_RPC!,
});

const { definitions, executeToolCall } = createOpenAiTools(leash);
// Pass \`definitions\` to client.chat.completions.create({ tools: definitions })
// Dispatch tool calls with:
const result = await executeToolCall("leash_fetch", {
  url: "https://clima.example/forecast",
  intent: "Compare 3-day rain odds for trip planning",
});`,
  },
  {
    id: "session",
    label: "Session Vouchers",
    badge: "Sub-second offchain",
    code: `import { createLeashClient } from "@leash/sdk";

const leash = createLeashClient({
  vault: "0xYourVault...",
  taskId: 1,
  agentKey: process.env.LEASH_AGENT_KEY as \`0x\${string}\`,
  rpc: process.env.BASE_SEPOLIA_RPC!,
  sessionAddress: "0xYourLeashSession...",
});

// Signs an offchain ERC-1271 voucher from a capped sub-vault clone
const res = await leash.fetch({
  url: "https://clima.example/tick",
  intent: "Stream live weather ticks under $0.50 session cap",
});`,
  },
] as const;

type TabId = (typeof TABS)[number]["id"];

export function SdkShowcase() {
  const [tab, setTab] = useState<TabId>("vercel");
  const [copied, setCopied] = useState(false);
  const active = TABS.find((t) => t.id === tab) ?? TABS[0];

  function copy() {
    void navigator.clipboard.writeText(active.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <section id="sdk" className="border-t border-line bg-white px-5 py-20 sm:px-8">
      <div className="mx-auto grid max-w-[1240px] items-start gap-10 lg:grid-cols-[1fr_1.25fr]">
        <div className="flex flex-col gap-5">
          <span className="lm-label text-teal">Drop-in TypeScript SDK</span>
          <h2 className="lm-display m-0 text-[clamp(36px,4.5vw,56px)] tracking-[-0.02em] text-ink" style={{ lineHeight: 0.98 }}>
            Plug in via MCP or <span className="text-teal">@leash/sdk</span>.
          </h2>
          <p className="m-0 max-w-[44ch] font-mono text-[14px] leading-[1.7] text-ink-2">
            Drop onchain spending limits, AP2 intent binding, and sub-second LeashSession vouchers straight into Vercel AI or OpenAI agents in ten lines of TypeScript.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <span className="rounded-full border border-line bg-teal-wash px-3 py-1.5 font-mono text-xs text-teal-dark">npm i @leash/sdk</span>
            <span className="rounded-full border border-line bg-bg px-3 py-1.5 font-mono text-xs text-ink-2">EIP-712 Session Vouchers</span>
            <span className="rounded-full border border-line bg-bg px-3 py-1.5 font-mono text-xs text-ink-2">AP2 intentHash</span>
          </div>
          <div className="flex flex-wrap gap-4 pt-2">
            <Link href="/docs/guides/sdk" className="lm-label text-teal hover:underline">
              Read SDK guide →
            </Link>
            <Link href="/app/playground" className="lm-label text-ink hover:underline">
              Try Attack vs Defend →
            </Link>
          </div>
        </div>

        <div className="min-w-0 overflow-hidden rounded-2xl border border-line bg-ink text-teal-wash shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgba(230,244,241,0.14)] px-4 py-3">
            <div className="flex flex-wrap gap-1.5">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => { setTab(t.id); setCopied(false); }}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 font-mono text-xs font-semibold transition-colors ${
                    t.id === tab
                      ? "bg-teal text-white"
                      : "bg-transparent text-teal-wash/70 hover:bg-white/10 hover:text-teal-wash"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-3">
              <span className="hidden font-mono text-[11px] text-teal-light sm:inline">{active.badge}</span>
              <button
                type="button"
                onClick={copy}
                className="cursor-pointer rounded-md border border-[rgba(230,244,241,0.22)] bg-white/5 px-2.5 py-1 font-mono text-[11px] text-teal-wash hover:bg-white/15"
              >
                {copied ? "Copied ✓" : "Copy"}
              </button>
            </div>
          </div>
          <pre className="m-0 overflow-x-auto p-5 font-mono text-[12.5px] leading-[1.65] text-teal-wash">
            <code>{active.code}</code>
          </pre>
        </div>
      </div>
    </section>
  );
}
