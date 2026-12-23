"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useConnection } from "wagmi";
import {
  Activity,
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
import { RibbonBackground } from "./RibbonBackground";
import { WalletChip } from "./WalletChip";
import { fmt } from "@/lib/money";
import { useMyVault, useVaultBalance } from "@/lib/vault";

const NAV = [
  { href: "/app", label: "Home", icon: Home },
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

  // Close the small-screen menu after moving to another page.
  useEffect(() => setMenu(false), [pathname]);

  return (
    <div className="relative isolate flex min-h-screen flex-col text-ink">
      {/* Fixed to the screen, so the canvas is viewport-sized instead of as tall as the page. */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10">
        <RibbonBackground className="" />
      </div>

      {/* The navbar, in the landing navbar's colours. */}
      <header className="sticky top-0 z-40 border-b border-[rgba(230,244,241,0.16)] bg-ink text-teal-wash">
        <div className="flex h-16 items-center gap-6 px-6">
          <Link href="/" className="flex shrink-0 items-center gap-2.5 text-teal-wash hover:text-teal-wash">
            <span className="brand-logo flex">
              <Logo light size={34} />
            </span>
            <span className="brand-name text-[26px]">Leash</span>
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
            <span className="hidden whitespace-nowrap rounded-full bg-white/10 px-3 py-1.5 text-[13px] sm:inline">
              {balance.data !== undefined ? fmt(balance.data) : "…"} <span className="text-[#B8C9C4]">test USDC</span>
            </span>
          )}
          <WalletChip />
          <button
            type="button"
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
            className="flex w-[104px] cursor-pointer items-center justify-center gap-2 rounded-lg border border-white/25 px-4 py-2 text-[13px] text-teal-wash transition-colors hover:border-teal-light xl:hidden"
          >
            {/* Three teal lines that turn into a cross while the menu is open. */}
            <span aria-hidden="true" className="relative h-3 w-4">
              <span className={`absolute left-0 h-0.5 w-4 rounded-full bg-teal-light transition-all duration-200 ${menu ? "top-[5px] rotate-45" : "top-0"}`} />
              <span className={`absolute left-0 top-[5px] h-0.5 w-4 rounded-full bg-teal-light transition-opacity duration-200 ${menu ? "opacity-0" : ""}`} />
              <span className={`absolute left-0 h-0.5 w-4 rounded-full bg-teal-light transition-all duration-200 ${menu ? "top-[5px] -rotate-45" : "top-[10px]"}`} />
            </span>
            {menu ? "Close" : "Menu"}
          </button>
        </div>
        {isMetaMask && (
          <div className="border-t border-[#FCD34D]/30 bg-[#FEF3C7] px-6 py-1.5 text-center text-xs font-medium text-[#92400E]">
            Testing mode (MetaMask EOA) · Use Base Account passkey for hardware-isolated owner approvals in production.
          </div>
        )}
        {menu && (
          <nav className="flex flex-col border-t border-[rgba(230,244,241,0.16)] px-4 py-2 xl:hidden">
            {/* Rows fade in; hovering grows a teal bar and nudges the text, and the current page keeps the bar and an arrow. */}
            {NAV.map((item) => {
              const active = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`menu-row group relative flex items-center gap-3 rounded-lg py-2.5 pr-3 text-[15px] transition-[padding,color] duration-200 ${
                    active ? "bg-teal-mid/12 pl-5 font-bold text-teal-wash" : "pl-3 text-[#B8C9C4] hover:pl-5 hover:text-teal-wash"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`absolute left-0 top-1/2 w-[2px] -translate-y-1/2 rounded-full bg-teal-mid transition-[height] duration-200 ${
                      active ? "h-3/5" : "h-0 group-hover:h-3/5"
                    }`}
                  />
                  <Icon
                    aria-hidden="true"
                    className={`size-4 shrink-0 transition-colors duration-200 ${
                      active ? "text-teal-light" : "text-[#8EA9A2] group-hover:text-teal-light"
                    }`}
                    strokeWidth={1.85}
                  />
                  {item.label}
                  {active && <span aria-hidden="true" className="ml-auto text-teal-light">→</span>}
                </Link>
              );
            })}
          </nav>
        )}
      </header>

      <main className="box-border flex min-w-0 flex-1 flex-col gap-5 px-8 py-7">{children}</main>
    </div>
  );
}

/** A page link in the bar; the current page is bright with a teal line along the bar's bottom edge. */
function NavLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`relative flex items-center whitespace-nowrap px-3 text-[14px] ${
        active ? "font-bold text-teal-wash" : "text-[#B8C9C4] hover:text-teal-wash"
      }`}
    >
      {children}
      {active && <span className="absolute inset-x-3 bottom-0 h-[2px] rounded-full bg-teal-mid" />}
    </Link>
  );
}
