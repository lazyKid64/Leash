import type { Config } from "./config.ts";
import { dim } from "./print.ts";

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

/** One model turn. Tries each configured model in order, twice round, when one is busy or out of free quota. */
export async function chat(config: Config, messages: Message[], tools: Tool[]) {
  let last = "";
  for (let attempt = 0; attempt < config.models.length * 2; attempt++) {
    const model = config.models[attempt % config.models.length]!;
    if (attempt >= config.models.length) await new Promise((r) => setTimeout(r, 15_000));
    try {
      const res = await fetch(`${config.modelUrl}/chat/completions`, {
        method: "POST",
        headers: { authorization: `Bearer ${config.modelKey}`, "content-type": "application/json" },
        body: JSON.stringify({ model, messages, tools: tools.map((t) => ({ type: "function", function: t })) }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (res.ok) {
        const data = (await res.json()) as { choices?: { message?: Extract<Message, { role: "assistant" }> }[] };
        const message = data.choices?.[0]?.message;
        if (message?.content || message?.tool_calls?.length) return message;
        last = `${model} gave an empty answer`;
      } else {
        last = `${model} answered ${res.status}`;
        // Anything but "busy" or "over quota" is a mistake another try won't fix, such as a wrong key.
        if (res.status < 500 && res.status !== 429 && res.status !== 404) {
          throw new Error(`${last}: ${(await res.text()).slice(0, 300)}`, { cause: "fatal" });
        }
      }
    } catch (err) {
      if (err instanceof Error && err.cause === "fatal") throw err;
      last = `${model}: ${err instanceof Error ? err.message : String(err)}`;
    }
    console.log(dim(`  (${last}, trying again)`));
  }
  throw new Error(`No model answered. Last problem: ${last}`);
}
