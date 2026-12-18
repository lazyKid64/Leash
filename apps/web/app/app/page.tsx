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

/** Hero aligned with PageHeader: bold highlighted typography on the left, live 3D Vault Cube with rotating ring on the right. */
function WelcomeHero() {
  return (
    <section className="px-6 py-4 md:py-6">
      <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
        <div className="flex flex-col items-start">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.22em] text-teal">
            <span className="inline-block size-2.5 rotate-45 bg-teal-mid" />
            <span>Built on Base Sepolia</span>
          </div>

          <h2 className="mt-4 text-4xl font-extrabold uppercase leading-[0.98] tracking-tight text-ink sm:text-5xl md:text-[54px]">
            Onchain guardrails
            <br />
            for autonomous{" "}
            <span className="text-teal">agents.</span>
          </h2>

          <p className="mt-5 max-w-[480px] text-base leading-relaxed text-ink-2">
            Scope every task with a USDC cap, seller allowlist, and passkey escalation—so a leaked key or prompt injection can never drain your wallet.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3.5">
            <Link
              href="/app/live"
              className="group flex items-stretch overflow-hidden rounded-lg border border-line-2 bg-white text-xs font-bold uppercase tracking-[0.12em] text-ink shadow-sm transition-transform hover:-translate-y-0.5 hover:text-ink"
            >
              <span className="flex items-center justify-center bg-teal px-4 text-sm font-bold text-white transition-colors group-hover:bg-teal-dark">
                →
              </span>
              <span className="px-5 py-3.5">Explore live view</span>
            </Link>

            <Link
              href="/docs"
              className="flex items-center gap-2 rounded-lg border border-line-2 bg-white/90 px-5 py-3.5 text-xs font-bold uppercase tracking-[0.12em] text-ink shadow-sm transition-colors hover:border-teal hover:text-teal"
            >
              <span className="text-teal">▶</span>
              <span>How it works</span>
            </Link>
          </div>
        </div>

        {/* Live 3D Vault Cube with rotating tilted spending-cap ring (no extra rings) */}
        <div className="relative mx-auto flex size-[280px] items-center justify-center sm:size-[320px]">
          <div aria-hidden="true" className="absolute size-44 rounded-full bg-teal/20 blur-3xl" />

          {/* Tilted 3D plane holding the rotating spending-cap ring */}
          <div
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
            style={{ transform: "rotateX(64deg) rotateZ(-22deg)", transformStyle: "preserve-3d" }}
          >
            <svg
              viewBox="0 0 300 300"
              className="size-[270px] animate-[spin_14s_linear_infinite] sm:size-[305px]"
              aria-hidden="true"
            >
              <circle
                cx="150"
                cy="150"
                r="134"
                fill="none"
                stroke="#0F766E"
                strokeWidth="4"
                strokeDasharray="6 8"
                opacity="0.5"
              />
              <circle
                cx="150"
                cy="150"
                r="124"
                fill="none"
                stroke="#14B8A6"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeDasharray="110 150 55 150"
              />
              <circle cx="150" cy="26" r="6" fill="#5EEAD4" />
              <circle cx="274" cy="150" r="5" fill="#0F766E" />
            </svg>
          </div>

          {/* Floating Isometric Glass Vault Cube + Passkey Shield */}
          <svg
            viewBox="0 0 220 220"
            className="relative z-10 size-[190px] drop-shadow-[0_18px_32px_rgba(15,118,110,0.28)] sm:size-[215px]"
            style={{ animation: "leashCubeFloat 4.5s ease-in-out infinite" }}
            aria-label="Leash onchain vault cube"
          >
            <defs>
              <linearGradient id="cubeTop" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#5EEAD4" stopOpacity="0.88" />
                <stop offset="100%" stopColor="#14B8A6" stopOpacity="0.72" />
              </linearGradient>
              <linearGradient id="cubeLeft" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0F766E" stopOpacity="0.9" />
                <stop offset="100%" stopColor="#0F1A17" stopOpacity="0.95" />
              </linearGradient>
              <linearGradient id="cubeRight" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#115E59" stopOpacity="0.88" />
                <stop offset="100%" stopColor="#0F1A17" stopOpacity="0.92" />
              </linearGradient>
            </defs>
            {/* Outer cube faces */}
            <polygon points="110,28 184,70 110,112 36,70" fill="url(#cubeTop)" stroke="#99F6E4" strokeWidth="1.5" />
            <polygon points="36,70 110,112 110,192 36,150" fill="url(#cubeLeft)" stroke="#2DD4BF" strokeWidth="1.5" />
            <polygon points="184,70 184,150 110,192 110,112" fill="url(#cubeRight)" stroke="#14B8A6" strokeWidth="1.5" />
            {/* Inner shield emblem on front ridge */}
            <path
              d="M110 86 L130 95 V114 C130 128 121 139 110 144 C99 139 90 128 90 114 V95 Z"
              fill="#0A1310"
              fillOpacity="0.65"
              stroke="#5EEAD4"
              strokeWidth="2"
            />
            <path
              d="M103 114 L108 119 L118 108"
              fill="none"
              stroke="#5EEAD4"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <style>{`@keyframes leashCubeFloat { 0%, 100% { transform: translateY(0px); } 50% { transform: translateY(-7px); } }`}</style>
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
