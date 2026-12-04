"use client";
import Link from "next/link";
import { useConnect, useConnection, useConnectors } from "wagmi";
import { STATUS_STYLE, type Status } from "@/lib/status";
import { useMyVault } from "@/lib/vault";
import { Button } from "./button";

export function PageHeader({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="m-0 text-[28px] font-bold">{title}</h1>
        {sub && <span className="text-sm text-sub">{sub}</span>}
      </div>
      {children && <div className="flex flex-wrap gap-2.5">{children}</div>}
    </div>
  );
}

export function Card({ className = "", children }: { className?: string; children: React.ReactNode }) {
  return <section className={`flex min-w-0 flex-col gap-3 rounded-[14px] border border-line bg-white p-5 ${className}`}>{children}</section>;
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

/** Big teal action button from the mockups. */
export function Primary(props: React.ComponentProps<typeof Button>) {
  return <Button {...props} className={`h-auto cursor-pointer rounded-[10px] bg-teal px-4 py-[11px] text-sm font-semibold text-white hover:bg-teal-dark ${props.className ?? ""}`} />;
}

export function Secondary(props: React.ComponentProps<typeof Button>) {
  return (
    <Button
      variant="outline"
      {...props}
      className={`h-auto cursor-pointer rounded-[10px] border-line-2 bg-white px-4 py-2.5 text-sm font-semibold text-ink ${props.className ?? ""}`}
    />
  );
}

export function ConnectButton() {
  const connectors = useConnectors();
  const { connect, isPending, error } = useConnect();
  return (
    <div className="flex flex-col items-start gap-2">
      {connectors.map((c) => (
        <Primary key={c.uid} onClick={() => connect({ connector: c })} disabled={isPending}>
          {isPending ? "Connecting…" : `Connect ${c.name}`}
        </Primary>
      ))}
      <ErrorText error={error?.message} />
    </div>
  );
}

/** Renders children only once a wallet is connected and owns a vault; otherwise points to onboarding. */
export function NeedVault({ children }: { children: (vault: `0x${string}`) => React.ReactNode }) {
  const { isConnected } = useConnection();
  const { vault, loading } = useMyVault();
  if (!isConnected) {
    return (
      <Card className="max-w-[520px]">
        <span className="text-sm">Connect your wallet to see this page.</span>
        <ConnectButton />
      </Card>
    );
  }
  if (loading) return <span className="text-sm text-sub">Loading your vault…</span>;
  if (!vault) {
    return (
      <Card className="max-w-[520px]">
        <span className="text-sm">You don&apos;t have a vault yet.</span>
        <Link href="/app" className="text-sm font-semibold">
          Create one
        </Link>
      </Card>
    );
  }
  return <>{children(vault)}</>;
}
