"use client";
import { use, useEffect, useState } from "react";
import { isHex, type Hex } from "viem";
import { useConnection, useReadContract } from "wagmi";
import { ApprovalStatus, leashVaultAbi } from "shared";
import { Logo } from "@/components/Logo";
import { ConnectButton, ErrorText } from "@/components/ui/bits";
import { useApprovalRow, useSellerKyt, useTasks } from "@/lib/indexer";
import { fmt } from "@/lib/money";
import { sellerLabel } from "@/lib/rows";
import { useTx } from "@/lib/tx";

const LOOK = {
  pending: ["Waiting for you", "rgba(245,158,11,0.15)", "#FBBF24", "rgba(245,158,11,0.38)"],
  approved: ["Approved by you", "rgba(0,210,148,0.14)", "#00D294", "rgba(0,210,148,0.35)"],
  rejected: ["Rejected", "rgba(239,68,68,0.15)", "#FF8A65", "rgba(239,68,68,0.36)"],
  expired: ["Expired", "rgba(148,163,184,0.14)", "#94A3B8", "rgba(148,163,184,0.28)"],
} as const;

export default function ApprovePage({ params }: { params: Promise<{ requestId: string }> }) {
  const { requestId } = use(params);
  const valid = isHex(requestId) && requestId.length === 66;
  return (
    <div className="min-h-screen bg-[#010101] text-white">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[420px]"
        style={{ background: "radial-gradient(ellipse 70% 55% at 50% -10%, rgba(11,67,162,0.42) 0%, rgba(1,1,1,0) 72%)" }}
      />
      <div className="relative isolate mx-auto box-border flex min-h-screen max-w-[430px] flex-col gap-4 px-5 pb-7 pt-12">
        <div className="flex items-center gap-2.5">
          <Logo light size={22} />
          <span className="text-lg font-medium tracking-[-0.02em] text-white">leash</span>
          <span className="ml-auto font-mono text-[12px] text-[#7E8CA8]">Approval request</span>
        </div>
        {valid ? <Request requestId={requestId as Hex} /> : <span className="text-sm text-[#B8C4DC]">This link is not a valid approval request.</span>}
      </div>
    </div>
  );
}

function Request({ requestId }: { requestId: Hex }) {
  const { isConnected } = useConnection();
  const row = useApprovalRow(requestId);
  const vault = row.data?.vault;
  const tasks = useTasks(vault);
  const kyt = useSellerKyt(row.data?.seller, row.data?.vault);
  const tx = useTx();
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const id = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(id);
  }, []);
  // The decision is read from chain; the indexer only supplies the seller origin and task name.
  const onchain = useReadContract({
    address: vault,
    abi: leashVaultAbi,
    functionName: "approvals",
    args: [requestId],
    query: { enabled: !!vault, refetchInterval: 4_000 },
  });

  if (row.isLoading || (vault && onchain.isLoading)) return <span className="text-sm text-sub">Loading…</span>;
  if (!row.data || !onchain.data) return <span className="text-sm">Approval request not found.</span>;

  const [taskId, , maxAmount, resourceHash, expiresAt, status] = onchain.data;
  const expired = status === ApprovalStatus.Pending && now >= Number(expiresAt);
  const state =
    status === ApprovalStatus.Rejected ? "rejected"
      : status === ApprovalStatus.Granted || status === ApprovalStatus.Used ? "approved"
        : expired ? "expired" : "pending";
  const [badge, badgeBg, badgeFg, border] = LOOK[state];
  const left = Math.max(0, Number(expiresAt) - now);
  const until = new Date(Number(expiresAt) * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const task = tasks.data?.find((t) => t.taskId === taskId.toString());
  const call = (fn: "approve" | "reject") =>
    tx.send([{ address: vault!, abi: leashVaultAbi, functionName: fn, args: [requestId] }]);

  return (
    <>
      <div className="flex flex-col gap-[18px] rounded-[20px] border bg-[#0B0C10] p-6 text-white" style={{ borderColor: border }}>
        <div className="flex items-center justify-between">
          <span className="rounded-md px-2.5 py-[5px] font-mono text-[11px] font-medium" style={{ background: badgeBg, color: badgeFg }}>{badge}</span>
          <span className="font-mono text-[12px] tabular-nums text-[#7E8CA8]">
            {state === "pending" ? `Expires in ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : state === "approved" ? "Approved" : "No money moved"}
          </span>
        </div>
        <div className="rounded-lg border border-[#2C4CFD]/35 bg-[#0B43A2]/22 px-3 py-2 text-xs text-[#D7E5FF]">
          <span className="font-medium text-white">Hardware-isolated approval (I-HITL):</span> Owner passkey only · agent cannot read or sign this channel.
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-sm text-sub">Your agent wants to pay</span>
          <span className="text-[52px] font-bold leading-none">{fmt(maxAmount)}</span>
          <span className="text-[17px] font-semibold">to {sellerLabel(row.data)}</span>
        </div>
        <div className="flex flex-col gap-2.5 border-t border-line pt-4 text-sm">
          <div className="flex justify-between gap-3"><span className="text-sub">Task</span><span className="text-right">{task?.name ?? `Task ${taskId}`}</span></div>
          {task && <div className="flex justify-between gap-3"><span className="text-sub">Budget</span><span>{fmt(task.budget)}</span></div>}
          <div className="flex justify-between gap-3"><span className="text-sub">You sign</span><span className="text-right">Max {fmt(maxAmount)}, once, until {until}</span></div>
          <div className="flex justify-between gap-3">
            <span className="text-sub">Request hash</span>
            <span className="font-mono text-xs" title={resourceHash}>{resourceHash.slice(0, 10)}…{resourceHash.slice(-6)}</span>
          </div>
          {kyt.data && (
            <div className="flex justify-between gap-3">
              <span className="text-sub">Seller risk</span>
              <span
                className={`rounded border px-2 py-0.5 font-mono text-[11px] font-medium ${
                  kyt.data.riskLevel === "high"
                    ? "border-[#EF4444]/40 bg-[#EF4444]/15 text-[#FF8A65]"
                    : kyt.data.riskLevel === "caution"
                      ? "border-[#FBBF24]/40 bg-[#FBBF24]/15 text-[#FBBF24]"
                      : "border-[#00D294]/35 bg-[#00D294]/14 text-[#00D294]"
                }`}
              >
                {kyt.data.riskLevel === "clean"
                  ? "No reports"
                  : `${kyt.data.riskLevel === "high" ? "High risk" : "Caution"} · ${kyt.data.confirmedDisputes} disputes, ${kyt.data.autoBlocks + kyt.data.vaultBlocks} blocks`}
              </span>
            </div>
          )}
        </div>
        <div className="rounded-xl border border-white/10 bg-[#06070B] p-3.5 text-sm leading-normal text-[#B8C4DC]">
          <span className="font-medium text-white">Why it needs you: </span>
          {row.data.reasons.join(" · ")}
        </div>
        {row.data.intent && (
          <div className="rounded-xl border border-white/10 bg-[#06070B] p-3.5 text-sm leading-normal text-[#B8C4DC]">
            <span className="font-medium text-white">Agent intent: </span>
            {row.data.intent}
          </div>
        )}
      </div>

      {state === "pending" && (
        <div className="mt-auto flex flex-col gap-2.5">
          {!isConnected ? (
            <ConnectButton />
          ) : (
            <>
              <button type="button" disabled={tx.pending} onClick={() => call("approve")} className="flex h-14 cursor-pointer items-center justify-center gap-2.5 rounded-[12px] border border-[#6F8BFF]/60 bg-[#2C4CFD] text-[16px] font-medium text-white shadow-[0_6px_24px_rgba(44,76,253,0.45)] disabled:opacity-60">
                {tx.pending ? "Confirming…" : "Approve with passkey"}
              </button>
              <button type="button" disabled={tx.pending} onClick={() => call("reject")} className="h-14 cursor-pointer rounded-[12px] border border-[#EF4444]/40 bg-[#0B0C10] text-[16px] font-medium text-[#FF8A65] disabled:opacity-60">
                Reject
              </button>
            </>
          )}
          <ErrorText error={tx.error} />
          <span className="text-center text-[13px] text-sub">If you do nothing, it expires and no money moves.</span>
        </div>
      )}
      {state !== "pending" && (
        <div className="mt-auto flex flex-col items-center gap-2.5 text-center">
          <span className="text-[22px] font-semibold">
            {state === "approved" ? "Payment approved" : state === "rejected" ? "Payment rejected" : "Expired, nothing was paid"}
          </span>
          <span className="text-sm text-sub">
            {state === "approved"
              ? "Your agent can now make this one payment. It shows in your ledger."
              : state === "rejected"
                ? "The agent was told no and will continue without it."
                : "The request ran out of time. No money moved."}
          </span>
        </div>
      )}
    </>
  );
}
