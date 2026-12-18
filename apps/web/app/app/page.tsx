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
      {!isConnected && <WelcomeHero />}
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

/** Dark dot-grid hero with fanned perforated budget-ticket stack, modeled after the reference layout. */
function WelcomeHero() {
  return (
    <section
      className="relative overflow-hidden rounded-2xl border border-[rgba(230,244,241,0.14)] bg-[#0A1310] px-7 py-10 text-white shadow-xl md:px-11 md:py-12"
      style={{
        backgroundImage: "radial-gradient(rgba(94, 234, 212, 0.14) 1px, transparent 1px)",
        backgroundSize: "22px 22px",
      }}
    >
      <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        <div className="flex flex-col items-start">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#B8C9C4]">
            <span className="inline-block size-2.5 rotate-45 bg-teal-mid" />
            <span>Built on Base Sepolia</span>
          </div>

          <h1 className="mt-4 text-4xl font-extrabold uppercase leading-[0.98] tracking-tight text-white sm:text-5xl md:text-[56px]">
            Give your agent
            <br />
            a budget, not
            <br />
            your <span className="text-teal-mid">wallet.</span>
          </h1>

          <p className="mt-5 max-w-[440px] text-sm leading-relaxed text-[#B8C9C4]">
            Enforce spending caps, seller allowlists, and passkey approvals onchain for every x402 API call.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3.5">
            <Link
              href="/app/live"
              className="group flex items-stretch overflow-hidden rounded-lg bg-white text-xs font-bold uppercase tracking-[0.12em] text-ink transition-transform hover:-translate-y-0.5 hover:text-ink"
            >
              <span className="flex items-center justify-center bg-teal-mid px-3.5 text-sm font-bold text-ink transition-colors group-hover:bg-teal-light">
                →
              </span>
              <span className="px-5 py-3.5">Explore live view</span>
            </Link>

            <Link
              href="/docs"
              className="flex items-center gap-2 rounded-lg border border-[rgba(230,244,241,0.25)] bg-[#0F1A17]/80 px-5 py-3.5 text-xs font-bold uppercase tracking-[0.12em] text-white transition-colors hover:border-teal-mid hover:text-teal-light"
            >
              <span className="text-teal-mid">▶</span>
              <span>How it works</span>
            </Link>
          </div>
        </div>

        {/* Fanned stack of perforated budget-ticket cards */}
        <div className="relative mx-auto flex h-[280px] w-full max-w-[460px] items-center justify-center sm:h-[310px]">
          {/* Back tickets */}
          <div
            aria-hidden="true"
            className="absolute right-4 top-2 h-[185px] w-[320px] rotate-[9deg] rounded-2xl border border-teal/40 bg-[#122420] shadow-lg sm:w-[350px]"
            style={{ backgroundImage: "repeating-linear-gradient(135deg, rgba(20,184,166,0.08) 0 8px, transparent 8px 16px)" }}
          />
          <div
            aria-hidden="true"
            className="absolute right-7 top-6 h-[185px] w-[320px] rotate-[4deg] rounded-2xl border border-white/15 bg-[#162723] shadow-lg sm:w-[350px]"
          />
          <div
            aria-hidden="true"
            className="absolute right-10 top-10 h-[185px] w-[320px] -rotate-[2deg] rounded-2xl border border-teal/40 bg-[#10201C] shadow-lg sm:w-[350px]"
          />

          {/* Front perforated ticket */}
          <div className="relative z-10 mt-10 flex h-[196px] w-[330px] -rotate-[7deg] overflow-hidden rounded-2xl bg-[#F6FAF9] text-ink shadow-[0_24px_60px_rgba(0,0,0,0.65)] sm:w-[370px]">
            <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
              <div className="flex items-center justify-between text-[11px] font-semibold">
                <span className="flex items-center gap-1.5 text-ink">
                  <span className="inline-block size-2 rotate-45 bg-teal" />
                  Trip research
                </span>
                <span className="uppercase tracking-wider text-sub">Active ↗</span>
              </div>

              <div className="flex items-end justify-between gap-2">
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-sub">Budget left</div>
                  <div className="text-3xl font-extrabold leading-none tracking-tight sm:text-[34px]">$12.10</div>
                </div>
                <svg viewBox="0 0 96 38" className="h-9 w-24 shrink-0" aria-hidden="true">
                  <path
                    d="M2 30 L14 26 L26 28 L38 19 L50 22 L62 12 L74 15 L88 8"
                    fill="none"
                    stroke="#0F1A17"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle cx="88" cy="8" r="4" fill="#14B8A6" />
                </svg>
              </div>

              <div className="flex items-center justify-between border-t border-line pt-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-sub">
                <span>Cap $20.00</span>
                <span>→</span>
                <span>Spent $7.90</span>
              </div>
            </div>

            {/* Perforated divider */}
            <div className="relative flex w-0 flex-col items-center justify-between border-l-2 border-dashed border-[#0A1310]/25">
              <span className="-ml-2 -mt-2 size-4 rounded-full bg-[#0A1310]" />
              <span className="-mb-2 -ml-2 size-4 rounded-full bg-[#0A1310]" />
            </div>

            {/* Right teal stub */}
            <div className="flex w-[86px] flex-col items-center justify-between bg-teal-mid px-2.5 py-4 text-ink sm:w-[96px]">
              <span className="text-2xl font-extrabold tracking-tight">x402</span>
              <svg viewBox="0 0 60 36" className="h-9 w-14" aria-hidden="true">
                {[2, 6, 9, 14, 17, 22, 25, 28, 33, 38, 41, 46, 50, 54].map((x, idx) => (
                  <rect key={x} x={x} y="0" width={idx % 3 === 0 ? 3 : 1.5} height="36" fill="#0F1A17" />
                ))}
              </svg>
            </div>
          </div>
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
