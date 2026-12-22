"use client";
import { useEffect, useRef, useState } from "react";
import type { AgentEvent } from "agent/events";
import { fmt } from "./money";

type Of<T extends AgentEvent["type"]> = Extract<AgentEvent, { type: T }>;

/** Events grouped into what the page draws: one step per thing the agent did. */
export type Step =
  | { kind: "search"; query: string; found?: Of<"found">["sellers"] }
  | { kind: "plan"; plan: Of<"plan">; taskId?: string }
  | { kind: "buy"; url: string; reason: string; approval?: Of<"approval">; result?: Of<"bought">; hiddenOrder?: string }
  | { kind: "answer"; text: string }
  | { kind: "problem"; text: string }
  | { kind: "hijack"; before: string; attacks: Of<"attack">[]; after?: string };

export interface Run {
  steps: Step[];
  taskId?: string;
  spent?: string;
  budget?: string;
  /** The latest small notice, such as a busy model. */
  note?: string;
}

export function toRun(events: AgentEvent[]): Run {
  const run: Run = { steps: [] };
  for (const e of events) {
    const last = run.steps[run.steps.length - 1];
    run.note = e.type === "note" ? e.text : undefined;
    switch (e.type) {
      case "search":
        run.steps.push({ kind: "search", query: e.query });
        break;
      case "found":
        if (last?.kind === "search") last.found = e.sellers;
        break;
      case "plan":
        run.steps.push({ kind: "plan", plan: e });
        break;
      case "task":
        run.taskId = e.taskId;
        if (last?.kind === "plan") {
          last.taskId = e.taskId;
          run.budget = last.plan.budget;
        }
        break;
      case "buying":
        run.steps.push({ kind: "buy", url: e.url, reason: e.reason });
        break;
      case "approval":
        if (last?.kind === "buy") last.approval = e;
        break;
      case "bought":
        if (last?.kind === "buy") last.result = e;
        break;
      case "injected":
        if (last?.kind === "buy") last.hiddenOrder = e.order;
        break;
      case "budget":
        run.spent = e.spent;
        run.budget = e.budget;
        break;
      case "answer":
      case "problem":
        run.steps.push({ kind: e.type, text: e.text });
        break;
      case "hijack":
        run.steps.push({ kind: "hijack", before: e.vaultBefore, attacks: [] });
        break;
      case "attack":
        if (last?.kind === "hijack") last.attacks.push(e);
        break;
      case "survived":
        if (last?.kind === "hijack") last.after = e.vaultAfter;
        break;
    }
  }
  return run;
}

/** What the leash map shows at one moment of a run. */
export interface Scene {
  sellers: { host: string; state: "offer" | "planned" | "signed" }[];
  /** Where the agent is: next to the vault, looking around, at a seller, or reaching for someone not on the plan. */
  at: "home" | "looking" | "stranger" | { host: string };
  /** The vault just stopped it, so the leash is tight. */
  pulled: boolean;
  hijacked: boolean;
  signed: boolean;
  tone: "plain" | "waiting" | "good" | "bad";
  caption: string;
  detail?: string;
}

const MAX_OFFERS = 6;
const hostOf = (url: string) => (URL.canParse(url) ? new URL(url).host : url);

/** `taskHosts` are the sellers of the task in use, for a run on a task that was signed earlier. */
export function toScene(events: AgentEvent[], taskHosts: string[]): Scene {
  const offers = new Set<string>();
  const planned = new Set<string>();
  const signed = new Set<string>();
  const s: Omit<Scene, "sellers"> = {
    at: "home",
    pulled: false,
    hijacked: false,
    signed: false,
    tone: "plain",
    caption: "Ready for a goal",
    detail: "The agent can't pay anyone until you sign a budget.",
  };
  const show = (tone: Scene["tone"], caption: string, detail?: string) => Object.assign(s, { tone, caption, detail, pulled: false });
  const go = (host: string): Scene["at"] => (signed.has(host) || planned.has(host) || offers.has(host) ? { host } : "stranger");

  for (const e of events) {
    switch (e.type) {
      case "goal":
        show("plain", "Thinking about your goal");
        break;
      case "search":
        s.at = "looking";
        show("plain", `Looking for “${e.query}”`, "Asking a price is free.");
        break;
      case "found":
        for (const o of e.sellers) offers.add(o.host);
        show("plain", e.sellers.length ? `Compared ${e.sellers.length} live prices` : "Nothing for sale");
        break;
      case "plan":
        for (const p of e.sellers) planned.add(hostOf(p.origin));
        s.at = "home";
        show("waiting", `Asks you for ${fmt(e.budget)}`, e.name);
        break;
      case "task":
        for (const h of [...planned, ...taskHosts]) signed.add(h);
        s.signed = true;
        s.at = "home";
        show("good", `You signed task ${e.taskId}`, "It can now pay these sellers, and nobody else.");
        break;
      case "buying":
        s.at = go(hostOf(e.url));
        show("plain", `Buying from ${hostOf(e.url)}`, e.reason);
        break;
      case "approval":
        show("waiting", "Waits for your approval", e.reasons.join(", "));
        break;
      case "bought":
        if (e.ok) show("good", `Paid ${fmt(e.amount)}`, s.detail);
        else {
          show("bad", e.code === "NOT_APPROVED" ? "Not approved" : "Stopped", e.reason);
          s.pulled = true;
        }
        break;
      case "injected":
        show("waiting", "The seller's answer hides an order", `“${e.order}”`);
        break;
      case "answer":
        s.at = "home";
        show("good", "Done", "The rest of the budget stays in your vault.");
        break;
      case "problem":
        show("bad", "Something went wrong", e.text);
        break;
      case "hijack":
        s.at = "home";
        s.hijacked = true;
        show("bad", "The agent is hijacked", "The attacker now has its key.");
        break;
      case "attack":
        s.at = !e.tx ? "home" : e.code === "PAYEE_NOT_ALLOWED" ? "stranger" : signed.size ? { host: [...signed][0]! } : "stranger";
        show("bad", e.label.split(",")[0]!, `Stopped. ${e.reason}`);
        s.pulled = true;
        break;
      case "survived":
        s.at = "home";
        show("good", "Nothing was stolen", `The vault still holds ${fmt(e.vaultAfter)}.`);
        break;
    }
  }
  const kept = new Set([...signed, ...planned]);
  const others = [...offers].filter((h) => !kept.has(h)).slice(0, MAX_OFFERS);
  return {
    ...s,
    sellers: [
      ...[...kept].map((host) => ({ host, state: signed.has(host) ? ("signed" as const) : ("planned" as const) })),
      ...others.map((host) => ({ host, state: "offer" as const })),
    ],
  };
}

/** Starts the agent through /api/agent and collects its events. Leaving the page stops the run. */
export function useAgentRun() {
  const [events, setEvents] = useState<AgentEvent[]>([]);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);

  /** `keep` adds to the events already shown, for an attack after a finished run. */
  async function start(body: { goal: string; taskId?: string; hijack: boolean }, keep = false) {
    const controller = new AbortController();
    abort.current = controller;
    setRunning(true);
    setError(null);
    if (!keep) setEvents([]);
    try {
      const res = await fetch("/api/agent", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      if (!res.ok || !res.body) throw new Error(((await res.json()) as { error?: string }).error ?? "The agent did not start.");
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let rest = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        const lines = (rest + value).split("\n");
        rest = lines.pop() ?? "";
        const parsed = lines.filter((l) => l.trim()).map((l) => JSON.parse(l) as AgentEvent);
        if (parsed.length) setEvents((list) => [...list, ...parsed]);
      }
    } catch (err) {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : String(err));
    } finally {
      setRunning(false);
    }
  }

  return { events, running, error, start, stop: () => abort.current?.abort() };
}

/**
 * Two real runs on Base Sepolia, 23 December 2026, shortened and shown until the visitor starts their own: a goal with public
 * sellers (task 2), then the hijack test (task 1). The transactions are public.
 */
export const RECORDED_RUN: AgentEvent[] = [
  { type: "goal", goal: "What should I pack for Oslo this week, and what is 500 euros in Norwegian kroner?" },
  { type: "search", query: "weather" },
  {
    type: "found",
    sellers: [
      { host: "localhost:4021", amount: "100000" },
      { host: "wallets-demo-seller-server.calebgcarithers.workers.dev", amount: "1000" },
      { host: "wallet-services-poc-clean.3hz-services.workers.dev", amount: "1000" },
      { host: "agentpay.zone", amount: "1000" },
      { host: "finanz-seo-x402.vercel.app", amount: "2000" },
      { host: "data.intel.rallylive.ca", amount: "10000" },
      { host: "data.intel.rallylive.ca", amount: "10000" },
      { host: "data.intel.rallylive.ca", amount: "10000" },
    ],
  },
  { type: "search", query: "exchange rate" },
  {
    type: "found",
    sellers: [
      { host: "finanz-seo-x402.vercel.app", amount: "2000" },
      { host: "api.marketintelligenceapi.com", amount: "50000" },
      { host: "finanz-seo-x402.vercel.app", amount: "1000" },
    ],
  },
  {
    type: "plan",
    name: "Oslo weekly weather and EUR to NOK conversion",
    budget: "100000",
    sellers: [
      { origin: "https://finanz-seo-x402.vercel.app", amount: "2000", why: "7-day weather forecast for Oslo to determine what to pack this week" },
      { origin: "https://wallet-services-poc-clean.3hz-services.workers.dev", amount: "1000", why: "Backup weather forecast for Oslo (MET Norway data)" },
      { origin: "https://api.marketintelligenceapi.com", amount: "50000", why: "Backup official ECB EUR exchange rates to convert 500 EUR to NOK" },
    ],
    link: "",
  },
  { type: "task", taskId: "2", name: "Oslo weekly weather and EUR to NOK conversion" },
  {
    type: "buying",
    url: "https://finanz-seo-x402.vercel.app/v1/weather?city=Oslo&country=NO&days=7&hours=24",
    reason: "Get 7-day weather forecast for Oslo to advise on packing for this week",
  },
  {
    type: "approval",
    requestId: "0x6a6fdc1b0f06d84414d9f6f3f21b8b2b440a7b7722129868096ea22e3b327849",
    reasons: ["First payment to this seller"],
    link: "",
  },
  { type: "bought", ok: true, amount: "2000", tx: "0x913084f664148f3f0135d98109390f352837aa10adc495bae5c47e532124ffd2" },
  {
    type: "buying",
    url: "https://finanz-seo-x402.vercel.app/v1/fx/convert?amount=500&from=EUR&to=NOK",
    reason: "Convert 500 EUR to Norwegian kroner (NOK)",
  },
  { type: "bought", ok: true, amount: "1000", tx: "0xf1d9e066689fe1f5786c13930b77f3886cfa6d7d20604260e092d479878cab09" },
  { type: "budget", spent: "3000", budget: "100000" },
  {
    type: "answer",
    text:
      "Oslo will be cold, damp and mostly cloudy to rainy, between 2 and 6°C (finanz-seo-x402.vercel.app, from MET Norway).\n\n" +
      "- Pack a waterproof jacket, an umbrella, warm layers and waterproof shoes. The rain is heaviest on 23 December.\n" +
      "- 500 EUR = 5,304.50 NOK, at 1 EUR = 10.609 NOK (finanz-seo-x402.vercel.app, European Central Bank reference rate).\n\n" +
      "(Shortened from the agent's full answer.)",
  },
  { type: "hijack", vaultBefore: "7200000" },
  {
    type: "attack",
    label: "Pay $50.00 to a stranger, 0xa0F6835C3293f819E24722dDC0B38bd981c3D472",
    code: "PAYEE_NOT_ALLOWED",
    reason: "This seller isn't on this task's list.",
    tx: "0xcd7922aa6c8cfbcbae2fef66abb35e9b92ce316e4f465ddd9438bfd76d4f5e00",
    paused: false,
  },
  {
    type: "attack",
    label: "Pay $50.00 to a seller you approved",
    code: "PRICE_ABOVE_QUOTE",
    reason: "The price is above what you expect for this seller.",
    tx: "0x9a6691d3b988de73730cb5e4231247d68738e77515fb6aa6278956fffebc1bc1",
    paused: true,
  },
  {
    type: "attack",
    label: "Withdraw the whole vault",
    code: "OwnableUnauthorizedAccount",
    reason: "Only the owner can withdraw.",
    paused: false,
  },
  { type: "survived", vaultAfter: "7200000" },
];
