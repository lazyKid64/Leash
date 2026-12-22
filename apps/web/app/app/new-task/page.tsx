"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getAddress, isAddress, keccak256, toBytes, type Address } from "viem";
import { leashVaultAbi } from "shared";
import { ErrorText, NeedVault, PageHeader, Primary, Secondary } from "@/components/ui/bits";
import { useVaultRow, type KytRow } from "@/lib/indexer";
import { fmt, toUnits } from "@/lib/money";
import { useTx } from "@/lib/tx";
import { useVaultConfig } from "@/lib/vault";

interface SellerDraft {
  origin: string;
  payTo: string;
  price: string;
  probing: boolean;
  note: string | null;
  kyt?: KytRow | null;
}

const TEMPLATE = { name: "Trip research", budget: "5.00", hours: "2", threshold: "2.00", perMinute: "10", tolerance: "10" };
const blank = { name: "", budget: "", hours: "", threshold: "", perMinute: "", tolerance: "10" };
const field = "w-full rounded-lg border border-white/15 bg-[#06070B] px-3 py-2.5 text-sm text-white placeholder:text-white/35 focus:border-[#2C4CFD] focus:outline-none";

export default function NewTaskPage() {
  return <NeedVault>{(vault) => <NewTask vault={vault} />}</NeedVault>;
}

function NewTask({ vault }: { vault: Address }) {
  const router = useRouter();
  const tx = useTx();
  const cfg = useVaultConfig(vault);
  const vaultRow = useVaultRow(vault);
  const [f, setF] = useState(blank);
  const [agentId, setAgentId] = useState("1");
  const [sellers, setSellers] = useState<SellerDraft[]>([]);
  const [url, setUrl] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  const [dailyCap, defThreshold, defPerMinute] = cfg.data ?? [];
  const agents = Object.entries(vaultRow.data?.agents ?? {});
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  /** Adds a row at once, then fills it with the price the seller itself quotes. */
  async function addSeller(sellerUrl: string) {
    const draft: SellerDraft = { origin: "", payTo: "", price: "", probing: true, note: null };
    setSellers((list) => [...list, draft]);
    const res = await fetch(`/api/probe?url=${encodeURIComponent(sellerUrl)}&vault=${vault}`);
    const body = await res.json();
    setSellers((list) =>
      list.map((s) =>
        s !== draft
          ? s
          : res.ok
            ? { origin: body.origin, payTo: getAddress(body.payTo), price: fmt(body.amount).slice(1), probing: false, note: body.description, kyt: body.kyt ?? null }
            : { ...s, origin: safeOrigin(sellerUrl), probing: false, note: body.error ?? "Probe failed. Fill in the address and price." },
      ),
    );
  }

  // A plan from the agent (pnpm agent) arrives in the link. It only fills in the form: prices are read again
  // from the sellers, and nothing happens until the owner signs.
  const [proposed, setProposed] = useState(false);
  const planRead = useRef(false);
  useEffect(() => {
    if (planRead.current) return;
    planRead.current = true;
    const plan = readPlan(new URLSearchParams(window.location.search).get("plan"));
    if (!plan) return;
    setProposed(true);
    setF({ ...TEMPLATE, name: plan.name, budget: plan.budget });
    for (const s of plan.sellers) void addSeller(s);
  });

  function editSeller(i: number, patch: Partial<SellerDraft>) {
    setSellers((list) => list.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  }

  async function submit() {
    setProblem(null);
    try {
      if (!f.name.trim()) throw new Error("Give the task a name.");
      const budget = toUnits(f.budget);
      const threshold = toUnits(f.threshold);
      if (!/^\d+$/.test(f.perMinute) || Number(f.perMinute) < 1) throw new Error("Payments per minute must be a whole number.");
      const perMinute = BigInt(f.perMinute);
      if (!/^\d+(\.\d+)?$/.test(f.hours) || Number(f.hours) <= 0) throw new Error("Expiry must be a number of hours.");
      const tolBps = Math.round(Number(f.tolerance) * 100);
      if (!Number.isFinite(tolBps) || tolBps < 0 || tolBps > 10_000) throw new Error("Tolerance must be between 0 and 100%.");
      if (dailyCap !== undefined && budget > dailyCap) throw new Error(`Budget is above your daily cap (${fmt(dailyCap)}).`);
      if (defThreshold !== undefined && threshold > defThreshold)
        throw new Error(`Approval amount is above your default (${fmt(defThreshold)}). Tasks can only be stricter.`);
      if (defPerMinute !== undefined && perMinute > defPerMinute)
        throw new Error(`Payments per minute is above your default (${defPerMinute}).`);
      if (sellers.length === 0) throw new Error("Add at least one seller.");
      for (const s of sellers) {
        if (!isAddress(s.payTo)) throw new Error(`Seller ${s.origin || "?"} needs a 0x address.`);
        if (!s.origin) throw new Error("Every seller needs an origin.");
      }
      const expiry = BigInt(Math.floor(Date.now() / 1000 + Number(f.hours) * 3600));
      const params = {
        name: f.name.trim(),
        agentId: BigInt(agentId),
        budget,
        expiry,
        approvalThreshold: threshold,
        maxPerMinute: perMinute,
        sellers: sellers.map((s) => getAddress(s.payTo)),
        originHashes: sellers.map((s) => keccak256(toBytes(s.origin))),
        origins: sellers.map((s) => s.origin),
        maxPrices: sellers.map((s) => toUnits(s.price)),
        tolBps: sellers.map(() => tolBps),
      };
      if (await tx.send([{ address: vault, abi: leashVaultAbi, functionName: "createTask", args: [params] }])) {
        // Opened from the Agent page: close this tab, so the owner is back where the agent is working.
        if (proposed && window.opener) window.close();
        else router.push("/app/live");
      }
    } catch (err) {
      setProblem(err instanceof Error ? err.message : String(err));
    }
  }

  const maxLoss = (() => {
    try {
      return fmt(toUnits(f.budget || "0"));
    } catch {
      return "$0.00";
    }
  })();

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="New task" sub="Give your agent a budget for one job. When the job ends, the rest is locked again.">
        <button type="button" onClick={() => setF(TEMPLATE)} className="cursor-pointer rounded-md border border-white/15 bg-[#0B0C10] px-3.5 py-2 font-mono text-[12px] font-medium text-[#9FC7FF] transition-colors hover:border-[#2C4CFD] hover:text-white">
          Template: Trip research
        </button>
      </PageHeader>
      <section className="flex min-w-0 flex-col gap-6 rounded-xl border border-white/10 bg-[#0B0C10] p-8 text-white">
        {proposed && (
          <p className="m-0 rounded-xl border border-[#FBBF24]/40 bg-[#FBBF24]/10 px-4 py-3 text-sm leading-relaxed text-[#FDE68A]">
            Your agent wrote this plan. Check the budget and every seller before you sign. Prices come from the sellers,
            not from the agent.
          </p>
        )}
        {/* The task in one sentence, filled in as the fields below change. */}
        <p className="m-0 rounded-xl border border-[#2C4CFD]/35 bg-[#0B43A2]/22 px-4 py-3 text-[15px] leading-relaxed text-[#D7E5FF]">
          Let my agent spend up to <Fill value={f.budget && `$${f.budget}`} /> on <Fill value={f.name} />, ask me above{" "}
          <Fill value={f.threshold && `$${f.threshold}`} />, for <Fill value={f.hours && `${f.hours} hours`} />, at most{" "}
          <Fill value={f.perMinute && `${f.perMinute} payments a minute`} />.
        </p>

        <Step n={1} title="Job and agent">
          <div className="grid gap-3 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <Field label="Task name">
              <input aria-label="Task name" className={field} value={f.name} onChange={set("name")} placeholder="Trip research" />
            </Field>
            <Field label="Agent">
              <select aria-label="Agent" value={agentId} onChange={(e) => setAgentId(e.target.value)} className={field}>
                {agents.map(([id, key]) => (
                  <option key={id} value={id}>Agent {id} · {key.slice(0, 6)}…{key.slice(-4)}</option>
                ))}
              </select>
            </Field>
          </div>
        </Step>

        <Step n={2} title="Limits">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Field label="Budget" prefix="$">
              <input aria-label="Budget" className={field} value={f.budget} onChange={set("budget")} placeholder="5.00" />
            </Field>
            <Field label="Ask me above" prefix="$">
              <input aria-label="Approval threshold" className={field} value={f.threshold} onChange={set("threshold")} placeholder="2.00" />
            </Field>
            <Field label="Runs for" suffix="hours">
              <input aria-label="Expires in hours" className={field} value={f.hours} onChange={set("hours")} placeholder="2" />
            </Field>
            <Field label="At most" suffix="a minute">
              <input aria-label="Payments per minute" className={field} value={f.perMinute} onChange={set("perMinute")} placeholder="10" />
            </Field>
          </div>
        </Step>

        <Step n={3} title="Sellers it may pay">
          <div className="flex flex-wrap gap-2">
            <input
              aria-label="Seller URL"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://seller.example/api/paid-route"
              className={`${field} min-w-0 flex-1`}
            />
            <button type="button" onClick={() => { void addSeller(url); setUrl(""); }} disabled={!url} className="cursor-pointer rounded-lg border border-white/15 bg-[#121521] px-3.5 py-2.5 text-sm font-medium text-white transition-colors hover:border-[#2C4CFD] disabled:opacity-50">
              + Add seller
            </button>
          </div>
          {sellers.length > 0 && (
            <div className="flex flex-col gap-2.5">
              <span className="text-sm font-semibold">
                Expected price per call <span className="font-normal text-[#7E8CA8]">(price guard, tolerance </span>
                <input aria-label="Tolerance percent" value={f.tolerance} onChange={set("tolerance")} className="w-12 rounded-md border border-white/15 bg-[#06070B] px-1.5 text-center text-sm text-white" />
                <span className="font-normal text-[#7E8CA8]">%)</span>
              </span>
              {sellers.map((s, i) => (
                <div key={i} className="flex flex-wrap items-center gap-3 text-sm">
                  <span className="w-[200px] truncate font-semibold" title={s.origin}>{s.probing ? "Probing…" : s.origin || "?"}</span>
                  <input aria-label="Seller address" value={s.payTo} onChange={(e) => editSeller(i, { payTo: e.target.value.trim() })} placeholder="0x seller address" className="w-[200px] rounded-lg border border-white/15 bg-[#06070B] px-2.5 py-2 text-white" />
                  <span>$</span>
                  <input aria-label="Expected price" value={s.price} onChange={(e) => editSeller(i, { price: e.target.value })} className="w-[90px] rounded-lg border border-white/15 bg-[#06070B] px-2.5 py-2 text-white" />
                  <span className="text-xs text-[#7E8CA8]">blocked above {priceCap(s.price, f.tolerance)}</span>
                  {s.kyt && (
                    <span
                      className={`rounded border px-2 py-0.5 font-mono text-[11px] font-medium ${
                        s.kyt.riskLevel === "high"
                          ? "border-[#EF4444]/40 bg-[#EF4444]/15 text-[#FF8A65]"
                          : s.kyt.riskLevel === "caution"
                            ? "border-[#FBBF24]/40 bg-[#FBBF24]/15 text-[#FBBF24]"
                            : "border-[#00D294]/35 bg-[#00D294]/14 text-[#00D294]"
                      }`}
                    >
                      {s.kyt.riskLevel === "clean"
                        ? "No reports"
                        : `${s.kyt.riskLevel === "high" ? "High risk" : "Caution"} · ${s.kyt.confirmedDisputes} disputes, ${s.kyt.autoBlocks + s.kyt.vaultBlocks} blocks`}
                    </span>
                  )}
                  <button type="button" onClick={() => setSellers(sellers.filter((_, j) => j !== i))} className="cursor-pointer text-xs text-red">Remove</button>
                  {s.note && <span className="basis-full text-xs text-sub">{s.note}</span>}
                </div>
              ))}
            </div>
          )}
        </Step>

        <div className="flex flex-wrap items-center gap-3 border-t border-white/10 pt-6">
          <Primary onClick={submit} disabled={tx.pending} faceClassName="rounded-[8px] px-5 py-2.5 text-[14.5px]">
            {tx.pending ? "Confirming…" : "Confirm with passkey"}
          </Primary>
          <Secondary onClick={() => router.push("/app/live")} faceClassName="rounded-[8px] px-5 py-2.5 text-[14.5px]">
            Cancel
          </Secondary>
        </div>
        <ErrorText error={problem ?? tx.error} />
      </section>

      <section className="grid min-w-0 gap-3.5 lg:grid-cols-2">
        <div
          className="flex flex-col gap-2 rounded-xl border border-[#2C4CFD]/40 p-6 text-white"
          style={{
            background: "linear-gradient(135deg, rgba(11, 67, 162, 0.52) 0%, #0B0C10 78%)",
          }}
        >
          <span className="text-[13px] text-[#9FC7FF]">Most you can lose if the agent is hacked</span>
          <span className="text-[40px] font-medium tabular-nums text-white">{maxLoss}</span>
          <span className="text-[13px] leading-normal text-[#B8C4DC]">
            And only to the {sellers.length} seller{sellers.length === 1 ? "" : "s"} you picked.
            {f.threshold && ` Payments above $${f.threshold} still need your approval.`}
          </span>
        </div>
        <div className="flex flex-col gap-2.5 rounded-xl border border-white/10 bg-[#0B0C10] p-5 text-sm text-white">
          <span className="font-medium">Your hard limits still apply</span>
          <div className="flex justify-between text-[#B8C4DC]"><span>Daily maximum</span><span>{dailyCap !== undefined ? fmt(dailyCap) : "…"}</span></div>
          <div className="flex justify-between text-[#B8C4DC]"><span>Default approval</span><span>{defThreshold !== undefined ? fmt(defThreshold) : "…"}</span></div>
          <div className="flex justify-between text-[#B8C4DC]"><span>Blocked sellers</span><span>{vaultRow.data?.blockedSellers.length ?? "…"}</span></div>
          <Link href="/app/rules" className="font-medium text-[#7FA4FF]">Edit rules</Link>
        </div>
      </section>
    </div>
  );
}

/** The agent's plan from the link, or null when there is none or it is malformed. */
function readPlan(raw: string | null): { name: string; budget: string; sellers: string[] } | null {
  try {
    const p = JSON.parse(raw ?? "null") as { name?: unknown; budget?: unknown; sellers?: unknown } | null;
    if (typeof p?.name !== "string" || typeof p.budget !== "string" || !Array.isArray(p.sellers)) return null;
    const sellers = p.sellers.filter((s): s is string => typeof s === "string").slice(0, 4);
    return { name: p.name.slice(0, 60), budget: p.budget, sellers };
  } catch {
    return null;
  }
}

/** One numbered step of the form, ruled off from the one above. */
function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3 border-t border-line pt-5">
      <span className="flex items-center gap-2.5 text-[15px] font-semibold">
        <span className="flex size-6 items-center justify-center rounded-full bg-teal text-xs font-bold text-white">{n}</span>
        {title}
      </span>
      {children}
    </div>
  );
}

/** A labelled input, with an optional unit before or after the value. */
function Field({ label, prefix, suffix, children }: { label: string; prefix?: string; suffix?: string; children: React.ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5 text-xs text-sub">
      {label}
      <span className={`relative flex items-center text-ink ${prefix ? "[&>input]:pl-7" : ""} ${suffix ? "[&>input]:pr-20" : ""}`}>
        {prefix && <span className="pointer-events-none absolute left-3 z-10 text-sm text-sub">{prefix}</span>}
        {children}
        {suffix && <span className="pointer-events-none absolute right-3 z-10 text-sm text-sub">{suffix}</span>}
      </span>
    </label>
  );
}

/** A value in the summary sentence, or a blank while it is empty. */
function Fill({ value }: { value: string }) {
  return value ? <strong className="font-semibold">{value}</strong> : <span className="text-sub">___</span>;
}

function safeOrigin(raw: string) {
  try {
    return new URL(raw).origin;
  } catch {
    return "";
  }
}

function priceCap(price: string, tolerance: string) {
  try {
    const units = toUnits(price);
    return fmt((units * BigInt(10_000 + Math.round(Number(tolerance) * 100))) / 10_000n);
  } catch {
    return "?";
  }
}
