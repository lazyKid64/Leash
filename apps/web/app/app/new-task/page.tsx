"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getAddress, isAddress, keccak256, toBytes, type Address } from "viem";
import { leashVaultAbi } from "shared";
import { ErrorText, NeedVault, Primary } from "@/components/ui/bits";
import { useVaultRow } from "@/lib/indexer";
import { fmt, toUnits } from "@/lib/money";
import { useTx } from "@/lib/tx";
import { useVaultConfig } from "@/lib/vault";

interface SellerDraft {
  origin: string;
  payTo: string;
  price: string;
  probing: boolean;
  note: string | null;
}

const TEMPLATE = { name: "Trip research", budget: "5.00", hours: "2", threshold: "2.00", perMinute: "10", tolerance: "10" };
const blank = { name: "", budget: "", hours: "", threshold: "", perMinute: "", tolerance: "10" };
const inline =
  "rounded-t-md border-0 border-b-2 border-teal bg-teal-wash px-2 py-0.5 text-center text-[22px] font-semibold text-teal";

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

  async function addSeller() {
    const draft: SellerDraft = { origin: "", payTo: "", price: "", probing: true, note: null };
    const index = sellers.length;
    setSellers([...sellers, draft]);
    setUrl("");
    const res = await fetch(`/api/probe?url=${encodeURIComponent(url)}`);
    const body = await res.json();
    setSellers((list) =>
      list.map((s, i) =>
        i !== index
          ? s
          : res.ok
            ? { origin: body.origin, payTo: getAddress(body.payTo), price: fmt(body.amount).slice(1), probing: false, note: body.description }
            : { ...s, origin: safeOrigin(url), probing: false, note: body.error ?? "Probe failed. Fill in the address and price." },
      ),
    );
  }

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
        router.push("/app/live");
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
    <div className="flex flex-wrap items-start gap-7 py-3">
      <section className="flex min-w-0 flex-[1_1_560px] flex-col gap-7 rounded-2xl border border-line bg-white p-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1.5">
            <h1 className="m-0 text-[28px] font-bold">New task</h1>
            <span className="text-sm text-sub">Give your agent a budget for one job. When the job ends, the rest is locked again.</span>
          </div>
          <button type="button" onClick={() => setF(TEMPLATE)} className="cursor-pointer rounded-full border border-line-2 bg-white px-3.5 py-2 text-[13px] font-semibold text-teal">
            Template: Trip research
          </button>
        </div>

        <div className="flex flex-wrap items-baseline gap-x-2 text-[22px] leading-[2.1]">
          <span>Let my agent spend up to $</span>
          <input aria-label="Budget" className={`${inline} w-24`} value={f.budget} onChange={set("budget")} placeholder="5.00" />
          <span>on</span>
          <input aria-label="Task name" className={`${inline} w-[280px] max-w-full`} value={f.name} onChange={set("name")} placeholder="Trip research" />
          <span>, ask me above $</span>
          <input aria-label="Approval threshold" className={`${inline} w-24`} value={f.threshold} onChange={set("threshold")} placeholder="2.00" />
          <span>, for</span>
          <input aria-label="Expires in hours" className={`${inline} w-16`} value={f.hours} onChange={set("hours")} placeholder="2" />
          <span>hours, at most</span>
          <input aria-label="Payments per minute" className={`${inline} w-16`} value={f.perMinute} onChange={set("perMinute")} placeholder="10" />
          <span>payments a minute.</span>
        </div>

        <label className="flex items-center gap-3 text-sm">
          Agent
          <select value={agentId} onChange={(e) => setAgentId(e.target.value)} className="rounded-lg border border-line-2 bg-white px-2.5 py-2 text-sm">
            {agents.map(([id, key]) => (
              <option key={id} value={id}>Agent {id} · {key.slice(0, 6)}…{key.slice(-4)}</option>
            ))}
          </select>
        </label>

        <div className="flex flex-col gap-3">
          <span className="text-sm font-semibold">Sellers it may pay</span>
          <div className="flex flex-wrap gap-2">
            <input
              aria-label="Seller URL"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://seller.example/api/paid-route"
              className="min-w-0 flex-1 rounded-[10px] border border-line-2 px-3 py-2.5 text-sm"
            />
            <button type="button" onClick={addSeller} disabled={!url} className="cursor-pointer rounded-full border border-line-2 bg-white px-3.5 py-2.5 text-sm font-medium text-ink-2 disabled:opacity-50">
              + Add seller
            </button>
          </div>
        </div>

        {sellers.length > 0 && (
          <div className="flex flex-col gap-2.5">
            <span className="text-sm font-semibold">
              Expected price per call <span className="font-normal text-sub">(price guard, tolerance </span>
              <input aria-label="Tolerance percent" value={f.tolerance} onChange={set("tolerance")} className="w-12 rounded-md border border-line-2 px-1.5 text-center text-sm" />
              <span className="font-normal text-sub">%)</span>
            </span>
            {sellers.map((s, i) => (
              <div key={i} className="flex flex-wrap items-center gap-3 text-sm">
                <span className="w-[200px] truncate font-semibold" title={s.origin}>{s.probing ? "Probing…" : s.origin || "?"}</span>
                <input aria-label="Seller address" value={s.payTo} onChange={(e) => editSeller(i, { payTo: e.target.value.trim() })} placeholder="0x seller address" className="w-[200px] rounded-lg border border-line-2 px-2.5 py-2" />
                <span>$</span>
                <input aria-label="Expected price" value={s.price} onChange={(e) => editSeller(i, { price: e.target.value })} className="w-[90px] rounded-lg border border-line-2 px-2.5 py-2" />
                <span className="text-xs text-sub">blocked above {priceCap(s.price, f.tolerance)}</span>
                <button type="button" onClick={() => setSellers(sellers.filter((_, j) => j !== i))} className="cursor-pointer text-xs text-red">Remove</button>
                {s.note && <span className="basis-full text-xs text-sub">{s.note}</span>}
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap gap-3">
          <Primary onClick={submit} disabled={tx.pending} className="rounded-xl px-[22px] py-3.5 text-[15px]">
            {tx.pending ? "Confirming…" : "Confirm with passkey"}
          </Primary>
          <Link href="/app/live" className="rounded-xl border border-line-2 px-[18px] py-3.5 text-[15px] font-semibold text-ink">Cancel</Link>
        </div>
        <ErrorText error={problem ?? tx.error} />
      </section>

      <section className="flex min-w-0 flex-[1_1_300px] flex-col gap-3.5">
        <div className="flex flex-col gap-2 rounded-2xl bg-ink p-6 text-bg">
          <span className="text-[13px] text-[#B8C9C4]">Most you can lose if the agent is hacked</span>
          <span className="text-[40px] font-bold">{maxLoss}</span>
          <span className="text-[13px] leading-normal text-[#B8C9C4]">
            And only to the {sellers.length} seller{sellers.length === 1 ? "" : "s"} you picked.
            {f.threshold && ` Payments above $${f.threshold} still need your approval.`}
          </span>
        </div>
        <div className="flex flex-col gap-2.5 rounded-2xl border border-line bg-white p-5 text-sm">
          <span className="font-semibold">Your hard limits still apply</span>
          <div className="flex justify-between text-ink-2"><span>Daily maximum</span><span>{dailyCap !== undefined ? fmt(dailyCap) : "…"}</span></div>
          <div className="flex justify-between text-ink-2"><span>Default approval</span><span>{defThreshold !== undefined ? fmt(defThreshold) : "…"}</span></div>
          <div className="flex justify-between text-ink-2"><span>Blocked sellers</span><span>{vaultRow.data?.blockedSellers.length ?? "…"}</span></div>
          <Link href="/app/rules" className="font-semibold">Edit rules</Link>
        </div>
      </section>
    </div>
  );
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
