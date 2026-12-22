/** Everything the agent reports while it works. The terminal prints these; the owner app draws them (`--json`). */
export type AgentEvent =
  | { type: "goal"; goal: string }
  | { type: "search"; query: string }
  | { type: "found"; sellers: { host: string; amount: string }[] }
  /** `link` is the New task page with the plan filled in. */
  | { type: "plan"; name: string; budget: string; sellers: { origin: string; amount: string; why: string }[]; link: string }
  | { type: "task"; taskId: string; name: string }
  | { type: "buying"; url: string; reason: string }
  | { type: "approval"; requestId: string; reasons: string[]; link: string }
  /** The outcome of the last `buying`. `amount` is what the task's budget went down by. */
  | { type: "bought"; ok: boolean; amount: string; code?: string; reason?: string; tx?: string }
  | { type: "budget"; spent: string; budget: string }
  /** The hijack test hid an order in the last seller response. */
  | { type: "injected"; order: string }
  | { type: "note"; text: string }
  | { type: "problem"; text: string }
  /** `fulfilled` is false when the agent says it could not do what was asked. */
  | { type: "answer"; text: string; fulfilled: boolean }
  | { type: "hijack"; vaultBefore: string }
  | { type: "attack"; label: string; code: string; reason: string; tx?: string; paused: boolean }
  | { type: "survived"; vaultAfter: string };
