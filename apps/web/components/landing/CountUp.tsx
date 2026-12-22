"use client";
import { useEffect, useRef, useState, type RefObject } from "react";

const DURATION = 1_500;
const NUMBER = /\d[\d,]*(?:\.\d+)?/g;

/** True from the first time the element scrolls into view. */
function useSeen(ref: RefObject<Element | null>) {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry!.isIntersecting) return;
        setSeen(true);
        observer.disconnect();
      },
      { threshold: 0.4 },
    );
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, [ref]);
  return seen;
}

/** `text` with each number at `part` (0 to 1) of its value. Blank digits keep the width, so nothing around it moves. */
function at(text: string, part: number) {
  return text.replace(NUMBER, (full) => {
    const decimals = full.split(".")[1]?.length ?? 0;
    const value = Number(full.replaceAll(",", "")) * part;
    const now = value.toLocaleString("en-US", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
      useGrouping: full.includes(","),
    });
    // U+2007 is as wide as a digit, U+2008 as wide as a comma.
    const blank = full.slice(0, full.length - now.length).replace(/\d/g, "\u2007").replace(/,/g, "\u2008");
    return blank + now;
  });
}

/** Counts every number in `text` up from zero, once, when it scrolls into view. The rest of the text stays as it is. */
export function CountUp({ text }: { text: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useSeen(ref);
  useEffect(() => {
    const el = ref.current!;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!seen) {
      el.textContent = at(text, 0);
      return;
    }
    let frame = 0;
    let start: number | undefined;
    const step = (ms: number) => {
      start ??= ms;
      const t = Math.min((ms - start) / DURATION, 1);
      el.textContent = t < 1 ? at(text, 1 - (1 - t) ** 3) : text;
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      el.textContent = text;
    };
  }, [seen, text]);
  return (
    <>
      <span className="sr-only">{text}</span>
      <span ref={ref} aria-hidden="true" className="tabular-nums">
        {text}
      </span>
    </>
  );
}

/** The coverage arc, filling to `percent` in step with its number. */
export function CoverageArc({ percent }: { percent: number }) {
  const ref = useRef<SVGSVGElement>(null);
  const seen = useSeen(ref);
  const arc = { d: "M16 90 A 74 74 0 0 1 164 90", fill: "none", strokeWidth: 12, strokeLinecap: "round" } as const;
  return (
    <svg ref={ref} viewBox="0 0 180 100" className="w-full" aria-hidden="true">
      <path {...arc} stroke="#232630" />
      <path
        {...arc}
        stroke="#2c4cfd"
        pathLength={100}
        strokeDasharray={`${seen ? percent : 0} 100`}
        className="transition-[stroke-dasharray] ease-out motion-reduce:transition-none"
        style={{ transitionDuration: `${DURATION}ms`, opacity: seen ? 1 : 0 }}
      />
    </svg>
  );
}
