"use client";
import { useState } from "react";
import Link from "next/link";
import { useConnection } from "wagmi";
import { STATUS_STYLE, type Status } from "@/lib/status";
import { DEMO_VAULT, DemoProvider } from "@/lib/demo";
import { useMyVault } from "@/lib/vault";
import { ConnectModal } from "@/components/ConnectModal";
import { ThreeDButton } from "./evilbuttons-3d-button";

/** The dark cobalt panel with a dot grid that every page title sits on. */
export function Banner({ className = "", children }: { className?: string; children: React.ReactNode }) {
  return (
    <div
      className={`title-glass relative isolate overflow-hidden rounded-xl border border-white/10 px-6 py-6 ${className}`}
      style={{
        backgroundImage:
          "radial-gradient(rgba(159, 199, 255, 0.14) 1px, transparent 1px), linear-gradient(135deg, rgba(11, 67, 162, 0.34) 0%, #0B0C10 56%, #06070B 100%)",
        backgroundSize: "14px 14px, 100% 100%",
      }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -top-16 -z-10 size-72 rounded-full bg-[#2C4CFD]/18 blur-3xl"
      />
      {children}
    </div>
  );
}

export function PageHeader({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <Banner className="md:min-h-[136px]">
      <div className="flex flex-col gap-4 md:max-w-[70%]">
        <div className="flex flex-col gap-1.5">
          <h1 className="m-0 text-[30px] font-medium tracking-[-0.025em] text-white">{title}</h1>
          {sub && <span className="text-[15.5px] leading-relaxed text-[#9FC7FF]">{sub}</span>}
        </div>
        {children && <div className="flex flex-wrap gap-2.5">{children}</div>}
      </div>
    </Banner>
  );
}

export function Card({ className = "", children }: { className?: string; children: React.ReactNode }) {
  return (
    <section className={`app-card flex min-w-0 flex-col gap-3 rounded-xl border border-white/10 bg-[#0B0C10] p-5 text-white ${className}`}>
      {children}
    </section>
  );
}

export function Pill({ status }: { status: Status }) {
  const s = STATUS_STYLE[status];
  return (
    <span
      className="whitespace-nowrap rounded-md border px-2 py-1 font-mono text-[11px] font-medium"
      style={{ background: s.bg, color: s.fg, borderColor: s.border }}
    >
      {status}
    </span>
  );
}

export function ErrorText({ error }: { error: string | null | undefined }) {
  return error ? <span className="text-[13px] text-[#FF8A65]">{error}</span> : null;
}

type ButtonProps = React.ComponentProps<typeof ThreeDButton> & { small?: boolean };

/** The app's raised buttons. Give one an `href` to make it a link. */
function Raised({ className = "", small, ...props }: ButtonProps) {
  return (
    <ThreeDButton
      className={`rounded-[8px] ${small ? "pb-1" : ""} ${className}`}
      faceClassName={small ? "rounded-[8px] px-3 py-1.5 text-[13px]" : "rounded-[8px] px-4 py-2.5"}
      deckClassName="rounded-[8px]"
      {...props}
    />
  );
}
export const Primary = (props: ButtonProps) => <Raised tone="primary" {...props} />;
export const Secondary = (props: ButtonProps) => <Raised tone="secondary" {...props} />;
/** For what stops or removes something. */
export const Danger = (props: ButtonProps) => <Raised tone="danger" {...props} />;
/** For what is waiting on the owner. */
export const Warning = (props: ButtonProps) => <Raised tone="warning" {...props} />;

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

/** `plain` leaves out the demo banner and the closing card, for a page that explains its own demo. */
export function NeedVault({ children, plain }: { children: (vault: `0x${string}`) => React.ReactNode; plain?: boolean }) {
  const { isConnected } = useConnection();
  const { vault, loading, error } = useMyVault();
  if (isConnected && loading) return <span className="text-sm text-[#7E8CA8]">Loading your vault…</span>;
  if (vault) return <>{children(vault)}</>;
  const why: DemoWhy = !isConnected ? "no-wallet" : error ? "no-indexer" : "no-vault";
  return (
    <DemoProvider value={true}>
      {!plain && <DemoBanner why={why} />}
      {children(DEMO_VAULT)}
      {!plain && <DemoCallToAction why={why} />}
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
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#2C4CFD]/40 bg-[#0B43A2]/22 px-[18px] py-3">
      <span className="rounded bg-[#2C4CFD] px-2 py-0.5 font-mono text-[10.5px] font-medium uppercase tracking-[0.14em] text-white">
        Demo
      </span>
      <span className="flex-1 text-[13px] text-[#D7E5FF]">{DEMO_NOTE[why]}</span>
    </div>
  );
}

function DemoCallToAction({ why }: { why: DemoWhy }) {
  return (
    <Card>
      <h2 className="m-0 text-[17px] font-medium">Use this with your own vault</h2>
      <span className="text-sm text-[#B8C4DC]">
        {why === "no-wallet" && "Connect your wallet and create a vault. This page then shows your real payments, tasks and limits."}
        {why === "no-vault" && "Create your vault on the home page. This page then shows your real payments, tasks and limits."}
        {why === "no-indexer" && "Start the Leash indexer, then reload. This page then shows your real payments, tasks and limits."}
      </span>
      {why === "no-wallet" && <div><ConnectButton /></div>}
      {why === "no-vault" && (
        <Primary className="self-start"
          href="/app"
        >
          Create your vault
        </Primary>
      )}
    </Card>
  );
}
