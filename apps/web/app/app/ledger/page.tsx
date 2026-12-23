"use client";
import { useState } from "react";
import type { Address } from "viem";
import { NeedVault, PageHeader, Pill, Secondary } from "@/components/ui/bits";
import { short, txLink } from "@/lib/chain";
import { useDemo } from "@/lib/demo";
import { useLiveUpdates, useTasks, useVaultRow } from "@/lib/indexer";
import { fmt } from "@/lib/money";
import { sellerLabel, useViewRows, type ViewRow } from "@/lib/rows";
import type { Status } from "@/lib/status";

const FILTERS = ["All", "Paid", "In escrow", "Waiting", "Blocked", "Returned", "Expired"] as const;
type Filter = (typeof FILTERS)[number];

export default function LedgerPage() {
  return <NeedVault>{(vault) => <Ledger vault={vault} />}</NeedVault>;
}

function time(ts: string) {
  const d = new Date(Number(ts) * 1000);
  const today = new Date();
  return d.toDateString() === today.toDateString()
    ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString([], { day: "numeric", month: "short" }) + " " + d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function Ledger({ vault }: { vault: Address }) {
  useLiveUpdates(vault);
  const { rows, isLoading, error } = useViewRows(vault);
  const vaultRow = useVaultRow(vault);
  const tasks = useTasks(vault);
  const demo = useDemo();
  const [filter, setFilter] = useState<Filter>("All");
  const [task, setTask] = useState("all");
  const taskName = (id: string) => tasks.data?.find((t) => t.taskId === id)?.name ?? `Task ${id}`;
  const agentName = (id: string) => {
    const t = tasks.data?.find((x) => x.taskId === id);
    if (!t) return "Agent";
    return vaultRow.data?.agentLabels?.[t.agentId] ?? `Agent ${t.agentId}`;
  };

  const visible = rows.filter(
    (r) => (filter === "All" || r.view === (filter as Status)) && (task === "all" || r.taskId === task),
  );

  function exportCsv() {
    const head = ["time", "seller", "task", "agent", "status", "why", "intent", "amount_usdc", "tx"];
    const lines = visible.map((r) =>
      [new Date(Number(r.timestamp) * 1000).toISOString(), sellerLabel(r), taskName(r.taskId), agentName(r.taskId), r.view, r.why, r.intent ?? "", fmt(r.amount).slice(1), r.txHash]
        // A leading quote mark stops a spreadsheet from running a seller's or agent's text as a formula.
        .map((v) => `"${String(v).replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`)
        .join(","),
    );
    const blob = new Blob([[head.join(","), ...lines].join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "leash-ledger.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <>
      <PageHeader title="Ledger" sub="Every payment attempt, including the ones the wallet refused.">
        <Secondary onClick={exportCsv} disabled={visible.length === 0}>Export CSV</Secondary>
      </PageHeader>

      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`cursor-pointer rounded-md border px-3.5 py-2 font-mono text-[12px] font-medium transition-colors ${
              f === filter
                ? "border-[#2C4CFD] bg-[#2C4CFD] text-white"
                : "border-white/10 bg-[#0B0C10] text-white/65 hover:border-white/25 hover:text-white"
            }`}
          >
            {f}
          </button>
        ))}
        <label htmlFor="taskf" className="ml-auto text-[13px] text-[#7E8CA8]">Task</label>
        <select id="taskf" value={task} onChange={(e) => setTask(e.target.value)} className="rounded-lg border border-white/15 bg-[#06070B] px-2.5 py-2 text-sm text-white">
          <option value="all">All tasks</option>
          {(tasks.data ?? []).map((t) => (
            <option key={t.id} value={t.taskId}>{t.name}</option>
          ))}
        </select>
      </div>

      <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#0B0C10]">
        <table className="w-full min-w-[860px] border-collapse text-sm">
          <thead>
            <tr className="bg-[#06070B] text-left font-mono text-[11px] uppercase tracking-[0.08em] text-[#7E8CA8]">
              {["Time", "Seller", "Task", "Status", "Why"].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}
              <th className="px-4 py-3 text-right font-medium">Amount</th>
              <th className="px-4 py-3 font-medium">Onchain</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((r: ViewRow) => (
              <tr key={r.id} className="border-t border-line">
                <td className="whitespace-nowrap px-4 py-3.5 tabular-nums text-sub">{time(r.timestamp)}</td>
                <td className="px-4 py-3.5 font-semibold">{sellerLabel(r)}</td>
                <td className="px-4 py-3.5 text-ink-2">
                  <div>{taskName(r.taskId)}</div>
                  <div className="text-[11px] text-sub">{agentName(r.taskId)}</div>
                </td>
                <td className="px-4 py-3.5"><Pill status={r.view} /></td>
                <td className="px-4 py-3.5 text-ink-2">
                  <div>{r.why}</div>
                  {r.intent && <div className="mt-0.5 text-[11px] text-sub">Intent: {r.intent}</div>}
                </td>
                <td className="px-4 py-3.5 text-right font-semibold tabular-nums">{fmt(r.amount)}</td>
                <td className="px-4 py-3.5">
                  {demo ? (
                    <span className="text-[13px] text-sub">{short(r.txHash)}</span>
                  ) : (
                    <a href={txLink(r.txHash)} target="_blank" rel="noreferrer" className="text-[13px]">{short(r.txHash)}</a>
                  )}
                </td>
              </tr>
            ))}
            {visible.length === 0 && (
              <tr className="border-t border-line">
                <td colSpan={7} className="px-4 py-6 text-center text-sub">
                  {isLoading ? "Loading…" : error ? `Could not reach the indexer: ${String(error)}` : "Nothing here yet."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <span className="text-[13px] text-sub">Blocked and expired attempts move no money but are still recorded onchain.</span>
    </>
  );
}
