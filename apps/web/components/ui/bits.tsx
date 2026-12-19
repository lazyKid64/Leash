"use client";
import { useState } from "react";
import Link from "next/link";
import { useConnection } from "wagmi";
import { STATUS_STYLE, type Status } from "@/lib/status";
import { DEMO_VAULT, DemoProvider } from "@/lib/demo";
import { useMyVault } from "@/lib/vault";
import { ConnectModal } from "@/components/ConnectModal";
import { BlockChainArt } from "./BlockChainArt";
import { ThreeDButton } from "./evilbuttons-3d-button";

/** The page title panel: title, subtitle and actions on the left, the animated block chain on the right (hidden on small screens). */
export function PageHeader({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <div className="title-glass relative isolate overflow-hidden rounded-[14px] px-6 py-6 md:min-h-[150px]">
      <BlockChainArt className="absolute inset-0 -z-10 hidden size-full md:block" />
      <div className="flex flex-col gap-4 md:max-w-[58%]">
        <div className="flex flex-col gap-1">
          <h1 className="m-0 text-[28px] font-bold">{title}</h1>
          {sub && <span className="text-lg text-sub">{sub}</span>}
        </div>
        {children && <div className="flex flex-wrap gap-2.5">{children}</div>}
      </div>
    </div>
  );
}

export function Card({ className = "", children }: { className?: string; children: React.ReactNode }) {
  return <section className={`app-card flex min-w-0 flex-col gap-3 rounded-[14px] border border-line bg-white p-5 ${className}`}>{children}</section>;
}

export function Pill({ status }: { status: Status }) {
  const s = STATUS_STYLE[status];
  return (
    <span className="whitespace-nowrap rounded-md px-2 py-1 text-xs font-semibold" style={{ background: s.bg, color: s.fg }}>
      {status}
    </span>
  );
}

export function ErrorText({ error }: { error: string | null | undefined }) {
  return error ? <span className="text-[13px] text-red">{error}</span> : null;
}

/** Big teal 3D action button with spring press & sheen. */
export function Primary({ className = "", ...props }: React.ComponentProps<typeof ThreeDButton>) {
  return <ThreeDButton tone="primary" className={`rounded-[12px] ${className}`} faceClassName="rounded-[12px] px-4 py-2.5" deckClassName="rounded-[12px]" {...props} />;
}

export function Secondary({ className = "", ...props }: React.ComponentProps<typeof ThreeDButton>) {
  return <ThreeDButton tone="secondary" className={`rounded-[12px] ${className}`} faceClassName="rounded-[12px] px-4 py-2.5" deckClassName="rounded-[12px]" {...props} />;
}

export function ConnectButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Primary onClick={() => setOpen(true)}>Connect wallet</Primary>
      <ConnectModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}

type DemoWhy = "no-wallet" | "no-vault" | "no-indexer";

/**
 * Renders the page for the connected owner's vault. Without a wallet, a vault or the indexer, it renders the same page
 * in demo mode with sample data, a banner on top and a call to action at the end.
 */
export function NeedVault({ children }: { children: (vault: `0x${string}`) => React.ReactNode }) {
  const { isConnected } = useConnection();
  const { vault, loading, error } = useMyVault();
  if (isConnected && loading) return <span className="text-sm text-sub">Loading your vault…</span>;
  if (vault) return <>{children(vault)}</>;
  const why: DemoWhy = !isConnected ? "no-wallet" : error ? "no-indexer" : "no-vault";
  return (
    <DemoProvider value={true}>
      <DemoBanner why={why} />
      {children(DEMO_VAULT)}
      <DemoCallToAction why={why} />
    </DemoProvider>
  );
}

const DEMO_NOTE: Record<DemoWhy, string> = {
  "no-wallet": "You're looking at sample data. Buttons show what they do, but nothing is sent.",
  "no-vault": "You don't have a vault yet, so this is sample data. Buttons show what they do, but nothing is sent.",
  "no-indexer": "The Leash indexer can't be reached, so this is sample data. Buttons show what they do, but nothing is sent.",
};

function DemoBanner({ why }: { why: DemoWhy }) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-[14px] border border-teal-light bg-teal-wash px-[18px] py-3">
      <span className="rounded-md bg-teal px-2 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-white">Demo</span>
      <span className="flex-1 text-[13px] text-teal-dark">{DEMO_NOTE[why]}</span>
    </div>
  );
}

function DemoCallToAction({ why }: { why: DemoWhy }) {
  return (
    <Card>
      <h2 className="m-0 text-[17px] font-bold">Use this with your own vault</h2>
      <span className="text-sm text-ink-2">
        {why === "no-wallet" && "Connect your wallet and create a vault. This page then shows your real payments, tasks and limits."}
        {why === "no-vault" && "Create your vault on the home page. This page then shows your real payments, tasks and limits."}
        {why === "no-indexer" && "Start the Leash indexer, then reload. This page then shows your real payments, tasks and limits."}
      </span>
      {why === "no-wallet" && <ConnectButton />}
      {why === "no-vault" && (
        <Link href="/app" className="self-start rounded-[10px] bg-teal px-4 py-[11px] text-sm font-semibold text-white hover:bg-teal-dark hover:text-white">
          Create your vault
        </Link>
      )}
    </Card>
  );
}
