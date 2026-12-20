import { Geist_Mono, Inter_Tight } from "next/font/google";
import Link from "next/link";
import { deployments } from "shared";
import { Logo } from "@/components/Logo";
import { AboutWireframeGlobe, HeroParticleMountain, LeashButton } from "@/components/landing/LeashCanvas";
import {
  AttackSurfaceSection,
  DeployTiersSection,
  FaqSection,
  GuardrailsSection,
  IntegrationsSection,
  PlatformSection,
  ProofSection,
  LeashNav,
} from "@/components/landing/LeashSections";

const interTight = Inter_Tight({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-inter-tight" });
const geistMono = Geist_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-geist-mono" });

const REPO = "https://github.com/lazyKid64/Leash";
const factory = deployments.baseSepolia.factory;

function DottedDivider() {
  return (
    <div
      aria-hidden="true"
      className="h-11 border-t border-white/10"
      style={{
        backgroundImage: "radial-gradient(rgba(255,255,255,0.13) 1px, transparent 1px)",
        backgroundSize: "10px 10px",
      }}
    />
  );
}

export default function LeashLanding() {
  return (
    <div
      id="top"
      className={`min-h-screen bg-[#010101] text-white antialiased ${interTight.variable} ${geistMono.variable}`}
      style={{ fontFamily: "var(--font-inter-tight), Inter, sans-serif" }}
    >
      <LeashNav />

      {/* Outer 48px vertical rail columns flanking the inner bordered architectural grid */}
      <div className="mx-auto max-w-[1710px] px-3 lg:px-12">
        <div className="border-x border-white/10">
          <main>
            {/* 1. HERO */}
            <section className="relative flex min-h-[100svh] items-end overflow-hidden bg-[#000000] pt-16">
              <HeroParticleMountain />
              {/* Cobalt-blue bottom glow overlay */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background: "linear-gradient(180deg, rgba(11,67,162,0) 56%, rgba(11,67,162,0.72) 84%, #0b43a2 100%)",
                }}
              />

              <div className="relative z-10 w-full max-w-[820px] px-5 pb-12 lg:px-10 lg:pb-14">
                {/* Exact announcement pill with separated arrow segment */}
                <Link
                  href="/app/security"
                  className="inline-flex items-stretch overflow-hidden rounded-[5px] bg-white p-[2px] text-[13px] font-medium text-[#0b43a2] shadow-[0_8px_28px_rgba(0,0,0,0.45)] transition-transform hover:-translate-y-0.5 hover:text-[#0b43a2]"
                >
                  <span className="flex items-center rounded-[3px] bg-[#0b43a2] px-2 py-0.5 font-mono text-[11px] font-medium uppercase text-white">
                    NEW
                  </span>
                  <span className="px-2.5 py-0.5 text-[13.5px] leading-snug">
                    12/12 fuzzed invariants, 190 Foundry &amp; 10 MCP security tests verified
                  </span>
                  <span className="flex items-center border-l border-[#0b43a2]/15 px-2 text-[#0b43a2]">
                    →
                  </span>
                </Link>

                <h1
                  className="mt-5 font-normal text-white"
                  style={{ fontSize: "clamp(2.75rem, 4.75vw, 4.25rem)", lineHeight: 1.07, letterSpacing: "-0.025em" }}
                >
                  Onchain Guardrails
                  <br />
                  For Autonomous Agents
                </h1>

                <p
                  className="mt-4 max-w-[600px] text-[16px] leading-[1.45] text-[#9fc7ff]"
                  style={{ textShadow: "0 2px 4px rgba(0,0,0,0.5)" }}
                >
                  Give AI agents their own Base Sepolia USDC wallet to pay for APIs, data, and services per request over x402 — with onchain spending limits, seller allowlists, passkey approvals above a threshold, and a full payment ledger.
                </p>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <LeashButton href="/app/playground" variant="primary">
                    Try Attack Playground
                  </LeashButton>
                  <LeashButton href="/app/live" variant="secondary">
                    Explore Live View
                  </LeashButton>
                </div>
              </div>
            </section>

            {/* 2. ABOUT */}
            <section
              id="about"
              className="relative overflow-hidden border-t border-white/10 px-5 py-20 lg:px-10"
              style={{
                background:
                  "linear-gradient(to bottom, #0b43a2 0%, rgba(11,67,162,0.55) 22%, rgba(11,67,162,0.16) 48%, rgba(1,1,1,0) 76%)",
              }}
            >
              <div className="grid items-center gap-12 lg:grid-cols-[0.95fr_1.05fr]">
                <div>
                  <span className="inline-block rounded bg-[#0b43a2] px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.14em] text-white">
                    About Leash
                  </span>
                  <h2
                    className="mt-5 text-4xl font-normal tracking-[-0.025em] text-white sm:text-5xl"
                    style={{ lineHeight: 1.07 }}
                  >
                    Security that moves as fast as the agents it guards
                  </h2>
                  <p className="mt-5 max-w-[48ch] text-[15px] leading-relaxed text-[#9fc7ff]">
                    An agent that can pay needs a key that can pay. With a plain wallet key, a single prompt injection or leaked secret drains every dollar instantly.
                  </p>
                  <p className="mt-3.5 max-w-[48ch] text-[15px] leading-relaxed text-white/75">
                    Leash puts your USDC inside an owner-controlled ERC-1271 vault. The agent key can only ask; the contract runs six ordered checks and builds every EIP-3009 transfer itself.
                  </p>

                  {/* 3-column hairline box with 3-line descriptions */}
                  <div className="mt-8 grid max-w-[540px] divide-y divide-white/15 border border-white/15 bg-[#010101]/55 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                    <div className="p-4">
                      <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-white">Check</div>
                      <p className="mt-2 text-[12px] leading-[1.55] text-white/60">
                        Verify task budget, daily cap, seller allowlist, and quote price onchain before signing.
                      </p>
                    </div>
                    <div className="p-4">
                      <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-white">Escalate</div>
                      <p className="mt-2 text-[12px] leading-[1.55] text-white/60">
                        Route over-threshold payments, new sellers, and bursts to your phone passkey.
                      </p>
                    </div>
                    <div className="p-4">
                      <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#6f8bff]">Contain</div>
                      <p className="mt-2 text-[12px] leading-[1.55] text-white/60">
                        Auto-pause tasks after 3 blocked attempts in 5 min so an exploit never lands twice.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Wireframe Globe + Overlapping Vertical-Timeline Stepper & Timestamped Event Stream */}
                <div className="relative flex min-h-[500px] items-center justify-center">
                  <AboutWireframeGlobe />

                  {/* Vertical-timeline stepper card */}
                  <div className="absolute left-0 top-4 w-[285px] rounded-xl border border-white/15 bg-[#0c0e14]/92 p-4 shadow-2xl backdrop-blur-md sm:left-4">
                    <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                      <span className="flex items-center gap-2 text-[12.5px] font-medium text-white">
                        <span className="size-2 rounded-full bg-[#3b6bff] shadow-[0_0_8px_#3b6bff]" />
                        Live vault
                      </span>
                      <span className="font-mono text-[10.5px] text-white/45">VAULT-7F4F</span>
                    </div>

                    <div className="mt-3.5 flex flex-col">
                      {[
                        { title: "Intent hashed", sub: "clima.example · ap2-intent", active: true, badge: "running" },
                        { title: "Policy checked", sub: "6 rules · score 0.98", active: false },
                        { title: "ERC-1271 signed", sub: "EIP-3009 single-use", active: false },
                        { title: "x402 settled", sub: "38 ms · $0.10 USDC", active: false },
                      ].map((step, i, arr) => (
                        <div key={step.title} className="relative flex gap-3 pb-3.5 last:pb-0">
                          {i < arr.length - 1 && (
                            <span aria-hidden="true" className="absolute left-[5px] top-3.5 bottom-0 w-px bg-white/15" />
                          )}
                          <span
                            className={`relative z-10 mt-1 size-[11px] shrink-0 rounded-full border ${
                              step.active
                                ? "border-[#6f8bff] bg-[#2c4cfd] shadow-[0_0_10px_rgba(44,76,253,0.9)]"
                                : "border-white/25 bg-[#0c0e14]"
                            }`}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className={`text-[12px] ${step.active ? "font-medium text-white" : "text-white/55"}`}>
                                {step.title}
                              </span>
                              {step.badge && (
                                <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[9.5px] text-white/80">
                                  {step.badge}
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 font-mono text-[10.5px] text-white/40">{step.sub}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Timestamped Event Stream Card */}
                  <div className="absolute bottom-6 right-0 w-[330px] rounded-xl border border-white/15 bg-[#0c0e14]/92 p-4 shadow-2xl backdrop-blur-md sm:right-2">
                    <div className="flex items-center justify-between border-b border-white/10 pb-2 text-[12px]">
                      <span className="font-medium text-white">Event stream</span>
                      <span className="font-mono text-[10.5px] text-white/45">Base Sepolia</span>
                    </div>
                    <div className="mt-2.5 flex flex-col gap-1.5 font-mono text-[10.5px] leading-snug">
                      <div className="flex gap-2">
                        <span className="text-white/40">05:04:41</span>
                        <span className="text-white/85">token exfil blocked · evil.api</span>
                      </div>
                      <div className="flex gap-2">
                        <span className="text-white/40">05:04:39</span>
                        <span className="text-[#9fc7ff]">ClimaAPI paid → $0.10 USDC</span>
                      </div>
                      <div className="flex gap-2">
                        <span className="text-white/40">05:04:38</span>
                        <span className="text-white/65">passkey HITL queued · StayData</span>
                      </div>
                      <div className="flex gap-2">
                        <span className="text-white/40">05:04:36</span>
                        <span className="text-white/55">prompt-injection blocked · code 3</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <DottedDivider />
            <PlatformSection />
            <DottedDivider />
            <AttackSurfaceSection />
            <DottedDivider />
            <IntegrationsSection />
            <DottedDivider />
            <GuardrailsSection />
            <DottedDivider />
            <ProofSection />
            <DottedDivider />
            <DeployTiersSection />
            <DottedDivider />
            <FaqSection />

            {/* FULL-BLEED COBALT CTA */}
            <section
              id="cta"
              className="flex min-h-[680px] flex-col items-center justify-center px-5 py-24 text-center"
              style={{
                background: "linear-gradient(to bottom, rgb(11, 67, 162) 0%, rgba(11, 67, 162, 0.38) 100%)",
              }}
            >
              <span className="inline-block rounded bg-[#2c4cfd] px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.14em] text-white">
                Get Started
              </span>
              <h2
                className="mt-5 max-w-3xl text-4xl font-normal tracking-[-0.025em] text-white sm:text-6xl"
                style={{ lineHeight: 1.04 }}
              >
                Put a leash on your
                <br />
                autonomous agents.
              </h2>
              <p className="mt-4 max-w-[48ch] text-[15px] text-[#d7e5ff]">
                Deploy your own ERC-1271 vault on Base Sepolia or test live exploits in under 60 seconds.
              </p>
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <LeashButton href="/app" variant="primary">
                  Launch Owner App
                </LeashButton>
                <LeashButton href="/app/playground" variant="secondary">
                  Attack vs Defend
                </LeashButton>
              </div>
            </section>
          </main>

          {/* FOOTER — 5 link columns + emerald normal pill + giant edge-to-edge cropped watermark */}
          <footer
            className="relative overflow-hidden border-t border-white/10 px-5 pt-16 lg:px-10"
            style={{
              background: "linear-gradient(to bottom, rgba(11, 67, 162, 0.34) 0%, rgba(1, 1, 1, 0) 48%), #010101",
            }}
          >
            <div className="grid gap-10 pb-14 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1fr_1fr_1fr]">
              <div>
                <Link href="/" className="inline-flex items-center gap-2 text-white hover:text-white">
                  <Logo light size={28} />
                </Link>
              </div>

              <div className="flex flex-col gap-2 text-[12.5px] text-white/65">
                <span className="mb-1 text-white">Platform</span>
                <Link href="/app" className="!text-white/60 hover:!text-white">Owner App</Link>
                <Link href="/app/live" className="!text-white/60 hover:!text-white">Live view</Link>
                <Link href="/app/playground" className="!text-white/60 hover:!text-white">Attack surface</Link>
                <Link href="/app/ledger" className="!text-white/60 hover:!text-white">Ledger</Link>
                <Link href="/app/rules" className="!text-white/60 hover:!text-white">Policy rules</Link>
                <Link href="/app/security" className="!text-white/60 hover:!text-white">Security &amp; proofs</Link>
              </div>

              <div className="flex flex-col gap-2 text-[12.5px] text-white/65">
                <span className="mb-1 text-white">Guardrails</span>
                <a href="#guardrails" className="!text-white/60 hover:!text-white">Zero-ETH *BySig</a>
                <a href="#guardrails" className="!text-white/60 hover:!text-white">LeashSession</a>
                <a href="#guardrails" className="!text-white/60 hover:!text-white">AP2 intentHash</a>
                <a href="#guardrails" className="!text-white/60 hover:!text-white">Hourly smurfing cap</a>
                <a href="#guardrails" className="!text-white/60 hover:!text-white">Cross-Vault KYT</a>
              </div>

              <div className="flex flex-col gap-2 text-[12.5px] text-white/65">
                <span className="mb-1 text-white">Integrations</span>
                <Link href="/docs/guides/sdk" className="!text-white/60 hover:!text-white">Vercel AI SDK</Link>
                <Link href="/docs/guides/sdk" className="!text-white/60 hover:!text-white">OpenAI tools</Link>
                <Link href="/docs/guides/connect-claude-desktop" className="!text-white/60 hover:!text-white">Claude Desktop</Link>
                <Link href="/docs/guides/connect-cursor" className="!text-white/60 hover:!text-white">Cursor MCP</Link>
                <Link href="/app/connect" className="!text-white/60 hover:!text-white">Connect agent</Link>
              </div>

              <div className="flex flex-col gap-2 text-[12.5px] text-white/65">
                <span className="mb-1 text-white">Resources</span>
                <Link href="/docs" className="!text-white/60 hover:!text-white">Documentation</Link>
                <Link href="/docs/how-it-works" className="!text-white/60 hover:!text-white">How it works</Link>
                <Link href="/docs/concepts/security-model" className="!text-white/60 hover:!text-white">Security model</Link>
                <a href="#faq" className="!text-white/60 hover:!text-white">FAQ</a>
                <span className="mt-4 mb-1 text-white">Legal</span>
                <a href={`${REPO}/blob/main/LICENSE`} target="_blank" rel="noreferrer" className="!text-white/60 hover:!text-white">MIT License</a>
              </div>

              <div className="flex flex-col gap-2 text-[12.5px] text-white/65">
                <span className="mb-1 text-white">Contracts</span>
                <a
                  href={`https://sepolia.basescan.org/address/${factory}`}
                  target="_blank"
                  rel="noreferrer"
                  className="whitespace-nowrap !text-white/60 hover:!text-white"
                >
                  Factory {factory.slice(0, 6)}…{factory.slice(-4)} ↗
                </a>
                <Link href="/docs/reference/smart-contracts" className="!text-white/60 hover:!text-white">ABI reference</Link>
                <a href={REPO} target="_blank" rel="noreferrer" className="!text-white/60 hover:!text-white">GitHub ↗</a>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 py-5 text-[12px] text-white/55">
              <div className="flex flex-wrap items-center gap-4">
                <span>© 2026 Leash. All rights reserved.</span>
                <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#0b0c10] px-3 py-1 text-[11px] text-white/85">
                  <span className="size-1.5 rounded-full bg-[#00d294]" />
                  All systems normal
                </span>
              </div>
              <div className="flex items-center gap-5 font-mono text-[11px]">
                <a href={REPO} target="_blank" rel="noreferrer" className="!text-white/60 hover:!text-white">GITHUB</a>
                <a href="#top" className="!text-white/60 hover:!text-white">BACK TO TOP ↑</a>
              </div>
            </div>

            {/* Massive cropped edge-to-edge watermark wordmark */}
            <div
              aria-hidden="true"
              className="pointer-events-none -mx-6 -mb-10 select-none overflow-hidden text-center font-medium leading-[0.72] tracking-[-0.055em] lg:-mx-12"
              style={{
                fontSize: "clamp(10rem, 32vw, 31rem)",
                background: "linear-gradient(to bottom, rgba(255,255,255,0.42) 0%, rgba(255,255,255,0.06) 82%, rgba(255,255,255,0) 100%)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
              }}
            >
              leash
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}
