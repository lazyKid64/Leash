"use client";

import * as React from "react";
import { motion, type HTMLMotionProps } from "motion/react";

import { cn } from "@/lib/utils";

export type ThreeDButtonTone = "primary" | "secondary" | "danger" | "neutral";

type ThreeDButtonProps = HTMLMotionProps<"button"> & {
  children?: React.ReactNode;
  tone?: ThreeDButtonTone;
  faceClassName?: string;
  deckClassName?: string;
};

const pressTransition = {
  type: "spring",
  stiffness: 620,
  damping: 32,
  mass: 0.5,
} as const;

const TONE_FACE: Record<ThreeDButtonTone, string> = {
  primary:
    "bg-teal text-white shadow-[inset_0_0_0_1px_#0F766E,inset_0_2px_0_rgba(255,255,255,0.28),inset_0_-2px_0_rgba(0,0,0,0.2)]",
  secondary:
    "bg-white text-ink shadow-[inset_0_0_0_1px_#CFDDD9,inset_0_2px_0_rgba(255,255,255,0.95),inset_0_-2px_0_rgba(15,26,23,0.06)]",
  danger:
    "bg-red text-white shadow-[inset_0_0_0_1px_#991B1B,inset_0_2px_0_rgba(255,255,255,0.25),inset_0_-2px_0_rgba(0,0,0,0.2)]",
  neutral:
    "bg-zinc-50 text-zinc-950 dark:bg-zinc-900 dark:text-white shadow-[inset_0_0_0_1px_rgb(212_212_216),inset_0_2px_0_rgba(255,255,255,0.9),inset_0_-2px_0_rgba(24,24,27,0.06)] dark:shadow-[inset_0_0_0_1px_rgb(255_255_255),inset_0_2px_0_rgba(255,255,255,0.15),inset_0_-2px_0_rgba(0,0,0,0.3)]",
};

const TONE_DECK: Record<ThreeDButtonTone, string> = {
  primary: "bg-[#0A4D48] shadow-[0_8px_16px_rgba(15,118,110,0.22)]",
  secondary: "bg-[#B8CBC5] shadow-[0_8px_16px_rgba(15,26,23,0.08)]",
  danger: "bg-[#7F1D1D] shadow-[0_8px_16px_rgba(185,28,28,0.22)]",
  neutral: "bg-zinc-950 shadow-[0_10px_18px_rgba(24,24,27,0.2)] dark:bg-white dark:shadow-[0_10px_18px_rgba(255,255,255,0.15)]",
};

export function ThreeDButton({
  className,
  children = "Continue",
  tone = "neutral",
  faceClassName,
  deckClassName,
  type = "button",
  ...props
}: ThreeDButtonProps) {
  return (
    <motion.button
      type={type}
      initial="rest"
      whileHover="hover"
      whileTap="tap"
      className={cn(
        "group relative isolate inline-flex cursor-pointer rounded-full pb-1.5 outline-none",
        "focus-visible:ring-2 focus-visible:ring-teal focus-visible:ring-offset-2",
        "disabled:pointer-events-none disabled:opacity-50",
        className,
      )}
      {...props}
    >
      {/* Deck (bottom layer / shadow block) */}
      <motion.span
        aria-hidden
        variants={{
          rest: { y: 0 },
          hover: { y: 1 },
          tap: { y: -1 },
        }}
        transition={pressTransition}
        className={cn("absolute inset-x-0 bottom-0 top-1.5 -z-10 rounded-full", TONE_DECK[tone], deckClassName)}
      />
      {/* Face (top layer / button surface) */}
      <motion.span
        variants={{
          // Whole-pixel moves only: tilting or fractionally scaling the face makes
          // Chrome drop anti-aliasing on its edge, which shows up as a dashed rim.
          rest: { y: 0 },
          hover: { y: -2 },
          tap: { y: 6 },
        }}
        transition={pressTransition}
        className={cn(
          "relative z-10 inline-flex w-full items-center justify-center gap-2 overflow-hidden rounded-full px-5 py-2.5 text-sm font-semibold",
          TONE_FACE[tone],
          "backface-hidden will-change-transform",
          faceClassName,
        )}
      >
        {/* Press spot (darkens on press) */}
        <motion.span
          aria-hidden
          variants={{
            rest: { opacity: 0, scaleX: 0.25 },
            hover: { opacity: 0.3, scaleX: 0.45 },
            tap: { opacity: 1, scaleX: 1 },
          }}
          transition={pressTransition}
          className="pointer-events-none absolute inset-y-1 left-1/2 w-10 -translate-x-1/2 rounded-full bg-black/10 blur-sm"
        />
        {/* Sheen / gloss stripe */}
        <motion.span
          aria-hidden
          variants={{
            // Parked fully off the left edge so no sliver of it shows at rest.
            rest: { opacity: 0, x: "-100%" },
            hover: { opacity: 0.65, x: "-35%" },
            tap: { opacity: 0.9, x: "82%" },
          }}
          transition={pressTransition}
          className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-linear-to-r from-transparent via-white/50 to-transparent"
        />
        {/* Label */}
        <motion.span
          variants={{
            rest: { y: 0 },
            hover: { y: -1 },
            tap: { y: 1 },
          }}
          transition={pressTransition}
          className="relative z-10 inline-flex items-center gap-2"
        >
          {children}
        </motion.span>
      </motion.span>
    </motion.button>
  );
}

export default ThreeDButton;
