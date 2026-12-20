"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { isAddress, type Address } from "viem";
import { useConnection } from "wagmi";
import { leashVaultAbi, leashVaultFactoryAbi, usdcAbi } from "shared";
import { Card, ErrorText, PageHeader, Primary, Secondary } from "@/components/ui/bits";
import WebhookRelay from "@/components/ui/webhook-relay";
import { factoryAddress, usdcAddress } from "@/lib/chain";
import { fmt, toUnits } from "@/lib/money";
import { useTx } from "@/lib/tx";
import { useMyVault, useVaultBalance } from "@/lib/vault";

const field = "rounded-lg border border-white/15 bg-[#06070B] px-3 py-[11px] text-sm text-white placeholder:text-white/35 focus:border-[#2C4CFD] focus:outline-none";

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
      {!isConnected && <WelcomeHero onNavigate={(href) => router.push(href)} />}
      {isConnected && (
        <>
          <PageHeader title="Welcome to Leash" sub="Give your AI agent a budget, not your wallet." />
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

/** Dark cobalt command hero. */
function WelcomeHero({ onNavigate }: { onNavigate: (href: string) => void }) {
  return (
    <section className="flex flex-col gap-5 pt-1">
      {/* Top status & verification strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0B0C10] px-4 py-2.5">
        <div className="flex items-center gap-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-[#9FC7FF]">
          <span className="relative flex size-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#2C4CFD] opacity-75" />
            <span className="relative inline-flex size-2 rounded-full bg-[#2C4CFD]" />
          </span>
          <span>Base Sepolia · ERC-1271 + EIP-3009 + x402</span>
        </div>
        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#7E8CA8]">
          <span className="rounded bg-[#0B43A2]/45 px-2 py-0.5 text-[#9FC7FF]">12 / 12 Invariants</span>
          <span>·</span>
          <span>100% Vault Coverage</span>
          <span>·</span>
          <span className="text-[#00D294]">Slither 0 High</span>
        </div>
      </div>

      {/* Main command split */}
      <div className="grid items-center gap-6 lg:grid-cols-[minmax(0,1.02fr)_minmax(0,1.08fr)]">
        <div className="flex flex-col items-start">
          <h1
            className="m-0 font-tight font-extrabold uppercase tracking-tight text-white"
            style={{ fontSize: "clamp(2.4rem, 4.1vw, 3.65rem)", lineHeight: 0.94 }}
          >
            Don&apos;t give agents
            <br />
            your wallet. Give
            <br />
            them{" "}
            <span
              className="inline-block text-[#4C6BFF]"
              style={{
                textShadow:
                  "0 1px 0 #1E38B8, 0 2px 0 #162B94, 0 3px 0 #102070, 0 4px 0 #0B164F, 0 10px 24px rgba(44, 76, 253, 0.45)",
              }}
            >
              a leash.
            </span>
          </h1>

          <p className="mt-4 max-w-[500px] text-[15px] leading-relaxed text-[#B8C4DC]">
            Give your agent an onchain USDC wallet to pay for APIs and services per request over x402—with spending caps,
            seller allowlists, threshold passkey approvals, and a live payment log powered by{" "}
            <code className="font-mono text-xs text-[#9FC7FF]">*BySig</code> and{" "}
            <code className="font-mono text-xs text-[#9FC7FF]">LeashSession</code>.
          </p>

          {/* Dark cobalt Onchain Policy Engine box */}
          <div className="mt-5 w-full max-w-[500px] overflow-hidden rounded-xl border border-white/10 bg-[#0B0C10] p-4 text-white">
            <div className="mb-2.5 flex items-center justify-between border-b border-white/10 pb-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[#6F8BFF]">
              <span>Onchain Policy Engine</span>
              <span className="text-[#7E8CA8]">Enforced before USDC moves</span>
            </div>
            <div className="grid gap-2 font-mono text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#6F8BFF]">01 · BUDGET</span>
                <span className="text-[#B8C4DC]">Task cap · daily limit · hourly smurfing guard</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#6F8BFF]">02 · AUTH</span>
                <span className="text-[#B8C4DC]">Zero-ETH *BySig · Passkey I-HITL · Sessions</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#6F8BFF]">03 · DEFEND</span>
                <span className="text-[#B8C4DC]">Auto-pause · Cross-vault KYT · SSRF guard</span>
              </div>
            </div>
          </div>

          {/* Single-row CTAs matching app-wide Primary & Secondary 3D buttons */}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Primary onClick={() => onNavigate("/app/playground")}>
              ⚔ Attack vs Defend
            </Primary>

            <Secondary onClick={() => onNavigate("/app/live")}>
              Live view →
            </Secondary>

            <Link
              href="/docs/guides/sdk"
              className="px-2 py-2 font-mono text-xs uppercase tracking-[0.12em] !text-[#9FC7FF] underline-offset-4 hover:underline hover:!text-white"
            >
              @leash/sdk ↗
            </Link>
          </div>
        </div>

        {/* Interactive Vault Relay Stage with dark cobalt gradient + dot-grid background */}
        <div
          className="relative mx-auto flex w-full max-w-[620px] flex-col overflow-hidden rounded-2xl border border-white/10 p-3 shadow-[0_24px_60px_-24px_rgba(11,67,162,0.45)]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 60% 52%, rgba(44, 76, 253, 0.24), transparent 62%), radial-gradient(rgba(159, 199, 255, 0.14) 1px, transparent 1px), linear-gradient(135deg, #0E152B 0%, #090D18 55%, #05070D 100%)",
            backgroundSize: "100% 100%, 18px 18px, 100% 100%",
          }}
        >
          <div className="mb-1 flex items-center justify-between border-b border-white/10 px-3 pb-2 pt-1 font-mono text-[10px] uppercase tracking-[0.18em] text-[#7E8CA8]">
            <span className="flex items-center gap-1.5 text-[#9FC7FF]">
              <span className="inline-block size-1.5 rounded-full bg-[#2C4CFD]" />
              Live x402 Relay Simulation
            </span>
            <span>Click FETCH inside →</span>
          </div>
          <WebhookRelay />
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
