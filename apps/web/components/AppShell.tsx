"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useConnection } from "wagmi";
import {
  Activity,
  Bot,
  BookOpen,
  Home,
  Plug,
  PlusCircle,
  ReceiptText,
  ShieldCheck,
  SlidersHorizontal,
  Swords,
} from "lucide-react";
import { Logo } from "./Logo";
import { WalletChip } from "./WalletChip";
import { fmt } from "@/lib/money";
import { useMyVault, useVaultBalance } from "@/lib/vault";

const NAV = [
  { href: "/app", label: "Home", icon: Home },
  { href: "/app/agent", label: "Agent", icon: Bot },
  { href: "/app/live", label: "Live view", icon: Activity },
  { href: "/app/playground", label: "Playground", icon: Swords },
  { href: "/app/ledger", label: "Ledger", icon: ReceiptText },
  { href: "/app/new-task", label: "New task", icon: PlusCircle },
  { href: "/app/rules", label: "Rules", icon: SlidersHorizontal },
  { href: "/app/connect", label: "Connect agent", icon: Plug },
  { href: "/app/security", label: "Security", icon: ShieldCheck },
  { href: "/docs", label: "Docs", icon: BookOpen },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [menu, setMenu] = useState(false);
  const { connector } = useConnection();
  const { vault } = useMyVault();
  const balance = useVaultBalance(vault);
  const isMetaMask = connector?.name.toLowerCase().includes("metamask");

  useEffect(() => setMenu(false), [pathname]);

  return (
    <div className="relative isolate flex min-h-screen flex-col bg-[#010101] text-white">
      {/* Subtle cobalt ambient wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-[520px]"
        style={{
          background:
            "radial-gradient(ellipse 65% 55% at 50% -10%, rgba(11, 67, 162, 0.36) 0%, rgba(1, 1, 1, 0) 72%)",
        }}
      />

      {/* Sticky navbar in dark cobalt system */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#010101]/88 text-white backdrop-blur-md">
        <div className="mx-auto flex h-[60px] max-w-[1710px] items-center gap-2 px-4 sm:gap-5 lg:px-5 xl:px-12">
          <Link href="/" className="flex shrink-0 items-center gap-2.5 !text-white hover:!text-white">
            <span className="brand-logo flex">
              <Logo light size={28} />
            </span>
            <span className="brand-name text-[23px]">leash</span>
          </Link>

          <nav className="hidden h-full items-stretch gap-1 xl:flex">
            {NAV.map((item) => (
              <NavLink key={item.href} href={item.href} active={pathname === item.href}>
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex-1" />

          {vault && (
            <span className="hidden whitespace-nowrap rounded-full border border-white/10 bg-[#0B0C10] px-3 py-1.5 font-mono text-[12px] text-white sm:inline">
              {balance.data !== undefined ? fmt(balance.data) : "…"} <span className="text-[#7E8CA8]">test USDC</span>
            </span>
          )}

          <WalletChip />

          <button
            type="button"
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
            className="flex w-[88px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-md border border-white/15 bg-white/5 px-2 sm:w-[98px] sm:px-3.5 py-2 text-[13px] text-white transition-colors hover:border-[#2C4CFD] xl:hidden"
          >
            <span aria-hidden="true" className="relative h-3 w-4">
              <span className={`absolute left-0 h-0.5 w-4 rounded-full bg-[#6F8BFF] transition-all duration-200 ${menu ? "top-[5px] rotate-45" : "top-0"}`} />
              <span className={`absolute left-0 top-[5px] h-0.5 w-4 rounded-full bg-[#6F8BFF] transition-opacity duration-200 ${menu ? "opacity-0" : ""}`} />
              <span className={`absolute left-0 h-0.5 w-4 rounded-full bg-[#6F8BFF] transition-all duration-200 ${menu ? "top-[5px] -rotate-45" : "top-[10px]"}`} />
            </span>
            {menu ? "Close" : "Menu"}
          </button>
        </div>

        {isMetaMask && (
          <div className="border-t border-[#FBBF24]/25 bg-[#FBBF24]/10 px-6 py-1.5 text-center text-xs font-medium text-[#FBBF24]">
            Testing mode (MetaMask EOA) · Use Base Account passkey for hardware-isolated owner approvals in production.
          </div>
        )}

        {menu && (
          <nav className="flex flex-col border-t border-white/10 bg-[#050609]/96 px-4 py-2 backdrop-blur-md xl:hidden">
            {NAV.map((item) => {
              const active = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`menu-row group relative flex items-center gap-3 rounded-lg py-2.5 pr-3 text-[15px] transition-[padding,color] duration-200 ${
                    active ? "bg-[#2C4CFD]/18 pl-5 font-medium !text-white" : "pl-3 !text-white/65 hover:pl-5 hover:!text-white"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`absolute left-0 top-1/2 w-[2px] -translate-y-1/2 rounded-full bg-[#2C4CFD] transition-[height] duration-200 ${
                      active ? "h-3/5" : "h-0 group-hover:h-3/5"
                    }`}
                  />
                  <Icon
                    aria-hidden="true"
                    className={`size-4 shrink-0 transition-colors duration-200 ${
                      active ? "text-[#6F8BFF]" : "text-white/45 group-hover:text-[#9FC7FF]"
                    }`}
                    strokeWidth={1.85}
                  />
                  {item.label}
                  {active && <span aria-hidden="true" className="ml-auto text-[#6F8BFF]">→</span>}
                </Link>
              );
            })}
          </nav>
        )}
      </header>

      {/* Outer architectural vertical rail grid framing every app page */}
      <div className="mx-auto flex w-full max-w-[1710px] flex-1 flex-col px-3 lg:px-5 xl:px-12">
        <main className="box-border flex min-w-0 flex-1 flex-col gap-5 border-x border-white/10 px-5 py-7 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}

/** A page link in the bar; the current page is bright white with an electric blue underline. */
function NavLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`relative flex items-center whitespace-nowrap px-3 text-[13.5px] tracking-[-0.015em] transition-colors ${
        active ? "font-medium !text-white" : "!text-white/65 hover:!text-white"
      }`}
    >
      {children}
      {active && <span className="absolute inset-x-3 bottom-0 h-[2px] rounded-full bg-[#2C4CFD] shadow-[0_0_10px_#2C4CFD]" />}
    </Link>
  );
}
