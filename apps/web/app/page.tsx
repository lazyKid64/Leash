import { Anton, Martian_Mono } from "next/font/google";
import Link from "next/link";
import { deployments } from "shared";
import { HalftoneWordmark } from "@/components/HalftoneWordmark";
import { Logo } from "@/components/Logo";
import { RibbonBackground } from "@/components/RibbonBackground";
import { LandingMotion } from "@/components/landing/LandingMotion";
import { ReceiptGlobe } from "@/components/landing/ReceiptGlobe";
import { ReceiptArt, StepArt } from "@/components/landing/StepArt";
import { Words, rev } from "@/components/landing/Words";
import "./landing.css";

const REPO = "https://github.com/lazyKid64/Leash";
const factory = deployments.baseSepolia.factory;

const steps = [
  { n: "01", t: "Set a task budget", d: "Tell Leash what the agent may spend on this task, which sellers it can pay, and when the budget expires.", mark: "Budget · sellers · expiry" },
  { n: "02", t: "The agent asks the vault", d: "Before every paid request the agent calls the vault with the seller, the amount and the site it came from.", mark: "authorize()" },
  { n: "03", t: "Six checks, in order", d: "Frozen, task inactive, seller not allowed, price above quote, over budget, over the daily cap. Any failure blocks it, with the reason logged.", mark: "6 checks onchain" },
  { n: "04", t: "You approve the big ones", d: "Payments over your threshold, to a new seller, or too fast wait for a fingerprint on your phone. Ignore it and it expires: no money moves.", mark: "Expires in 300 s" },
  { n: "05", t: "The seller is paid once", d: "The vault approves one exact USDC authorisation for that seller and amount. It works once and stops working within ten minutes.", mark: "EIP-3009 · ERC-1271" },
  { n: "06", t: "Storms trip the breaker", d: "Three blocked attempts within five minutes pause the task, or cut off the one seller behind them.", mark: "3 blocks · 300 s" },
];

const chapters = [
  { k: "Budget", t: "Each task has its own budget, sellers and expiry. Nothing outside them can be paid." },
  { k: "Approvals", t: "Big, new or fast payments wait for you. The agent cannot approve its own request." },
  { k: "Breaker", t: "Repeated blocks pause the task. A second task pausing freezes the whole vault." },
];

const heroMeta = ["Base Sepolia", "USDC", "EIP-3009", "ERC-1271", "x402"];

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

// Landing type: Anton for display, Martian Mono for every label. Body text keeps the app font (font-mono).
const anton = Anton({ subsets: ["latin"], weight: "400", variable: "--font-anton" });
const martian = Martian_Mono({ subsets: ["latin"], weight: "400", variable: "--font-martian" });

const caps = "lm-mono";

export default function Landing() {
  return (
    <div className={`w-full overflow-x-clip bg-bg text-ink ${anton.variable} ${martian.variable}`}>
      <LandingMotion />
      <header className={`bg-ink text-[10.5px] leading-[1.75] text-teal-wash ${caps}`}>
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

      <section id="top" data-stage="hero" className="lm-stage lm-hero border-b border-line bg-bg">
        <div className="lm-pin">
          <RibbonBackground className="z-0" />
          <div className="relative mx-auto box-border flex h-full max-w-[1240px] items-center px-5 sm:px-8">
            <div className="lm-hero-type mx-auto flex w-full flex-col items-center gap-6 text-center">
              <span {...rev(0)} className={`self-center rounded-full bg-[#CCFBF1] px-3 py-1.5 text-[10.5px] text-teal-dark ${caps}`}>
                Spending limits for AI agents, enforced onchain
              </span>
              <h1 className="lm-display m-0 flex w-full flex-col items-center text-ink" style={{ textShadow: "0 0 10px #F6FAF9, 0 0 24px #F6FAF9" }}>
                <span className="lm-poster lm-poster-top">
                  <Words text="Give your AI agent a budget," />
                </span>
                <span className="lm-poster lm-poster-main text-teal">
                  <Words start={6} text="not your wallet." />
                </span>
              </h1>
              <p
                className="m-0 max-w-[56ch] font-mono text-base leading-[1.75] text-ink-2 [text-wrap:pretty] sm:text-lg"
                style={{ textShadow: "0 0 10px #F6FAF9, 0 0 20px #F6FAF9" }}
              >
                <Words
                  start={9}
                  text="Set a budget for each task. Approve the big payments from your phone. Every payment is checked by the wallet itself, so even a hacked agent cannot overspend."
                />
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                <Link {...rev(6, 80)} href="/app" className={`rounded-xl bg-teal px-6 py-[15px] text-[11px] text-white hover:bg-teal-dark hover:text-white ${caps}`}>
                  Get started
                </Link>
                <a {...rev(7, 80)} href="#how" className={`rounded-xl border border-line-2 bg-white px-[22px] py-3.5 text-[11px] text-ink hover:text-ink ${caps}`}>
                  Watch the 60-second demo
                </a>
              </div>
            </div>
          </div>
          <ul className="lm-hero-meta lm-label absolute inset-x-0 bottom-0 m-0 flex list-none flex-wrap justify-center gap-x-8 gap-y-2 border-t border-line px-5 py-4 text-sub sm:justify-between sm:px-11">
            {heroMeta.map((m, i) => (
              <li key={m} {...rev(i, 70)}>{m}</li>
            ))}
          </ul>
        </div>
      </section>

      <section data-stage="manifesto" className="lm-stage lm-manifesto bg-bg">
        <div className="lm-pin flex items-center">
          <div className="mx-auto box-border w-full max-w-[1240px] px-5 sm:px-8">
            <span {...rev(0)} className="lm-label mb-8 block text-teal">The rule</span>
            <p className="lm-manifesto-line lm-display m-0 max-w-[16ch] text-[clamp(40px,6.4vw,92px)] tracking-[-0.02em]">
              <span className="lm-manifesto-base block">Your agent can only ask. The wallet decides, every time.</span>
              <span aria-hidden="true" className="lm-manifesto-fill block">Your agent can only ask. The wallet decides, every time.</span>
            </p>
          </div>
        </div>
      </section>

      <section id="how" data-stage="rail" className="lm-stage lm-rail bg-bg">
        <div className="lm-pin flex flex-col justify-center gap-8">
          <div className="mx-auto box-border flex w-full max-w-[1240px] flex-wrap items-end justify-between gap-4 px-5 sm:px-8">
            <h2 className="lm-display m-0 text-[clamp(44px,5vw,64px)] tracking-[-0.02em] text-ink">
              <Words text="How it works" />
            </h2>
            <span {...rev(1)} className="lm-label text-sub">Scroll to walk the path of one payment →</span>
          </div>
          <div className="px-5 sm:px-8">
            <div data-rail-track className="lm-rail-track">
              {steps.map((s, i) => (
                <article key={s.n} {...rev(i, 90)} className="lm-card flex flex-col gap-3 rounded-2xl border border-line bg-white p-5">
                  <div className="h-[clamp(110px,24svh,200px)] overflow-hidden rounded-lg border border-line-3 bg-bg">
                    <StepArt step={i} />
                  </div>
                  <span {...rev(i + 1, 90)} className="lm-label text-teal">{s.n}</span>
                  <h3 {...rev(i + 2, 90)} className="lm-display m-0 text-[28px] tracking-[-0.02em]">{s.t}</h3>
                  <p {...rev(i + 3, 90)} className="m-0 font-mono text-[14px] leading-[1.6] text-ink-2">{s.d}</p>
                  <span {...rev(i + 4, 90)} className="lm-label mt-auto border-t border-line pt-3 text-teal">{s.mark}</span>
                </article>
              ))}
            </div>
          </div>
          <div className="mx-auto box-border w-full max-w-[1240px] px-5 sm:px-8">
            <div className="lm-meter"><span /></div>
          </div>
        </div>
      </section>

      <section data-stage="receipt" className="lm-stage lm-receipt bg-ink text-teal-wash">
        <div className="lm-pin">
          <ReceiptGlobe />
          <div className="relative mx-auto box-border grid h-full max-w-[1240px] grid-cols-1 content-center items-center gap-6 px-5 md:gap-10 sm:px-8 md:grid-cols-2">
            <div className="lm-receipt-copy flex flex-col gap-6">
              <span {...rev(0)} className="lm-label text-teal-light">One payment, start to finish</span>
              <h2 className="lm-display m-0 text-[clamp(38px,5.6vw,80px)] tracking-[-0.02em]">
                <Words text="Every payment leaves a receipt." />
              </h2>
              <p className="m-0 hidden max-w-[46ch] font-mono text-[15px] leading-[1.75] opacity-75 md:block">
                <Words start={5} text="The vault logs each request, check, signature and settlement onchain, so the ledger you read is the one the contract keeps." />
              </p>
              <ol className="m-0 flex list-none flex-wrap gap-2 p-0">
                {["Asked", "Checked", "Signed", "Collected", "Settled"].map((c, i) => (
                  <li key={c} data-cue={i} {...rev(i, 70)} className={`lm-cue lm-label flex items-center gap-2 rounded-md px-3 py-2`}>
                    <span className="lm-dot inline-block rounded-full" />
                    {c}
                  </li>
                ))}
              </ol>
              <div className="flex flex-col gap-2">
                <div className="lm-meter"><span /></div>
                <span data-status aria-live="polite" className="lm-label text-teal-light">Agent calls authorize(task 1, ClimaAPI, 0.10 USDC)</span>
              </div>
            </div>
            <div className="flex justify-center">
              <div className="lm-paper relative aspect-[3/4] w-full max-w-[min(360px,40svh)] md:max-w-[360px] rounded-2xl border-[1.5px] border-ink bg-white text-ink">
                <div className="flex h-full flex-col overflow-hidden rounded-2xl">
                  <div className="border-b border-line px-5 pb-4 pt-5">
                    <span className="lm-label block text-sub">Leash · payment receipt</span>
                    <strong className="lm-display mt-2 block text-[48px] tracking-[-0.02em]">ClimaAPI</strong>
                    <span className="lm-label mt-2 block text-teal">0.10 USDC · GET /forecast</span>
                  </div>
                  <div className="relative min-h-0 flex-1 border-b border-line">
                    <ReceiptArt />
                    <span aria-hidden="true" className="lm-perf" />
                  </div>
                  <dl className="lm-paper-tail lm-label m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 px-5 pb-8 pt-4">
                    <dt className="text-sub">Checks</dt>
                    <dd data-val="checks" data-pending="" className="lm-val m-0 text-right text-teal">pending</dd>
                    <dt className="text-sub">Signature</dt>
                    <dd data-val="sig" data-pending="" className="lm-val m-0 text-right text-teal">pending</dd>
                    <dt className="text-sub">Status</dt>
                    <dd data-val="status" data-pending="" className="lm-val m-0 text-right text-teal">pending</dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section data-stage="band" className="lm-stage lm-band bg-bg">
        <div className="lm-pin flex items-end">
          <div className="lm-band-bg">
            <RibbonBackground className="z-0" />
          </div>
          <div className="relative mx-auto box-border w-full max-w-[1240px] px-5 pb-16 sm:px-8">
            <h2 className="lm-display mb-10 mt-0 max-w-[14ch] text-[clamp(46px,7vw,104px)] tracking-[-0.02em] text-ink" style={{ textShadow: "0 0 10px #F6FAF9, 0 0 24px #F6FAF9" }}>
              <Words text="Three locks on one wallet." />
            </h2>
            <div className="grid grid-cols-1 gap-6 border-t border-line-2 pt-6 sm:grid-cols-3">
              {chapters.map((c, i) => (
                <div key={c.k} data-chapter={i} className={`lm-chapter flex flex-col gap-2${i === 0 ? " lm-on" : ""}`}>
                  <span {...rev(i, 100)} className="lm-label text-teal">{String(i + 1).padStart(2, "0")} · {c.k}</span>
                  <p {...rev(i + 1, 100)} className="m-0 font-mono text-[15px] leading-[1.65] text-ink-2">{c.t}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <footer id="contracts" className={`relative isolate h-[460px] overflow-hidden bg-ink text-[10.5px] leading-[1.75] text-teal-wash ${caps}`}>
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
