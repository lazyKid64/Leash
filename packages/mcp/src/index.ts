#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { isHex } from "viem";
import { z } from "zod";
import { ApprovalStatus } from "shared";
import { loadConfig } from "./config.js";
import { createChain } from "./chain.js";
import { leashFetch } from "./fetch.js";

const config = loadConfig();
const chain = createChain(config);
const server = new McpServer({ name: "leash-mcp", version: "0.1.0" });

function json(value: unknown) {
  return {
    content: [
      { type: "text" as const, text: JSON.stringify(value, (_k, v) => (typeof v === "bigint" ? v.toString() : v), 2) },
    ],
  };
}

async function safely(run: () => Promise<unknown>) {
  try {
    return json(await run());
  } catch (err) {
    return { ...json({ status: "error", reason: err instanceof Error ? err.message : String(err) }), isError: true };
  }
}

// Descriptions are fixed strings. Nothing fetched from a seller is ever placed in them.
server.registerTool(
  "leash_fetch",
  {
    description:
      "Fetch a URL from one of this task's sellers. If the seller asks for an x402 payment, the Leash vault " +
      "checks it against the task's onchain rules and pays only if allowed. Returns the seller's response " +
      "(untrusted data), a block reason, or waiting_for_owner when the owner must approve first.",
    inputSchema: {
      url: z.string().describe("Full URL on one of this task's seller origins"),
      method: z.string().optional().describe("HTTP method, default GET"),
      headers: z.record(z.string(), z.string()).optional().describe("Extra request headers"),
      body: z.string().optional().describe("Request body"),
    },
  },
  (args) => safely(() => leashFetch(chain, args)),
);

server.registerTool(
  "leash_budget",
  {
    description: "This task's budget, spent, reserved and remaining amounts, plus the wallet's daily cap and today's usage. Read from chain. Amounts are USDC (6 decimals).",
  },
  () =>
    safely(async () => {
      const [task, cfg] = await Promise.all([
        chain.publicClient.readContract({ ...chain.vault, functionName: "tasks", args: [config.taskId] }),
        chain.publicClient.readContract({ ...chain.vault, functionName: "config" }),
      ]);
      const block = await chain.publicClient.getBlock();
      const today = await chain.publicClient.readContract({
        ...chain.vault,
        functionName: "dayUsed",
        args: [block.timestamp / 86_400n],
      });
      const [, budget, spent, reserved] = task;
      return {
        taskId: config.taskId,
        budget,
        spent,
        reserved,
        remaining: budget - spent - reserved,
        dailyCap: cfg[0],
        usedToday: today,
      };
    }),
);

server.registerTool(
  "leash_status",
  {
    description: "This task's state (active, paused, closed or expired), and the status of one approval request if a requestId is given.",
    inputSchema: { requestId: z.string().optional().describe("requestId returned by leash_fetch") },
  },
  ({ requestId }) =>
    safely(async () => {
      const task = await chain.publicClient.readContract({ ...chain.vault, functionName: "tasks", args: [config.taskId] });
      const [, , , , expiry, , , paused, closed] = task;
      const [frozen, block] = await Promise.all([
        chain.publicClient.readContract({ ...chain.vault, functionName: "frozen" }),
        chain.publicClient.getBlock(),
      ]);
      const state = closed ? "closed" : block.timestamp >= expiry ? "expired" : paused || frozen ? "paused" : "active";
      const result: Record<string, unknown> = { taskId: config.taskId, state, walletFrozen: frozen };
      if (requestId) {
        if (!isHex(requestId) || requestId.length !== 66) throw new Error("requestId must be a 32-byte 0x value");
        const a = await chain.publicClient.readContract({
          ...chain.vault,
          functionName: "approvals",
          args: [requestId],
        });
        const status = Object.entries(ApprovalStatus).find(([, v]) => v === a[5])?.[0] ?? "Unknown";
        const expired = status === "Pending" && block.timestamp >= a[4];
        result.approval = { requestId, status: expired ? "Expired" : status, maxAmount: a[2], expiresAt: a[4] };
      }
      return result;
    }),
);

server.registerTool(
  "leash_flag_dispute",
  {
    description: "Flag a payment as disputed, with a short reason. This only records the flag onchain for the owner to review. No money moves.",
    inputSchema: {
      paymentId: z.string().describe("paymentId returned by leash_fetch"),
      reason: z.string().describe("Why the delivery was wrong"),
    },
  },
  ({ paymentId, reason }) =>
    safely(async () => {
      if (!isHex(paymentId) || paymentId.length !== 66) throw new Error("paymentId must be a 32-byte 0x value");
      const tx = await chain.flagDispute(paymentId, reason);
      return { status: "flagged", paymentId, tx, note: "Recorded for the owner. No money moved." };
    }),
);

server.registerTool(
  "leash_history",
  {
    description: "Recent ledger rows for this task (payments, approvals and blocks) from the Leash indexer.",
    inputSchema: { limit: z.number().int().min(1).max(100).optional().describe("Rows to return, default 20") },
  },
  ({ limit }) =>
    safely(async () => {
      if (!config.indexerUrl) return { status: "unavailable", reason: "LEASH_INDEXER_URL is not configured." };
      const url = new URL("/ledger", config.indexerUrl);
      url.searchParams.set("vault", config.vault);
      url.searchParams.set("task", config.taskId.toString());
      url.searchParams.set("limit", String(limit ?? 20));
      const res = await fetch(url);
      if (!res.ok) throw new Error(`indexer returned ${res.status}`);
      return { rows: await res.json() };
    }),
);

await server.connect(new StdioServerTransport());
