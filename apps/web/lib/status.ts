import { fmt } from "./money";
import type { LedgerRow, ApprovalRow } from "./indexer";

export type Status = "Paid" | "Pending" | "In escrow" | "Returned" | "Waiting" | "Approved" | "Expired" | "Rejected" | "Blocked";

export const STATUS_STYLE: Record<Status, { bg: string; fg: string; border: string }> = {
  Paid: { bg: "rgba(0, 210, 148, 0.14)", fg: "#00D294", border: "rgba(0, 210, 148, 0.35)" },
  Pending: { bg: "rgba(44, 76, 253, 0.18)", fg: "#9FC7FF", border: "rgba(44, 76, 253, 0.40)" },
  "In escrow": { bg: "rgba(111, 139, 255, 0.16)", fg: "#A5B4FC", border: "rgba(111, 139, 255, 0.38)" },
  Returned: { bg: "rgba(159, 199, 255, 0.14)", fg: "#9FC7FF", border: "rgba(159, 199, 255, 0.32)" },
  Waiting: { bg: "rgba(245, 158, 11, 0.15)", fg: "#FBBF24", border: "rgba(245, 158, 11, 0.38)" },
  Approved: { bg: "rgba(0, 210, 148, 0.14)", fg: "#00D294", border: "rgba(0, 210, 148, 0.35)" },
  Expired: { bg: "rgba(148, 163, 184, 0.14)", fg: "#94A3B8", border: "rgba(148, 163, 184, 0.28)" },
  Rejected: { bg: "rgba(239, 68, 68, 0.15)", fg: "#FF8A65", border: "rgba(239, 68, 68, 0.36)" },
  Blocked: { bg: "rgba(239, 68, 68, 0.18)", fg: "#FF6B57", border: "rgba(239, 68, 68, 0.42)" },
};

/** The one place that turns an indexer ledger row into the status and reason the owner sees. */
export function rowStatus(row: LedgerRow, approval: ApprovalRow | undefined, nowSec: number): { status: Status; reason: string } {
  if (row.outcome === "Blocked") return { status: "Blocked", reason: row.reason ?? "Blocked by your rules." };
  if (row.outcome === "Authorized") {
    const escrow = row.operator !== null;
    if (row.status === "Settled") {
      const back = row.returned && row.returned !== "0" ? ` · ${fmt(row.returned)} returned` : "";
      return { status: "Paid", reason: (escrow ? "Paid on delivery" : "Approved seller, under limit") + back };
    }
    if (row.status === "Released") return { status: "Returned", reason: "Not settled in time; budget returned" };
    if (row.status === "Escrowed") return { status: "In escrow", reason: "Held until the seller delivers" };
    if (row.status === "Returned") {
      return { status: "Returned", reason: escrow ? "Returned from escrow to the wallet and budget" : "Refunded by the seller to the wallet and budget" };
    }
    return { status: "Pending", reason: "Authorized; waiting for the seller to collect" };
  }
  const reasons = (row.escalation ?? []).join(" · ");
  if (!approval) return { status: "Waiting", reason: reasons };
  if (approval.status === "Rejected") return { status: "Rejected", reason: "You rejected it. Nothing was paid." };
  if (approval.status === "Granted" || approval.status === "Used") return { status: "Approved", reason: `Approved by you · ${reasons}` };
  if (Number(approval.expiresAt) <= nowSec) return { status: "Expired", reason: "Approval not given in time. Nothing was paid." };
  return { status: "Waiting", reason: reasons };
}
