import type { Config } from "./config.ts";
import { emit } from "./print.ts";

export interface ToolCall {
  id: string;
  function: { name: string; arguments: string };
}

/** OpenAI-style chat message. Assistant messages are sent back exactly as received: Gemini signs its tool calls. */
export type Message =
  | { role: "system" | "user"; content: string }
  | { role: "assistant"; content?: string | null; tool_calls?: ToolCall[] }
  | { role: "tool"; tool_call_id: string; content: string };

export interface Tool {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

const TIMEOUT_MS = 60_000;

/** Models that said their free requests for today are gone. Not asked again in this run. */
const usedUp = new Set<string>();

/** One model turn. Tries the configured models in order, then once more after a pause: each has its own free quota. */
export async function chat(config: Config, messages: Message[], tools: Tool[]) {
  let last = "";
  for (const round of [1, 2]) {
    if (round === 2) await new Promise((r) => setTimeout(r, 15_000));
    for (const model of config.models) {
      if (usedUp.has(model)) continue;
      try {
        const res = await fetch(`${config.modelUrl}/chat/completions`, {
          method: "POST",
          headers: { authorization: `Bearer ${config.modelKey}`, "content-type": "application/json" },
          body: JSON.stringify({ model, messages, tools: tools.map((t) => ({ type: "function", function: t })) }),
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        const body = await res.text();
        if (res.ok) {
          const data = JSON.parse(body) as { choices?: { message?: Extract<Message, { role: "assistant" }> }[] };
          const message = data.choices?.[0]?.message;
          if (message?.content || message?.tool_calls?.length) return message;
          last = `${model} gave an empty answer`;
        } else if (res.status === 429 && body.includes("PerDay")) {
          usedUp.add(model);
          last = `${model} has no free requests left today`;
        } else if (res.status === 429 || res.status >= 500) {
          last = `${model} is busy (${res.status})`;
        } else {
          last = `${model} answered ${res.status}: ${body.slice(0, 300)}`;
        }
      } catch (err) {
        last = `${model}: ${err instanceof Error ? err.message : String(err)}`;
      }
      emit({ type: "note", text: `${last}, trying another way` });
    }
    if (config.models.every((m) => usedUp.has(m))) break;
  }
  throw new Error(`No AI model answered. Last problem: ${last}`);
}
