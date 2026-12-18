"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { isAddress, type Address } from "viem";
import { useConnection } from "wagmi";
import { leashVaultAbi, leashVaultFactoryAbi, usdcAbi } from "shared";
import { Card, ErrorText, PageHeader, Primary } from "@/components/ui/bits";
import { factoryAddress, usdcAddress } from "@/lib/chain";
import { fmt, toUnits } from "@/lib/money";
import { useTx } from "@/lib/tx";
import { useMyVault, useVaultBalance } from "@/lib/vault";

const field = "rounded-[10px] border border-line-2 bg-white px-3 py-[11px] text-sm";

export default function Onboarding() {
  const router = useRouter();
  const { isConnected } = useConnection();
  const { vault, loading } = useMyVault();
  const balance = useVaultBalance(vault);

  useEffect(() => {
    if (vault && balance.data !== undefined && balance.data > 0n) router.replace("/app/live");
  }, [vault, balance.data, router]);

  return (
    <>
      <PageHeader title="Welcome to Leash" sub="Give your AI agent a budget, not your wallet." />
      {!isConnected && <WelcomeHero />}
      {isConnected && (
        <>
          {loading && <span className="text-sm text-sub">Looking for your vault…</span>}
          {!loading && !vault && (
            <div className="grid gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
              <CreateVault />
              <WhatIsAVault />
            </div>
          )}
          {vault && balance.data === 0n && <Deposit vault={vault} />}
          {vault && balance.data !== undefined && balance.data > 0n && (
            <span className="text-sm text-sub">Vault funded with {fmt(balance.data)}. Opening the live view…</span>
          )}
        </>
      )}
    </>
  );
}

/** Transparent hero over the page ribbon background with a live rotating ring around the Vault Cube. */
function WelcomeHero() {
  return (
    <section className="py-4 md:py-6">
      <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        <div className="flex flex-col items-start">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-teal">
            <span className="inline-block size-2.5 rotate-45 bg-teal-mid" />
            <span>Built on Base Sepolia</span>
          </div>

          <h2 className="mt-4 text-3xl font-extrabold uppercase leading-[1.02] tracking-tight text-ink sm:text-4xl md:text-[46px]">
            Onchain guardrails
            <br />
            for autonomous{" "}
            <span className="text-teal">agents.</span>
          </h2>

          <p className="mt-4 max-w-[440px] text-sm leading-relaxed text-ink-2">
            Scope every task with a USDC cap, seller allowlist, and passkey escalation—so a leaked key or prompt injection can never drain your wallet.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3.5">
            <Link
              href="/app/live"
              className="group flex items-stretch overflow-hidden rounded-lg border border-line-2 bg-white text-xs font-bold uppercase tracking-[0.12em] text-ink transition-transform hover:-translate-y-0.5 hover:text-ink"
            >
              <span className="flex items-center justify-center bg-teal px-3.5 text-sm font-bold text-white transition-colors group-hover:bg-teal-dark">
                →
              </span>
              <span className="px-5 py-3.5">Explore live view</span>
            </Link>

            <Link
              href="/docs"
              className="flex items-center gap-2 rounded-lg border border-line-2 bg-white/80 px-5 py-3.5 text-xs font-bold uppercase tracking-[0.12em] text-ink transition-colors hover:border-teal hover:text-teal"
            >
              <span className="text-teal">▶</span>
              <span>How it works</span>
            </Link>
          </div>
        </div>

        {/* Live Vault Cube with rotating outer spending-cap ring */}
        <div className="relative mx-auto flex size-[300px] items-center justify-center sm:size-[340px]">
          {/* Outer rotating tick + arc ring */}
          <svg
            viewBox="0 0 320 320"
            className="pointer-events-none absolute inset-0 size-full animate-[spin_18s_linear_infinite]"
            aria-hidden="true"
          >
            <circle
              cx="160"
              cy="160"
              r="150"
              fill="none"
              stroke="rgba(15, 118, 110, 0.25)"
              strokeWidth="1.5"
              strokeDasharray="4 6"
            />
            <circle
              cx="160"
              cy="160"
              r="142"
              fill="none"
              stroke="#14B8A6"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray="85 210 45 210"
            />
          </svg>

          {/* Counter-rotating inner ring */}
          <svg
            viewBox="0 0 320 320"
            className="pointer-events-none absolute inset-0 size-full animate-[spin_26s_linear_infinite_reverse]"
            aria-hidden="true"
          >
            <circle
              cx="160"
              cy="160"
              r="130"
              fill="none"
              stroke="rgba(20, 184, 166, 0.45)"
              strokeWidth="1.5"
              strokeDasharray="2 10"
            />
          </svg>

          {/* Circular framed Vault Cube */}
          <div className="relative flex size-[224px] items-center justify-center overflow-hidden rounded-full border border-teal/40 bg-[#0A1310] shadow-[0_18px_48px_rgba(15,118,110,0.22)] sm:size-[252px]">
            <img
              src="/vault-cube.jpg"
              alt="Leash onchain vault cube"
              className="size-full object-cover"
              style={{ animation: "leashFloat 5s ease-in-out infinite" }}
            />
          </div>
          <style>{`@keyframes leashFloat { 0%, 100% { transform: translateY(0px) scale(1.04); } 50% { transform: translateY(-5px) scale(1.07); } }`}</style>
        </div>
      </div>
    </section>
  );
}

function CreateVault() {
  const tx = useTx();
  const [agent, setAgent] = useState("");
  const [cap, setCap] = useState("10.00");
  const [threshold, setThreshold] = useState("2.00");
  const [perMinute, setPerMinute] = useState("10");
  const [problem, setProblem] = useState<string | null>(null);

  async function submit() {
    setProblem(null);
    try {
      if (!isAddress(agent)) throw new Error("The agent address must be a 0x address.");
      if (!/^\d+$/.test(perMinute) || Number(perMinute) < 1) throw new Error("Max payments per minute must be a whole number.");
      const cfg = {
        dailyCap: toUnits(cap),
        defaultApprovalThreshold: toUnits(threshold),
        defaultMaxPerMinute: BigInt(perMinute),
        breakerBlocks: 3n,
        breakerWindow: 300n,
      };
      if (cfg.defaultApprovalThreshold > cfg.dailyCap) throw new Error("The approval amount can't be above the daily cap.");
      await tx.send([
        { address: factoryAddress, abi: leashVaultFactoryAbi, functionName: "createVault", args: [agent as Address, cfg] },
      ]);
    } catch (err) {
      setProblem(err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <Card>
      <h2 className="m-0 text-[17px] font-bold">Create your vault</h2>
      <span className="text-[13px] text-sub">
        These are your hard limits. Tightening them later is instant; loosening waits 10 minutes.
      </span>
      <label className="flex flex-col gap-1 text-sm">
        Agent address (public address only, never a private key)
        <input className={field} value={agent} onChange={(e) => setAgent(e.target.value.trim())} placeholder="0x…" />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Daily cap ($)
        <input className={field} value={cap} onChange={(e) => setCap(e.target.value)} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Default approval threshold ($)
        <input className={field} value={threshold} onChange={(e) => setThreshold(e.target.value)} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Default max payments per minute
        <input className={field} value={perMinute} onChange={(e) => setPerMinute(e.target.value)} />
      </label>
      <Primary onClick={submit} disabled={tx.pending} className="self-start">
        {tx.pending ? "Creating…" : "Create vault"}
      </Primary>
      <ErrorText error={problem ?? tx.error} />
    </Card>
  );
}

const VAULT_USES = [
  ["Give your agent a budget", "Each task gets its own budget, expiry and list of sellers it may pay."],
  ["Cap every day", "No more than your daily cap can leave in one day, across all tasks."],
  ["Ask you first", "Payments above your approval amount, to a new seller, or too fast wait for your OK."],
  ["Stop it any time", "Freeze the vault, pause a task or rotate a leaked agent key."],
  ["Pay only you back", "Withdrawals go only to your wallet. Your agent can never take the money out."],
];

/** Explains the vault beside the create form. */
function WhatIsAVault() {
  return (
    <Card>
      <h2 className="m-0 text-[17px] font-bold">What is a vault?</h2>
      <span className="text-sm leading-relaxed text-ink-2">
        Your vault is a smart contract that holds your test USDC. Your agent never holds the money: it can only ask the vault to pay, and the vault checks your rules every time.
      </span>
      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {VAULT_USES.map(([title, detail]) => (
          <li key={title} className="flex gap-3">
            <span className="mt-1.5 size-2 flex-none rotate-45 bg-teal-mid" aria-hidden="true" />
            <span className="flex flex-col gap-0.5">
              <span className="text-sm font-semibold text-ink">{title}</span>
              <span className="text-[13px] text-sub">{detail}</span>
            </span>
          </li>
        ))}
      </ul>
      <Link href="/docs/concepts/vaults-and-ownership" className="text-sm font-semibold text-teal">
        Read how vaults work →
      </Link>
    </Card>
  );
}

function Deposit({ vault }: { vault: Address }) {
  const tx = useTx();
  const [amount, setAmount] = useState("20.00");
  const [problem, setProblem] = useState<string | null>(null);

  async function submit() {
    setProblem(null);
    try {
      const units = toUnits(amount);
      if (units === 0n) throw new Error("Enter an amount above $0.");
      // One prompt with Base Account (EIP-5792); MetaMask confirms the approve, then the deposit.
      await tx.send([
        { address: usdcAddress, abi: usdcAbi, functionName: "approve", args: [vault, units] },
        { address: vault, abi: leashVaultAbi, functionName: "deposit", args: [units] },
      ]);
    } catch (err) {
      setProblem(err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <Card className="max-w-[560px]">
      <h2 className="m-0 text-[17px] font-bold">Fund your vault</h2>
      <span className="text-[13px] text-sub">Deposit test USDC. Your agent can only spend it through tasks you create.</span>
      <label className="flex flex-col gap-1 text-sm">
        Amount ($)
        <input className={field} value={amount} onChange={(e) => setAmount(e.target.value)} />
      </label>
      <Primary onClick={submit} disabled={tx.pending} className="self-start">
        {tx.pending ? "Depositing…" : "Approve and deposit"}
      </Primary>
      <ErrorText error={problem ?? tx.error} />
    </Card>
  );
}
