"use client";
import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Address, Hex } from "viem";
import { indexerUrl } from "./chain";

// Row shapes from services/indexer (bigints arrive as strings).
export interface VaultRow {
  id: Address;
  owner: Address;
  frozen: boolean;
  dailyCap: string;
  defaultApprovalThreshold: string;
  defaultMaxPerMinute: string;
  blockedSellers: Address[];
  agents: Record<string, Address>;
}
export interface TaskSellerRow {
  seller: Address;
  origin: string;
  maxPrice: string;
  tolBps: number;
  allowed: boolean;
  autoBlocked: boolean;
}
export interface TaskRow {
  id: string;
  taskId: string;
  name: string;
  agentId: string;
  budget: string;
  spent: string;
  expiry: string;
  approvalThreshold: string;
  maxPerMinute: string;
  paused: boolean;
  autoPaused: boolean;
  closed: boolean;
  sellers: TaskSellerRow[];
}
export interface LedgerRow {
  id: string;
  taskId: string;
  outcome: "Authorized" | "NeedsApproval" | "Blocked";
  code: number;
  codeName: string | null;
  reason: string | null;
  escalation: string[] | null;
  paymentId: Hex | null;
  requestId: Hex | null;
  seller: Address;
  origin: string | null;
  amount: string;
  status: "Open" | "Settled" | "Released" | null;
  disputed: boolean;
  txHash: Hex;
  timestamp: string;
}
export interface ApprovalRow {
  id: Hex;
  vault: Address;
  taskId: string;
  seller: Address;
  origin: string | null;
  amount: string;
  reasons: string[];
  expiresAt: string;
  status: "Pending" | "Granted" | "Used" | "Rejected";
}
export interface ChangeRow {
  id: string;
  changeId: string;
  key: string;
  value: string;
  executeAfter: string;
  status: "Pending" | "Done" | "Cancelled";
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(new URL(path, indexerUrl));
  if (res.status === 404) return null as T;
  if (!res.ok) throw new Error(`Indexer returned ${res.status} for ${path}`);
  return (await res.json()) as T;
}

const POLL_MS = 5_000;

export function useVaults(owner: Address | undefined) {
  return useQuery({
    queryKey: ["vaults", owner],
    queryFn: () => get<VaultRow[]>(`/vaults?owner=${owner}`),
    enabled: !!owner,
    refetchInterval: POLL_MS,
  });
}

export function useVaultRow(vault: Address | undefined) {
  return useQuery({
    queryKey: ["vault", vault],
    queryFn: () => get<VaultRow | null>(`/vaults/${vault}`),
    enabled: !!vault,
    refetchInterval: POLL_MS,
  });
}

export function useTasks(vault: Address | undefined) {
  return useQuery({
    queryKey: ["tasks", vault],
    queryFn: () => get<TaskRow[]>(`/tasks?vault=${vault}`),
    enabled: !!vault,
    refetchInterval: POLL_MS,
  });
}

export function useLedger(vault: Address | undefined, limit = 200) {
  return useQuery({
    queryKey: ["ledger", vault, limit],
    queryFn: () => get<LedgerRow[]>(`/ledger?vault=${vault}&limit=${limit}`),
    enabled: !!vault,
    refetchInterval: POLL_MS,
  });
}

/** All approvals that appear in the ledger, keyed by requestId (pending ones from the list endpoint). */
export function usePendingApprovals(vault: Address | undefined) {
  return useQuery({
    queryKey: ["approvals", vault],
    queryFn: () => get<ApprovalRow[]>(`/approvals/pending?vault=${vault}`),
    enabled: !!vault,
    refetchInterval: POLL_MS,
  });
}

export function useApprovalRow(requestId: string | undefined) {
  return useQuery({
    queryKey: ["approval", requestId],
    queryFn: () => get<ApprovalRow | null>(`/approvals/${requestId}`),
    enabled: !!requestId,
    refetchInterval: POLL_MS,
  });
}

export function useApprovalRows(ids: string[]) {
  return useQuery({
    queryKey: ["approvalRows", ids],
    queryFn: async () => {
      const rows = await Promise.all(ids.map((id) => get<ApprovalRow | null>(`/approvals/${id}`)));
      return new Map(rows.filter((r): r is ApprovalRow => !!r).map((r) => [r.id, r]));
    },
    enabled: ids.length > 0,
    refetchInterval: POLL_MS,
  });
}

export function usePendingChanges(vault: Address | undefined) {
  return useQuery({
    queryKey: ["changes", vault],
    queryFn: () => get<ChangeRow[]>(`/changes/pending?vault=${vault}`),
    enabled: !!vault,
    refetchInterval: POLL_MS,
  });
}

/** Live updates: the indexer's SSE stream pushes new ledger rows; each one refreshes every indexer query. */
export function useLiveUpdates(vault: Address | undefined) {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!vault) return;
    const source = new EventSource(new URL(`/ledger/stream?vault=${vault}`, indexerUrl));
    source.addEventListener("ledger", () => void queryClient.invalidateQueries());
    return () => source.close();
  }, [vault, queryClient]);
}
