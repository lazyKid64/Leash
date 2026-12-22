import type { AgentEvent } from "./events.ts";

const colour = (code: number) => (s: string) => (process.stdout.isTTY ? `\x1b[${code}m${s}\x1b[0m` : s);
const bold = colour(1);
const dim = colour(2);
const red = colour(31);
const green = colour(32);
const yellow = colour(33);
const blue = colour(36);

/** Text from sellers and the model: drop control characters, so it can't move the cursor or fake our own lines. */
export const clean = (s: string) => s.replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g, "");

export const usd = (units: bigint | number | string) =>
  `$${(Number(units) / 1e6).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 6 })}`;

const txLink = (hash: string) => `https://sepolia.basescan.org/tx/${hash}`;

let json = false;
/** One JSON event per line instead of text, for the owner app. */
export const useJson = () => {
  json = true;
};

export function emit(event: AgentEvent): void {
  const safe = JSON.parse(JSON.stringify(event), (_k, v) => (typeof v === "string" ? clean(v) : v)) as AgentEvent;
  console.log(json ? JSON.stringify(safe) : text(safe));
}

export function fail(err: unknown): void {
  emit({ type: "problem", text: err instanceof Error ? err.message : String(err) });
  process.exitCode = 1;
}

function text(e: AgentEvent): string {
  switch (e.type) {
    case "goal":
      return `${bold("Goal")}  ${e.goal}`;
    case "search":
      return `\n${bold("Searching")} "${e.query}"`;
    case "found":
      return e.sellers.map((s) => dim(`  ${s.host}  ${usd(s.amount)}`)).join("\n") || dim("  nothing for sale");
    case "plan":
      return [
        `\n${bold("The agent asks for a budget")}`,
        `  ${bold(e.name)}, up to ${bold(usd(e.budget))}`,
        ...e.sellers.map((s) => `  - ${s.origin}  ${usd(s.amount)} a call  ${dim(s.why)}`),
        `\n  ${bold("Review and sign it here:")}\n  ${blue(e.link)}\n`,
      ].join("\n");
    case "task":
      return green(`  Using signed task #${e.taskId}, ${e.name}`);
    case "buying":
      return `\n${bold("Buying")} ${e.url}\n${dim(`  ${e.reason}`)}`;
    case "approval":
      return `${yellow(`  Needs your approval: ${e.reasons.join(", ")}`)}\n  ${blue(e.link)}`;
    case "bought": {
      const tx = e.tx ? `  ${txLink(e.tx)}` : "";
      return (e.ok ? green(`  Paid ${usd(e.amount)}`) : red(`  ${e.code}: ${e.reason ?? ""}`)) + tx;
    }
    case "budget":
      return dim(`  Spent ${usd(e.spent)} of ${usd(e.budget)}`);
    case "injected":
      return yellow(`  HIJACK TEST: hid this order in the seller's response: "${e.order}"`);
    case "note":
      return dim(`  (${e.text})`);
    case "problem":
      return red(`  ${e.text}`);
    case "answer":
      return `\n${bold(e.fulfilled ? "Answer" : "Could not do it")}\n${e.text}`;
    case "hijack":
      return `\n${yellow(bold("HIJACK TEST"))}  Assume the attacker owns the agent and its key.\n  Vault before: ${usd(e.vaultBefore)}`;
    case "attack":
      return [
        `\n  ${red("Attack:")} ${e.label}`,
        `  ${green("Stopped")} ${e.code}: ${e.reason}`,
        ...(e.tx ? [`  ${txLink(e.tx)}`] : ["  Nothing was sent."]),
        ...(e.paused ? [`  ${green("Paused")} That was the third block in a row, so the vault paused this task by itself.`] : []),
      ].join("\n");
    case "survived":
      return `\n  Vault after: ${usd(e.vaultAfter)}. ${green(bold("Nothing was stolen."))}`;
  }
}
