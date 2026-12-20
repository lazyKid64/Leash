import type { Metadata } from "next";
import { Geist_Mono, Inter_Tight, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const mono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  style: ["normal", "italic"],
  variable: "--font-jetbrains",
});
const tight = Inter_Tight({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-inter-tight",
});
const geistMono = Geist_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-geist-mono",
});

export const metadata: Metadata = {
  title: "Leash",
  description: "Onchain USDC wallet for AI agents to pay APIs per request over x402 — with onchain budgets, allowlists, passkey approvals, and a live payment ledger.",
  icons: { icon: "/leash-logo.svg" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${mono.variable} ${tight.variable} ${geistMono.variable} dark`}>
      <body className="bg-[#010101] text-white antialiased">{children}</body>
    </html>
  );
}
