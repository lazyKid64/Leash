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

/** Open light-canvas judge & builder hero with light Onchain Policy Engine box. */
function WelcomeHero({ onNavigate }: { onNavigate: (href: string) => void }) {
  return (
    <section className="flex flex-col gap-5 pt-1">
      {/* Top status & verification strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-white/85 px-4 py-2.5 backdrop-blur-sm">
        <div className="flex items-center gap-2.5 text-[11px] font-bold uppercase tracking-[0.18em] text-teal-dark">
          <span className="relative flex size-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-teal opacity-75" />
            <span className="relative inline-flex size-2 rounded-full bg-teal" />
          </span>
          <span>Base Sepolia · ERC-1271 + EIP-3009 + x402</span>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-sub">
          <span className="rounded-md bg-teal-wash px-2 py-0.5 font-bold text-teal-dark">12 / 12 Invariants</span>
          <span>·</span>
          <span>100% Vault Coverage</span>
          <span>·</span>
          <span>Slither 0 High</span>
        </div>
      </div>

      {/* Main command split */}
      <div className="grid items-center gap-6 lg:grid-cols-[minmax(0,1.02fr)_minmax(0,1.08fr)]">
        <div className="flex flex-col items-start">
          <h1
            className="m-0 font-tight font-extrabold uppercase tracking-tight text-ink"
            style={{ fontSize: "clamp(2.4rem, 4.1vw, 3.65rem)", lineHeight: 0.94 }}
          >
            Don&apos;t give agents
            <br />
            your wallet. Give
            <br />
            them{" "}
            <span
              className="inline-block text-teal"
              style={{
                textShadow:
                  "0 1px 0 #0B5C4E, 0 2px 0 #094D41, 0 3px 0 #073E34, 0 4px 0 #052F27, 0 8px 18px rgba(11, 34, 29, 0.22)",
              }}
            >
              a leash.
            </span>
          </h1>

          <p className="mt-4 max-w-[490px] text-[15px] leading-relaxed text-ink-2">
            Onchain USDC caps, seller allowlists, and passkey escalation—powered by gasless{" "}
            <code className="text-xs font-semibold text-teal-dark">*BySig</code>, sub-second{" "}
            <code className="text-xs font-semibold text-teal-dark">LeashSession</code> vouchers, and AP2{" "}
            <code className="text-xs font-semibold text-teal-dark">intentHash</code>.
          </p>

          {/* Light Onchain Policy Engine box */}
          <div className="mt-5 w-full max-w-[500px] overflow-hidden rounded-xl border border-line bg-white/90 p-3.5 text-ink shadow-xs backdrop-blur-sm">
            <div className="mb-2 flex items-center justify-between border-b border-line-3 pb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-teal-dark">
              <span>Onchain Policy Engine</span>
              <span className="text-sub">Enforced before USDC moves</span>
            </div>
            <div className="grid gap-1.5 font-mono text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-teal-dark">01 · BUDGET</span>
                <span className="text-ink-2">Task cap · daily limit · hourly smurfing guard</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-teal-dark">02 · AUTH</span>
                <span className="text-ink-2">Zero-ETH *BySig · Passkey I-HITL · Sessions</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-teal-dark">03 · DEFEND</span>
                <span className="text-ink-2">Auto-pause · Cross-vault KYT · SSRF guard</span>
              </div>
            </div>
          </div>

          {/* Single-row CTAs matching app-wide Primary & Secondary 3D buttons */}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Primary onClick={() => onNavigate("/app/playground")}>
              ⚔ Attack vs Defend
            </Primary>

            <Secondary onClick={() => onNavigate("/app/live")}>
              Live view →
            </Secondary>

            <Link
              href="/docs/guides/sdk"
              className="px-2 py-2 text-xs font-bold uppercase tracking-[0.12em] text-teal-dark underline-offset-4 hover:underline"
            >
              @leash/sdk ↗
            </Link>
          </div>
        </div>

        {/* Interactive Vault Relay Stage with mint gradient + dot-grid background */}
        <div
          className="relative mx-auto flex w-full max-w-[620px] flex-col overflow-hidden rounded-2xl border border-teal/20 bg-gradient-to-br from-[#F4FBF9] via-[#E8F6F2] to-[#DCF0EA] p-3 shadow-[0_18px_46px_-22px_rgba(11,34,29,0.28)]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 60% 52%, rgba(20, 184, 166, 0.14), transparent 62%), radial-gradient(rgba(15, 118, 110, 0.16) 1px, transparent 1px), linear-gradient(135deg, #F4FBF9 0%, #E8F6F2 55%, #DCF0EA 100%)",
            backgroundSize: "100% 100%, 18px 18px, 100% 100%",
          }}
        >
          <div className="mb-1 flex items-center justify-between border-b border-teal/15 px-3 pb-2 pt-1 text-[10px] font-bold uppercase tracking-[0.18em] text-sub">
            <span className="flex items-center gap-1.5 text-teal-dark">
              <span className="inline-block size-1.5 rounded-full bg-teal" />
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
