// A public demo of the agent, so visitors can try it without a wallet. Run from the repo root:
//   node packages/agent/src/serve.ts
// It uses its own agent key, and every run is --locked to one signed task of that agent. The vault lets an agent spend
// only from its own tasks, so the most visitors can spend is that task's budget, even if this key leaks. Stop the
// service to turn the demo off.
import { spawn } from "node:child_process";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { createInterface } from "node:readline";
import { loadConfig } from "./config.ts";

const RUN_MS = 3 * 60_000;
const MAX_GOAL = 300;
const NO_AI_PAUSE_MS = 60 * 60_000;

const config = loadConfig();
const task = process.env.DEMO_TASK ?? "";
if (!/^\d+$/.test(task)) throw new Error("Set DEMO_TASK to the id of the demo agent's signed task.");
const perDay = Number(process.env.DEMO_RUNS_PER_DAY || 25);
const perVisitor = Number(process.env.DEMO_RUNS_PER_VISITOR || 2);
const port = Number(process.env.PORT || 4024);
const site = new URL(config.webUrl).origin;
const secrets = [config.agentKey, config.modelKey, config.rpc];

let day = "";
let total = 0;
const byVisitor = new Map<string, number>();
let running = false;
let noAiUntil = 0;

function newDay() {
  const today = new Date().toISOString().slice(0, 10);
  if (today === day) return;
  day = today;
  total = 0;
  byVisitor.clear();
}

/** Railway sets x-real-ip itself, so a visitor can't choose it. */
const visitorOf = (req: IncomingMessage) => String(req.headers["x-real-ip"] ?? req.socket.remoteAddress);

/** Why this visitor can't start a run now, or null. */
function closed(visitor: string): string | null {
  newDay();
  if (Date.now() < noAiUntil) return "The demo agent has used up its free AI requests for now.";
  if (total >= perDay) return "The demo agent has done all its runs for today.";
  if ((byVisitor.get(visitor) ?? 0) >= perVisitor) return `You've used your ${perVisitor} demo runs for today.`;
  return null;
}

async function readGoal(req: IncomingMessage): Promise<string> {
  let body = "";
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 4_000) return "";
  }
  try {
    const { goal } = JSON.parse(body) as { goal?: unknown };
    return typeof goal === "string" ? goal.trim() : "";
  } catch {
    return "";
  }
}

function json(res: ServerResponse, status: number, data: unknown) {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(data));
}

function run(goal: string, res: ServerResponse) {
  // Everything after "--" is the goal, so a goal can't turn into an option. No shell is involved.
  const args = ["packages/agent/src/index.ts", "--json", "--locked", "--task", task, "--", goal];
  const child = spawn(process.execPath, args, { stdio: ["ignore", "pipe", "pipe"] });
  running = true;
  const timer = setTimeout(() => {
    res.write(`${JSON.stringify({ type: "problem", text: "That took too long, so the demo stopped it." })}\n`);
    child.kill();
  }, RUN_MS);
  res.writeHead(200, { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" });
  createInterface({ input: child.stdout }).on("line", (line) => {
    if (line.includes("No AI model answered")) noAiUntil = Date.now() + NO_AI_PAUSE_MS;
    // An error message may quote a request, so a line with one of our keys in it is never sent.
    if (!res.destroyed && !secrets.some((s) => line.includes(s))) res.write(`${line}\n`);
  });
  child.stderr.on("data", (chunk: Buffer) => console.error(chunk.toString().trimEnd()));
  child.on("error", (err) => console.error(err.message));
  child.on("close", () => {
    clearTimeout(timer);
    running = false;
    res.end();
  });
  // Stop, or leaving the page, ends the run.
  res.on("close", () => child.kill());
}

createServer(async (req, res) => {
  res.setHeader("access-control-allow-origin", site);
  res.setHeader("access-control-allow-headers", "content-type");
  res.setHeader("vary", "origin");
  const visitor = visitorOf(req);
  if (req.method === "OPTIONS") return void res.writeHead(204).end();
  if (req.method === "GET") return json(res, 200, { reason: closed(visitor), vault: config.vault });
  if (req.method !== "POST") return json(res, 405, { error: "Use POST." });
  if (req.headers.origin !== site) return json(res, 403, { error: "Requests from other sites are refused." });

  const goal = await readGoal(req);
  if (!goal || goal.length > MAX_GOAL) return json(res, 400, { error: `Give the agent a goal, up to ${MAX_GOAL} characters.` });
  const reason = closed(visitor);
  if (reason) return json(res, 429, { error: reason });
  if (running) return json(res, 409, { error: "The demo agent is busy with another visitor. Try again in a minute." });
  total++;
  byVisitor.set(visitor, (byVisitor.get(visitor) ?? 0) + 1);
  run(goal, res);
}).listen(port, () => console.log(`demo agent for ${site} on port ${port}, task ${task} of ${config.vault}`));
