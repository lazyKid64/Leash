#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { isHex } from "viem";
import { ApprovalStatus } from "shared";
import { loadConfig } from "./config.js";
import { createChain } from "./chain.js";
import { leashFetch, leashSimulate } from "./fetch.js";
import { tools } from "./tools.js";

const config = loadConfig();
const chain = createChain(config);
const server = new McpServer({ name: "leash-vault-mcp", version: "0.1.1" });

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

server.registerTool(
  "leash_fetch",
  tools.leash_fetch,
  (args) => safely(() => leashFetch(chain, args)),
);

server.registerTool(
  "leash_simulate",
  tools.leash_simulate,
  (args) => safely(() => leashSimulate(chain, args)),
);

server.registerTool(
  "leash_wait_approval",
  tools.leash_wait_approval,
  ({ requestId, timeoutSeconds }) =>
    safely(async () => {
      if (!isHex(requestId) || requestId.length !== 66) throw new Error("requestId must be a 32-byte 0x value");
      const status = await chain.waitForApproval(requestId, timeoutSeconds ?? 120);
      return { requestId, status };
    }),
);

server.registerTool(
  "leash_tasks",
  tools.leash_tasks,
  () => safely(() => chain.listTasks()),
);

server.registerTool(
  "leash_budget",
  tools.leash_budget,
  ({ taskId: rawTaskId }) =>
    safely(async () => {
      const taskId = rawTaskId !== undefined ? BigInt(rawTaskId) : config.taskId;
      const [task, cfg] = await Promise.all([
        chain.publicClient.readContract({ ...chain.vault, functionName: "tasks", args: [taskId] }),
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
        taskId,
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
  tools.leash_status,
  ({ requestId, taskId: rawTaskId }) =>
    safely(async () => {
      const taskId = rawTaskId !== undefined ? BigInt(rawTaskId) : config.taskId;
      const task = await chain.publicClient.readContract({ ...chain.vault, functionName: "tasks", args: [taskId] });
      const [, , , , expiry, , , paused, closed] = task;
      const [frozen, block] = await Promise.all([
        chain.publicClient.readContract({ ...chain.vault, functionName: "frozen" }),
        chain.publicClient.getBlock(),
      ]);
      const state = closed ? "closed" : block.timestamp >= expiry ? "expired" : paused || frozen ? "paused" : "active";
      const result: Record<string, unknown> = { taskId, state, walletFrozen: frozen };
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
  tools.leash_flag_dispute,
  ({ paymentId, reason }) =>
    safely(async () => {
      if (!isHex(paymentId) || paymentId.length !== 66) throw new Error("paymentId must be a 32-byte 0x value");
      const tx = await chain.flagDispute(paymentId, reason);
      return { status: "flagged", paymentId, tx, note: "Recorded for the owner. No money moved." };
    }),
);

server.registerTool(
  "leash_history",
  tools.leash_history,
  ({ limit, taskId: rawTaskId }) =>
    safely(async () => {
      const taskId = rawTaskId !== undefined ? BigInt(rawTaskId) : config.taskId;
      if (!config.indexerUrl) return { status: "unavailable", reason: "LEASH_INDEXER_URL is not configured." };
      const url = new URL("/ledger", config.indexerUrl);
      url.searchParams.set("vault", config.vault);
      url.searchParams.set("task", taskId.toString());
      url.searchParams.set("limit", String(limit ?? 20));
      const res = await fetch(url);
      if (!res.ok) throw new Error(`indexer returned ${res.status}`);
      return { rows: await res.json() };
    }),
);

await server.connect(new StdioServerTransport());
