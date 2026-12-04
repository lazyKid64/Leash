"use client";
import { useEffect, useState } from "react";
import { FeatureSteps } from "@/components/ui/feature-section";
import { StepArt } from "./StepArt";

const art = (step: number) => (
  <div className="box-border h-full w-full border border-line-2 bg-white p-3">
    <StepArt step={step} />
  </div>
);

const features = [
  { step: "Budget", content: "Each task has its own budget, sellers and expiry. Nothing outside them can be paid.", visual: art(0) },
  { step: "Approvals", content: "Big, new or fast payments wait for you. The agent cannot approve its own request.", visual: art(3) },
  { step: "Breaker", content: "Repeated blocks pause the task. A second task pausing freezes the whole vault.", visual: art(5) },
];

/** The band's steps, advanced by scroll: LandingMotion writes the index to the band and announces changes. */
export function ThreeLocks() {
  const [active, setActive] = useState(0);

  useEffect(() => {
    const band = document.querySelector<HTMLElement>('[data-stage="band"]');
    setActive(Number(band?.dataset.chapter ?? 0));
    const onChapter = (e: Event) => setActive((e as CustomEvent<number>).detail);
    window.addEventListener("lm:chapter", onChapter);
    return () => window.removeEventListener("lm:chapter", onChapter);
  }, []);

  return (
    <FeatureSteps
      activeIndex={active}
      features={features}
      title="Three locks on one wallet."
      className="px-5 py-10 sm:px-8 md:p-12"
      titleClassName="lm-display mb-8 max-w-[14ch] text-left text-[clamp(40px,6vw,88px)] font-normal leading-[0.95] tracking-[-0.02em] text-ink [text-shadow:0_0_10px_#F6FAF9,0_0_24px_#F6FAF9]"
    />
  );
}
