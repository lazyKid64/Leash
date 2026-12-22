// The agent can't give itself money. It writes a plan, the owner opens it in the app and signs it as a Leash task.
import { getAddress, type Address } from "viem";
import type { Config } from "./config.ts";
import { quote } from "./catalogue.ts";
import { blue, bold, clean, dim, usd } from "./print.ts";

const MAX_SELLERS = 4;
const SIGN_TIMEOUT_MS = 15 * 60_000;

export interface PlanArgs {
  name: string;
  budgetUsd: number;
  sellers: { url: string; why: string }[];
}

export interface Task {
  taskId: string;
  name: string;
  budget: string;
  closed: boolean;
  expiry: string;
  sellers: { seller: Address; origin: string; maxPrice: string; allowed: boolean }[];
}

export async function tasks(config: Config): Promise<Task[]> {
  const res = await fetch(`${config.indexerUrl}/tasks?vault=${config.vault}`);
  if (!res.ok) throw new Error(`The indexer answered ${res.status}.`);
  return (await res.json()) as Task[];
}

/** Checks the plan, prints it with a link to sign, and waits for the task to appear. Throws with a reason the model can fix. */
export async function proposePlan(config: Config, plan: PlanArgs, seenOrigins: Set<string>): Promise<Task> {
  const name = clean(String(plan.name ?? "")).trim().slice(0, 60);
  // Rounded up to a whole cent, so a tiny budget never becomes $0.00.
  const budget = Math.ceil(Number(plan.budgetUsd) * 100 - 1e-6) / 100;
  if (!name) throw new Error("Give the plan a name.");
  if (!Number.isFinite(budget) || budget <= 0) throw new Error("budgetUsd must be a number above 0.");
  if (!Array.isArray(plan.sellers) || plan.sellers.length < 1 || plan.sellers.length > MAX_SELLERS) {
    throw new Error(`Pick 1 to ${MAX_SELLERS} sellers.`);
  }

  // Prices are read from the sellers here, and again by the app. The model's own numbers are never used.
  const rows: { url: string; why: string; origin: string; payTo: string; amount: bigint }[] = [];
  for (const { url, why } of plan.sellers) {
    if (!URL.canParse(url) || !seenOrigins.has(new URL(url).origin)) {
      throw new Error(`${url} did not come from search_sellers.`);
    }
    const q = await quote(url, config.allowLocal);
    if (!q) throw new Error(`${url} does not quote a price right now. Pick another seller.`);
    const same = rows.find((r) => r.payTo === q.payTo);
    if (same && same.origin !== q.origin) {
      throw new Error(`${q.origin} and ${same.origin} are paid at the same address, so only one of them can be in the plan.`);
    }
    if (same) {
      // The vault keeps one price per seller, so list its dearest URL.
      if (q.amount > same.amount) Object.assign(same, { url, amount: q.amount });
    } else {
      rows.push({ url, why: clean(String(why ?? "")).slice(0, 120), origin: q.origin, payTo: q.payTo, amount: q.amount });
    }
  }
  const once = rows.reduce((sum, r) => sum + r.amount, 0n);
  if (budget * 1e6 < Number(once)) throw new Error(`Paying each seller once already costs ${usd(once)}.`);

  const before = new Set((await tasks(config)).map((t) => t.taskId));
  const link = new URL("/app/new-task", config.webUrl);
  link.searchParams.set("plan", JSON.stringify({ name, budget: budget.toFixed(2), sellers: rows.map((r) => r.url) }));

  console.log(`\n${bold("The agent asks for a budget")}`);
  console.log(`  ${bold(name)}, up to ${bold(`$${budget.toFixed(2)}`)}`);
  for (const r of rows) console.log(`  - ${r.origin}  ${usd(r.amount)} a call  ${dim(r.why)}`);
  console.log(`\n  ${bold("Review and sign it here:")}\n  ${blue(link.href)}\n`);

  const deadline = Date.now() + SIGN_TIMEOUT_MS;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 3_000));
    // The owner may rename the task, change its limits or drop sellers, so match on the sellers that are left.
    const signed = (await tasks(config).catch(() => [])).find(
      (t) => !before.has(t.taskId) && t.sellers.some((s) => rows.some((r) => r.payTo === getAddress(s.seller))),
    );
    if (signed) return signed;
  }
  throw new Error("The owner did not sign the plan in time.");
}
