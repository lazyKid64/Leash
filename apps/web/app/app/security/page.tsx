import { deployments } from "shared";
import { securityResults, type SecurityResults } from "@/lib/security";
import { PageHeader } from "@/components/ui/bits";

const REPO = "https://github.com/lazyKid64/Leash";


/** The two jobs in .github/workflows/contracts.yml. */
const CI_JOBS: { name: string; steps: (r: SecurityResults) => [string, string][] }[] = [
  {
    name: "Foundry",
    steps: (r) => [
      ["forge build", "Compiles the vault, the factory and every test."],
      ["forge test", `Unit, attack and invariant suites, with each invariant fuzzed for ${r.runs} runs × ${r.depth} calls. The Base Sepolia fork test runs locally, not in CI.`],
    ],
  },
  {
    name: "Slither",
    steps: () => [["slither contracts", "Static analysis of the contract source. The job fails on any high finding."]],
  },
];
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
  ["The vault only signs what it built", "USDC transfers to allowed sellers, or escrow holds for them via the official collector"],
  ["Money leaves only two ways", "An approved payment, or a withdrawal to you"],
  ["The hourly cap has no reset to wait for", "No 60 minutes go over it without your approval; refunds never exceed what was paid"],
];

const OK = ["Covered", "rgba(0, 210, 148, 0.14)", "#00D294"];
const OPTIONAL = ["Off by default", "rgba(111, 139, 255, 0.16)", "#A5B4FC"];
const PARTIAL = ["Partly", "rgba(245, 158, 11, 0.15)", "#FBBF24"];
const TESTING = ["Testing only", "rgba(245, 158, 11, 0.15)", "#FBBF24"];
const THREATS: [string, string, string[]][] = [
  ["Prompt injection", "Rules live in the contract; the agent key can only ask for allowed payments", OK],
  ["Leaked agent key", "Damage capped at the task budget, at your prices; rotate in one tap", OK],
  ["Overspending", "Task budget, daily cap and vault balance checked on every payment", OK],
  ["Vault tricked into signing", "The vault builds every digest itself; only USDC transfers to allowed sellers", OK],
  ["Escrow sent to the wrong party", "Pay on delivery: the vault builds the escrow terms itself (allowed seller, your chosen operator, no fees); unused escrow comes back after an hour", OK],
  ["Agent refunds itself", "Agents have no refund or withdraw function; unsettled payments return to your vault", OK],
  ["Replayed payment", "Single-use nonce, bound to one resource, short deadline", OK],
  ["Price inflation", "Price guard blocks anything above the expected price", OK],
  ["Agent raises its own limits", "Rule changes need your wallet; loosening waits 10 minutes", OK],
  ["Hijacked agent keeps trying", "Task pauses after 3 blocked attempts in 5 minutes", OK],
  ["Seller tries to pause you", "A seller causing repeated blocks is blocked for the task, not the whole vault", OK],
  ["Phished withdrawal", "Withdrawals only go to your own account", OK],
  ["Stolen owner key", "Base Account signs with a passkey. MetaMask is offered for testing and is a plain key: keep it safe", TESTING],
  ["Smurfing (split payments)", "The task budget and daily cap always limit it. Turn on the hourly cap in Rules to be asked sooner", OPTIONAL],
  ["Seller trusted in one task, used in another", "Turn on \"Ask again in each task\" in Rules to approve a seller's first payment in every task", OPTIONAL],
  ["Gasless signature replay", "EIP-712 domain + chainId + per-agent nonces on *BySig, with instant bumpAgentNonce cancellation", OK],
  ["Agent sent to an internal address", "Only the task's sellers can be called; redirects, private and metadata addresses are refused. Public names that resolve to a private address are not detected", PARTIAL],
  ["Seller delivers nothing", "An error or broken JSON is flagged for you. A normal payment is final once collected; only pay on delivery or a seller refund brings it back", PARTIAL],
  ["Relayer gas drain", "Keeper relayer restricts to indexed vaults, enforces per-vault rate limits, and supports RELAYER_API_KEY auth", OK],
  ["Fake reports against a seller", "Reports from other vaults only warn. Only your own disputes and blocks can stop a seller", OK],
  ["Relayer changes the agent's reason", "The agent signs the reason with the payment, so changing it makes the call fail", OK],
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
      <PageHeader title="Security" sub="Proof, not promises. Every claim here is checked by tests or onchain.">
        <a href="/app/playground" className="rounded-lg border border-white/15 bg-[#121521] px-4 py-2.5 text-sm font-medium !text-white hover:border-[#2C4CFD]">Attack vs Defend ↗</a>
        <a href={REPO} target="_blank" rel="noreferrer" className="rounded-lg border border-white/15 bg-[#121521] px-4 py-2.5 text-sm font-medium !text-white hover:border-[#2C4CFD]">Source on GitHub ↗</a>
        <a href={scan(d.factory)} target="_blank" rel="noreferrer" className="rounded-lg bg-[#2C4CFD] px-4 py-2.5 text-sm font-medium !text-white hover:bg-[#3d5dfe]">Contracts on Basescan ↗</a>
      </PageHeader>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(200px,100%),1fr))] gap-3.5">
        {stats.map((s) => (
          <div key={s.label} className="flex flex-col gap-1.5 rounded-xl border border-white/10 bg-[#0B0C10] px-5 py-[18px]">
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#7E8CA8]">{s.label}</span>
            <span className="text-[28px] font-medium text-white tabular-nums">{s.value}</span>
            <span className="text-xs text-[#7E8CA8]">{s.note}</span>
          </div>
        ))}
      </div>

      <section className="min-w-0 overflow-hidden rounded-xl border border-white/10 bg-[#0B0C10]">
        <div className="flex flex-wrap items-center justify-between gap-3 heading-band border-b border-white/10 px-5 py-4">
          <h2 className="m-0 text-[17px] font-medium">Invariants</h2>
          <span className="font-mono text-xs text-[#9FC7FF]">Fuzzed: {r.runs} runs × {r.depth} random calls each</span>
        </div>
        {INVARIANTS.map(([title, detail]) => (
          <div key={title} className="flex items-center gap-3.5 border-t border-white/8 px-5 py-3">
            <span className="flex size-[26px] flex-none items-center justify-center rounded-full border border-[#00D294]/35 bg-[#00D294]/14 text-[13px] font-bold text-[#00D294]">✓</span>
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-sm font-medium text-white">{title}</span>
              <span className="text-xs text-[#7E8CA8]">{detail}</span>
            </div>
            <span className="flex-none font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[#00D294]">
              {r.invariantsPassed === "pending" ? "Pending" : "Holding"}
            </span>
          </div>
        ))}
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="app-card flex flex-col gap-3 rounded-xl border border-white/10 bg-[#0B0C10] p-5">
          <h2 className="m-0 text-[17px] font-medium">Deployed contracts</h2>
          {contracts.map((c) => (
            <div key={c.name} className="flex flex-col gap-1 border-t border-white/8 pt-2.5">
              <div className="flex justify-between gap-2">
                <span className="text-sm font-medium text-white">{c.name}</span>
                <span className="rounded-md border border-[#00D294]/35 bg-[#00D294]/14 px-2 py-[3px] font-mono text-[11px] font-medium text-[#00D294]">Verified on Sourcify</span>
              </div>
              <a href={scan(c.addr)} target="_blank" rel="noreferrer" className="break-all font-mono text-[13px]">{c.addr} ↗</a>
            </div>
          ))}
          <span className="text-xs text-[#7E8CA8]">Network: Base Sepolia testnet · deployed at block {d.deployBlock}</span>
        </div>
        <div
          className="flex flex-col gap-4 rounded-xl border border-[#2C4CFD]/40 px-5 py-[18px] text-white"
          style={{
            background: "linear-gradient(145deg, rgba(11, 67, 162, 0.36) 0%, #07080D 75%)",
          }}
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-[#6F8BFF]">Every push runs</span>
            <span className="font-mono text-[11px] text-[#7E8CA8]">GitHub Actions · pushes and pull requests</span>
          </div>
          {CI_JOBS.map((job) => (
            <div key={job.name} className="flex flex-col gap-2">
              <span className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[#9FC7FF]">{job.name}</span>
              {job.steps(r).map(([cmd, what]) => (
                <div key={cmd} className="flex flex-col gap-0.5 border-l-2 border-[#2C4CFD] pl-3">
                  <span className="font-mono text-[13px] text-white"><span className="text-[#6F8BFF]">$ </span>{cmd}</span>
                  <span className="text-xs text-[#9AA8C4]">{what}</span>
                </div>
              ))}
            </div>
          ))}
          <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs text-[#B8C4DC]">
            <span>
              Last full run: <b className="text-[#9FC7FF]">{r.tests}</b> passed, <b className="text-[#00D294]">{r.failed}</b> failed
            </span>
            <a href={`${REPO}/blob/main/.github/workflows/contracts.yml`} target="_blank" rel="noreferrer" className="font-medium text-[#9FC7FF] hover:text-white">
              View the workflow ↗
            </a>
          </div>
        </div>
      </div>

      <section className="overflow-x-auto rounded-xl border border-white/10 bg-[#0B0C10]">
        <div className="heading-band border-b border-white/10 px-5 py-4"><h2 className="m-0 text-[17px] font-medium">Threat model</h2></div>
        <table className="w-full min-w-[760px] border-collapse text-[13px]">
          <thead><tr className="bg-[#06070B] text-left font-mono text-[11px] uppercase tracking-[0.08em] text-[#7E8CA8]"><th className="px-5 py-2.5 font-medium">Threat</th><th className="px-5 py-2.5 font-medium">How Leash stops it</th><th className="px-5 py-2.5 font-medium">Status</th></tr></thead>
          <tbody>
            {THREATS.map(([threat, fix, [status, bg, fg]]) => (
              <tr key={threat} className="border-t border-white/8">
                <td className="whitespace-nowrap px-5 py-3 font-medium text-white">{threat}</td>
                <td className="px-5 py-3 text-[#B8C4DC]">{fix}</td>
                <td className="px-5 py-3"><span className="whitespace-nowrap rounded-md px-2 py-1 font-mono text-[11px] font-medium" style={{ background: bg, color: fg }}>{status}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
