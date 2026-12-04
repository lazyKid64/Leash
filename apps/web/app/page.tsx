import Link from "next/link";
import { deployments } from "shared";
import { HalftoneWordmark } from "@/components/HalftoneWordmark";
import { Logo } from "@/components/Logo";
import { RibbonBackground } from "@/components/RibbonBackground";

const REPO = "https://github.com/lazyKid64/Leash";
const factory = deployments.baseSepolia.factory;

const steps = [
  { n: "01", t: "Set a task budget", d: "Tell Leash what the agent may spend on this task, which sellers it can pay, and when the budget expires." },
  { n: "02", t: "The agent pays per request", d: "Small payments to approved sellers go through instantly. Anything that breaks a rule is blocked, with the reason logged." },
  { n: "03", t: "You approve the big ones", d: "Payments over your threshold wait for a fingerprint on your phone. Ignore it and it expires: no money moves." },
];

const cols = [
  {
    title: "Product",
    links: [
      { label: "How it works", href: "#how" },
      { label: "Launch app", href: "/app" },
      { label: "Ledger", href: "/app/ledger" },
    ],
  },
  {
    title: "Security",
    links: [
      { label: "Base Sepolia testnet", href: "#contracts" },
      { label: `${factory.slice(0, 6)}…${factory.slice(-4)}`, href: `https://sepolia.basescan.org/address/${factory}` },
      { label: "GitHub", href: REPO },
    ],
  },
];

const caps = "font-mono uppercase tracking-[0.18em]";

export default function Landing() {
  return (
    <div className="w-full overflow-x-hidden bg-bg text-ink">
      <header className={`bg-ink text-[11px] leading-[1.75] text-teal-wash ${caps}`}>
        <div className="flex flex-wrap items-center justify-between gap-6 border-b-[0.5px] border-[rgba(230,244,241,0.16)] px-5 pb-4 pt-[22px] sm:px-11">
          <a href="#top" className="flex items-center gap-3 text-teal-wash hover:text-teal-wash">
            <Logo size={30} light />
            <span className="flex flex-col">
              <strong className="font-medium">Leash</strong>
              <span className="opacity-60">Spending limits for AI agents</span>
            </span>
          </a>
          <nav aria-label="Main" className="flex flex-wrap items-center gap-x-8 gap-y-2">
            <a href="#how" className="text-teal-wash opacity-85 hover:text-teal-wash">How it works</a>
            <Link href="/app/security" className="text-teal-wash opacity-85 hover:text-teal-wash">Security</Link>
            <a href="#contracts" className="text-teal-wash opacity-85 hover:text-teal-wash">Contracts</a>
            <Link href="/app" className="border-b border-teal-light pb-0.5 text-teal-light hover:text-teal-light">Launch app ↗</Link>
          </nav>
        </div>
      </header>

      <section id="top" className="relative min-h-[640px] overflow-hidden border-b border-line bg-bg">
        <RibbonBackground className="z-0" />
        <div className="relative mx-auto box-border max-w-[1240px] px-5 pb-24 pt-[120px] sm:px-8">
          <div className="mx-auto flex max-w-[760px] flex-col items-center gap-6 text-center">
            <span className={`self-center rounded-full bg-[#CCFBF1] px-3 py-1.5 text-[13px] font-medium text-teal-dark ${caps}`}>
              Spending limits for AI agents, enforced onchain
            </span>
            <h1
              className="m-0 font-tight text-[52px] font-extrabold leading-[0.95] tracking-[-0.045em] text-ink [text-wrap:balance] sm:text-[72px] lg:text-[96px]"
              style={{ textShadow: "0 0 10px #F6FAF9, 0 0 24px #F6FAF9" }}
            >
              Give your AI agent a budget, not your wallet.
            </h1>
            <p
              className="m-0 max-w-[56ch] font-mono text-base leading-[1.75] text-ink-2 [text-wrap:pretty] sm:text-lg"
              style={{ textShadow: "0 0 10px #F6FAF9, 0 0 20px #F6FAF9" }}
            >
              Set a budget for each task. Approve the big payments from your phone. Every payment is checked by the wallet itself, so even a hacked agent cannot overspend.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <Link href="/app" className={`rounded-xl bg-teal px-6 py-[15px] text-sm font-medium text-white hover:bg-teal-dark hover:text-white ${caps}`}>
                Get started
              </Link>
              <a href="#how" className={`rounded-xl border border-line-2 bg-white px-[22px] py-3.5 text-sm font-medium text-ink hover:text-ink ${caps}`}>
                Watch the 60-second demo
              </a>
            </div>
          </div>
        </div>
      </section>

      <section id="how" className="relative overflow-hidden bg-bg">
        <RibbonBackground className="z-0" />
        <div className="relative mx-auto box-border max-w-[1240px] px-5 pb-[72px] pt-24 sm:px-8">
          <h2 className="mb-10 mt-0 font-grotesk text-[40px] font-bold tracking-[-0.02em] text-ink">How it works</h2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(300px,100%),1fr))] gap-5">
            {steps.map((s) => (
              <div key={s.n} className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-7">
                <span className="font-grotesk text-sm font-semibold text-teal">{s.n}</span>
                <h3 className="m-0 font-grotesk text-[22px] font-bold">{s.t}</h3>
                <p className="m-0 font-sans text-[15px] leading-[1.6] text-ink-2">{s.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer id="contracts" className={`relative isolate h-[460px] overflow-hidden bg-ink text-[11px] leading-[1.75] text-teal-wash ${caps}`}>
        <HalftoneWordmark />
        <span className="sr-only">leash</span>
        <div className="relative z-[1] grid grid-cols-[repeat(auto-fit,minmax(min(200px,100%),1fr))] gap-6 px-5 pt-10 sm:px-11">
          <div className="flex flex-col">
            <strong className="font-medium">Leash</strong>
            <span className="opacity-60">©2026</span>
          </div>
          {cols.map((col) => (
            <nav key={col.title} aria-label={col.title} className="flex flex-col">
              <h3 className="m-0 font-medium opacity-60">{col.title}</h3>
              {col.links.map((l) => (
                <a key={l.label} href={l.href} className="text-teal-wash opacity-85 hover:text-teal-wash">
                  {l.label}
                </a>
              ))}
            </nav>
          ))}
        </div>
        <div className="relative z-[1] mx-5 mt-[30px] flex justify-end border-t-[0.5px] border-[rgba(230,244,241,0.16)] pt-3 sm:mx-11">
          <a href="#top" className="text-teal-wash opacity-85 hover:text-teal-wash">Back to top ↑</a>
        </div>
      </footer>
    </div>
  );
}
