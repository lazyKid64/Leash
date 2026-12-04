"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useConnection, useDisconnect } from "wagmi";
import { Logo } from "./Logo";
import { RibbonBackground } from "./RibbonBackground";
import { fmt } from "@/lib/money";
import { short } from "@/lib/chain";
import { useMyVault, useVaultBalance } from "@/lib/vault";

const NAV = [
  { href: "/app", label: "Home" },
  { href: "/app/live", label: "Live view" },
  { href: "/app/ledger", label: "Ledger" },
  { href: "/app/new-task", label: "New task" },
  { href: "/app/rules", label: "Rules" },
  { href: "/app/connect", label: "Connect agent" },
  { href: "/app/security", label: "Security" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { address } = useConnection();
  const { disconnect } = useDisconnect();
  const { vault } = useMyVault();
  const balance = useVaultBalance(vault);

  return (
    <div className="relative isolate flex min-h-screen flex-wrap text-ink">
      <RibbonBackground />
      <aside className="box-border flex max-w-[240px] flex-[1_1_220px] flex-col gap-1.5 border-r border-line bg-white px-4 py-6">
        <Link href="/" className="flex items-center gap-2.5 px-2 pb-5 text-ink hover:text-ink">
          <Logo />
          <span className="text-[19px] font-bold">Leash</span>
        </Link>
        {NAV.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`rounded-[10px] px-3 py-[11px] text-[15px] ${
                active ? "bg-teal-wash font-semibold text-teal-dark" : "text-ink-2 hover:text-ink"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
        <div className="flex-1" />
        {vault && (
          <div className="flex flex-col gap-1 rounded-xl border border-line bg-bg p-3.5">
            <span className="text-xs text-sub">Wallet balance</span>
            <span className="text-[22px] font-semibold">
              {balance.data !== undefined ? fmt(balance.data) : "…"} <span className="text-[13px] text-sub">test USDC</span>
            </span>
          </div>
        )}
        {address && (
          <button
            type="button"
            onClick={() => disconnect()}
            className="mt-2 cursor-pointer rounded-[10px] px-3 py-2 text-left text-xs text-sub hover:text-ink"
          >
            {short(address)} · Disconnect
          </button>
        )}
      </aside>
      <main className="box-border flex min-w-0 flex-[999_1_640px] flex-col gap-5 px-8 py-7">{children}</main>
    </div>
  );
}
