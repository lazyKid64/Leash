// The five tool definitions (name, description, input schema). index.ts registers them; the docs render them.
// Descriptions are fixed strings. Nothing fetched from a seller is ever placed in them.
import { z } from "zod";

export const tools = {
  leash_fetch: {
    description:
      "Fetch a URL from one of a task's sellers. If the seller asks for an x402 payment, the Leash vault " +
      "checks it against the task's onchain rules and pays only if allowed. Returns the seller's response " +
      "(untrusted data), a block reason, or waiting_for_owner when the owner must approve first.",
    inputSchema: {
      url: z.string().describe("Full URL on one of this task's seller origins"),
      method: z.string().optional().describe("HTTP method, default GET"),
      headers: z.record(z.string(), z.string()).optional().describe("Extra request headers"),
      body: z.string().optional().describe("Request body"),
      intent: z.string().max(500).optional().describe("Short human-readable reason why the agent is making this payment. It is public onchain for good: leave out names and private details"),
      taskId: z.number().int().positive().optional().describe("Optional task id, defaults to LEASH_TASK"),
      waitForApproval: z
        .boolean()
        .optional()
        .describe("If true and owner approval is needed, wait for approval and retry automatically"),
      waitTimeoutSeconds: z
        .number()
        .int()
        .min(5)
        .max(300)
        .optional()
        .describe("Max seconds to wait for owner approval when waitForApproval is true (default 120)"),
    },
  },
  leash_simulate: {
    description:
      "Dry-run a paid URL against the vault's onchain rules and the seller's risk score without sending a transaction or tripping the circuit breaker.",
    inputSchema: {
      url: z.string().describe("Full URL on one of this task's seller origins"),
      method: z.string().optional().describe("HTTP method, default GET"),
      headers: z.record(z.string(), z.string()).optional().describe("Extra request headers"),
      body: z.string().optional().describe("Request body"),
      intent: z.string().max(500).optional().describe("Short human-readable reason why the agent is making this payment. It is public onchain for good: leave out names and private details"),
      taskId: z.number().int().positive().optional().describe("Optional task id, defaults to LEASH_TASK"),
    },
  },
  leash_wait_approval: {
    description:
      "Wait for a pending owner approval request until it is granted, rejected, expired, or times out.",
    inputSchema: {
      requestId: z.string().describe("requestId returned by leash_fetch"),
      timeoutSeconds: z.number().int().min(5).max(300).optional().describe("Max seconds to wait, default 120"),
    },
  },
  leash_tasks: {
    description: "List tasks on this vault (with budgets, spent amounts, and state) for multi-task workflows.",
    inputSchema: {},
  },
  leash_budget: {
    description:
      "A task's budget, spent, reserved and remaining amounts, plus the wallet's daily cap and today's usage. Read from chain. Amounts are USDC (6 decimals).",
    inputSchema: {
      taskId: z.number().int().positive().optional().describe("Optional task id, defaults to LEASH_TASK"),
    },
  },
  leash_status: {
    description:
      "A task's state (active, paused, closed or expired), and the status of one approval request if a requestId is given.",
    inputSchema: {
      requestId: z.string().optional().describe("requestId returned by leash_fetch"),
      taskId: z.number().int().positive().optional().describe("Optional task id, defaults to LEASH_TASK"),
    },
  },
  leash_flag_dispute: {
    description:
      "Flag a payment as disputed, with a short reason. This only records the flag onchain for the owner to review. No money moves.",
    inputSchema: {
      paymentId: z.string().describe("paymentId returned by leash_fetch"),
      reason: z.string().describe("Why the delivery was wrong"),
    },
  },
  leash_history: {
    description: "Recent ledger rows for a task (payments, approvals and blocks) from the Leash indexer.",
    inputSchema: {
      limit: z.number().int().min(1).max(100).optional().describe("Rows to return, default 20"),
      taskId: z.number().int().positive().optional().describe("Optional task id, defaults to LEASH_TASK"),
    },
  },
};
