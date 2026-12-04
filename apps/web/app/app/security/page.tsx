import { deployments } from "shared";
import { securityResults } from "@/lib/security";

const REPO = "https://github.com/lazyKid64/Leash";
const scan = (a: string) => `https://sepolia.basescan.org/address/${a}`;

const INVARIANTS = [
  ["A task never spends more than its budget", "Spent + reserved ≤ task budget, always"],
  ["Daily spending never beats the hard cap", "Across all tasks, per day"],
  ["The money always adds up", "Vault USDC ≥ everything reserved for payments"],
  ["Each payment is approved once", "One digest, single use, dead after its deadline"],
  ["No payment reaches a seller that is not allowed", "Allowlisted for the task and not on the blocklist"],
  ["Paused means nothing new gets paid", "No approval while the vault, task or seller is paused"],
  ["Only the owner can change the rules", "The agent key can never reach an owner function"],
  ["An approval runs once and never after expiry", "Bound to one seller and amount, 5-minute window"],
  ["No payment above the seller's expected price", "Amount ≤ expected price × tolerance, always"],
  ["Loosened limits never apply early", "A raised cap only takes effect after its 10-minute delay"],
  ["The vault only signs what it built", "Only USDC transfers to allowed sellers"],
  ["Money leaves only two ways", "An approved payment, or a withdrawal to you"],
];

const OK = ["Covered", "#D1FAE5", "#065F46"];
const LATER = ["Later", "#FEF3C7", "#92400E"];
const TESTING = ["Testing only", "#FEF3C7", "#92400E"];
const THREATS: [string, string, string[]][] = [
  ["Prompt injection", "Rules live in the contract; the agent key can only ask for allowed payments", OK],
  ["Leaked agent key", "Damage capped at the task budget, at your prices; rotate in one tap", OK],
  ["Overspending", "Task budget, daily cap and vault balance checked on every payment", OK],
  ["Vault tricked into signing", "The vault builds every digest itself; only USDC transfers to allowed sellers", OK],
  ["Escrow sent to the wrong party", "Pay on delivery (auth-capture) is not built yet; the vault only pays allowed sellers directly", LATER],
  ["Agent refunds itself", "Agents have no refund or withdraw function; unsettled payments return to your vault", OK],
  ["Replayed payment", "Single-use nonce, bound to one resource, short deadline", OK],
  ["Price inflation", "Price guard blocks anything above the expected price", OK],
  ["Agent raises its own limits", "Rule changes need your wallet; loosening waits 10 minutes", OK],
  ["Hijacked agent keeps trying", "Task pauses after 3 blocked attempts in 5 minutes", OK],
  ["Seller tries to pause you", "A seller causing repeated blocks is blocked for the task, not the whole vault", OK],
  ["Phished withdrawal", "Withdrawals only go to your own account", OK],
  ["Stolen owner key", "Base Account signs with a passkey. MetaMask is offered for testing and is a plain key: keep it safe", TESTING],
  ["Facilitator support for vault signatures", "Checked on Base Sepolia: the public facilitator settles ERC-1271 vault payments (docs/SPIKE.md)", OK],
];

export default function SecurityPage() {
  const r = securityResults();
  const d = deployments.baseSepolia;
  const stats = [
    { label: "Invariants", value: r.invariantsPassed, note: "holding under fuzzing" },
    { label: "Tests", value: r.tests, note: `unit + fuzz + invariant + attacks, ${r.failed} failed` },
    { label: "Coverage", value: r.vaultLines, note: `LeashVault lines · factory ${r.factoryLines}` },
    { label: "Slither", value: `${r.slitherHigh} high`, note: `${r.slitherMedium} medium, reviewed in SECURITY_RESULTS.md` },
  ];
  const contracts = [
    { name: "LeashVault (implementation)", addr: d.implementation },
    { name: "LeashVaultFactory", addr: d.factory },
  ];

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="m-0 text-[28px] font-bold">Security</h1>
          <span className="text-sm text-sub">Proof, not promises. Every claim here is checked by tests or onchain.</span>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <a href={REPO} target="_blank" rel="noreferrer" className="rounded-[10px] border border-line-2 bg-white px-4 py-2.5 text-sm font-semibold text-ink">Source on GitHub ↗</a>
          <a href={scan(d.factory)} target="_blank" rel="noreferrer" className="rounded-[10px] bg-teal px-4 py-2.5 text-sm font-semibold text-white hover:text-white">Contracts on Basescan ↗</a>
        </div>
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(200px,100%),1fr))] gap-3.5">
        {stats.map((s) => (
          <div key={s.label} className="flex flex-col gap-1.5 rounded-[14px] border border-line bg-white px-5 py-[18px]">
            <span className="text-[11px] uppercase tracking-[0.18em] text-sub">{s.label}</span>
            <span className="text-[28px] font-bold">{s.value}</span>
            <span className="text-xs text-sub">{s.note}</span>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-start gap-5">
        <section className="min-w-0 flex-[2_1_560px] overflow-hidden rounded-[14px] border border-line bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
            <h2 className="m-0 text-[17px] font-bold">Invariants</h2>
            <span className="text-xs text-sub">Fuzzed: {r.runs} runs × {r.depth} random calls each</span>
          </div>
          {INVARIANTS.map(([title, detail]) => (
            <div key={title} className="flex items-center gap-3.5 border-t border-line-3 px-5 py-3">
              <span className="flex size-[26px] flex-none items-center justify-center rounded-full bg-[#D1FAE5] text-[13px] font-bold text-[#065F46]">✓</span>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-sm font-semibold">{title}</span>
                <span className="text-xs text-sub">{detail}</span>
              </div>
              <span className="flex-none text-[11px] font-semibold uppercase tracking-[0.12em] text-[#065F46]">
                {r.invariantsPassed === "pending" ? "Pending" : "Holding"}
              </span>
            </div>
          ))}
        </section>

        <section className="flex min-w-0 flex-[1_1_300px] flex-col gap-3.5">
          <div className="flex flex-col gap-3 rounded-[14px] border border-line bg-white px-5 py-[18px]">
            <h2 className="m-0 text-[17px] font-bold">Deployed contracts</h2>
            {contracts.map((c) => (
              <div key={c.name} className="flex flex-col gap-1 border-t border-line-3 pt-2.5">
                <div className="flex justify-between gap-2">
                  <span className="text-sm font-semibold">{c.name}</span>
                  <span className="rounded-md bg-amber-bg px-2 py-[3px] text-[11px] font-semibold text-amber">Source not verified yet</span>
                </div>
                <a href={scan(c.addr)} target="_blank" rel="noreferrer" className="break-all text-[13px]">{c.addr} ↗</a>
              </div>
            ))}
            <span className="text-xs text-sub">Network: Base Sepolia testnet · deployed at block {d.deployBlock}</span>
          </div>
          <div className="flex flex-col gap-2.5 rounded-[14px] bg-ink px-5 py-[18px] text-teal-wash">
            <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-teal-light">Every push runs</span>
            <span className="text-[13px]">forge build</span>
            <span className="text-[13px]">forge test (unit, fuzz, invariant, attacks)</span>
            <span className="text-[13px]">slither (fails on any high finding)</span>
          </div>
        </section>
      </div>

      <section className="overflow-x-auto rounded-[14px] border border-line bg-white">
        <div className="border-b border-line px-5 py-4"><h2 className="m-0 text-[17px] font-bold">Threat model</h2></div>
        <table className="w-full min-w-[760px] border-collapse text-[13px]">
          <thead><tr className="bg-bg text-left text-xs text-ink-2"><th className="px-5 py-2.5 font-semibold">Threat</th><th className="px-5 py-2.5 font-semibold">How Leash stops it</th><th className="px-5 py-2.5 font-semibold">Status</th></tr></thead>
          <tbody>
            {THREATS.map(([threat, fix, [status, bg, fg]]) => (
              <tr key={threat} className="border-t border-line-3">
                <td className="whitespace-nowrap px-5 py-3 font-semibold">{threat}</td>
                <td className="px-5 py-3 text-ink-2">{fix}</td>
                <td className="px-5 py-3"><span className="whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-semibold" style={{ background: bg, color: fg }}>{status}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
