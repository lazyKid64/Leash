import { readFileSync } from "node:fs";
import { join } from "node:path";

/** Numbers parsed from docs/SECURITY_RESULTS.md at build time. A number that isn't there stays "pending". */
export function securityResults() {
  let md = "";
  try {
    md = readFileSync(join(process.cwd(), "..", "..", "docs", "SECURITY_RESULTS.md"), "utf8");
  } catch {
    // Missing file: every number shows "pending".
  }
  const pick = (re: RegExp) => md.match(re)?.[1] ?? "pending";
  const invariants = md.match(/All (\d+) invariants/)?.[1];
  return {
    tests: pick(/\*\*(\d+) tests passed/),
    failed: pick(/tests passed, (\d+) failed/),
    runs: pick(/Runs: (\d+)\./),
    depth: pick(/Depth: (\d+)\./),
    fuzzCalls: pick(/Calls: ([\d,]*\d)/),
    invariantsPassed: invariants ? `${invariants} / ${invariants}` : "pending",
    unit: pick(/Unit: (\d+) tests/),
    attacks: pick(/Attacks: (\d+ of \d+) passed/),
    fork: pick(/Fork: (\d+) passed/),
    mcp: pick(/MCP: (\d+) passed/),
    vaultLines: pick(/`src\/LeashVault\.sol` \| ([\d.]+%)/),
    factoryLines: pick(/`src\/LeashVaultFactory\.sol` \| ([\d.]+%)/),
    slitherHigh: pick(/\| High \| (\d+) \|/),
    slitherMedium: pick(/\| Medium \| (\d+) \|/),
  };
}

export type SecurityResults = ReturnType<typeof securityResults>;
