// Runs the agent (packages/agent) for the Agent page and streams its events, one JSON object per line.
// Only for the owner's own machine: the agent uses the agent key and the model quota from .env. The scripts bind the
// app to 127.0.0.1, which keeps other devices out. The Host and Origin checks below stop other websites; a header
// alone could be forged by another device, so LEASH_AGENT_KEY and GEMINI_API_KEY must not be set on a public server.
import { spawn } from "node:child_process";
import { resolve } from "node:path";
import { NextResponse, type NextRequest } from "next/server";

const MAX_GOAL = 500;
const REQUIRED = [
  "LEASH_VAULT",
  "LEASH_AGENT_KEY",
  "LEASH_RPC",
  "LEASH_INDEXER_URL",
  "WEB_APP_URL",
  "GEMINI_API_KEY",
  "AGENT_MODEL_URL",
  "AGENT_MODELS",
  "X402_CATALOGUE_URL",
];

let running = false;

/** Why the agent can't run here, or null when it can. */
function unavailable(req: NextRequest): string | null {
  const host = (req.headers.get("host") ?? "").replace(/:\d+$/, "");
  if (!["localhost", "127.0.0.1", "[::1]"].includes(host)) {
    return "The agent runs on its owner's computer, so it can't be started from this site.";
  }
  const missing = REQUIRED.filter((k) => !process.env[k]);
  return missing.length ? `Set ${missing.join(", ")} in .env, then restart the app.` : null;
}

export function GET(req: NextRequest) {
  const reason = unavailable(req);
  return NextResponse.json({ reason, vault: reason ? null : process.env.LEASH_VAULT });
}

export async function POST(req: NextRequest) {
  const reason = unavailable(req);
  if (reason) return NextResponse.json({ error: reason }, { status: 403 });
  if (req.headers.get("origin") !== `http://${req.headers.get("host")}`) {
    return NextResponse.json({ error: "Requests from other sites are refused." }, { status: 403 });
  }
  const body = (await req.json().catch(() => null)) as { goal?: unknown; taskId?: unknown; hijack?: unknown } | null;
  const goal = typeof body?.goal === "string" ? body.goal.trim() : "";
  const taskId = typeof body?.taskId === "string" && /^\d+$/.test(body.taskId) ? body.taskId : null;
  const hijack = body?.hijack === true;
  if (goal.length > MAX_GOAL) return NextResponse.json({ error: `Keep the goal under ${MAX_GOAL} characters.` }, { status: 400 });
  if (!goal && !(hijack && taskId)) return NextResponse.json({ error: "Give the agent a goal." }, { status: 400 });
  if (running) return NextResponse.json({ error: "The agent is already working. Stop that run first." }, { status: 409 });

  const args = ["packages/agent/src/index.ts", "--json"];
  if (hijack) args.push("--hijack");
  if (taskId) args.push("--task", taskId);
  // Everything after "--" is the goal, so a goal can't turn into an option. No shell is involved.
  if (goal) args.push("--", goal);
  const child = spawn(process.execPath, args, {
    cwd: resolve(process.cwd(), "../.."),
    stdio: ["ignore", "pipe", "pipe"],
  });
  running = true;
  child.on("close", () => (running = false));
  child.on("error", () => (running = false));
  child.stderr.on("data", (chunk: Buffer) => console.error(`agent: ${chunk.toString().trimEnd()}`));

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      child.stdout.on("data", (chunk: Buffer) => controller.enqueue(new Uint8Array(chunk)));
      child.on("close", () => {
        try {
          controller.close();
        } catch {
          // The browser already went away.
        }
      });
      child.on("error", (err) => controller.error(err));
    },
    // Stop, a reload or a closed tab ends the run. An unfinished payment expires unused.
    cancel() {
      child.stdout.removeAllListeners("data");
      child.kill();
    },
  });
  return new Response(stream, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" },
  });
}
