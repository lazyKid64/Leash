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
    "bg-[linear-gradient(180deg,#3d5dfe_0%,#2c4cfd_60%,#2140e6_100%)] text-white shadow-[inset_0_0_0_1px_rgba(111,139,255,0.65),inset_0_1px_0_rgba(255,255,255,0.34),inset_0_-2px_0_rgba(0,0,0,0.22)]",
  secondary:
    "bg-[linear-gradient(180deg,#1a1e2e_0%,#121521_100%)] text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.16),inset_0_1px_0_rgba(255,255,255,0.12),inset_0_-2px_0_rgba(0,0,0,0.35)]",
  danger:
    "bg-[#DC2626] text-white shadow-[inset_0_0_0_1px_#991B1B,inset_0_2px_0_rgba(255,255,255,0.25),inset_0_-2px_0_rgba(0,0,0,0.2)]",
  neutral:
    "bg-zinc-900 text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.2),inset_0_1px_0_rgba(255,255,255,0.15),inset_0_-2px_0_rgba(0,0,0,0.3)]",
};

const TONE_DECK: Record<ThreeDButtonTone, string> = {
  primary: "bg-[#1830B8] shadow-[0_8px_22px_rgba(44,76,253,0.42)]",
  secondary: "bg-[#080A12] shadow-[0_8px_18px_rgba(0,0,0,0.45)]",
  danger: "bg-[#7F1D1D] shadow-[0_8px_16px_rgba(185,28,28,0.28)]",
  neutral: "bg-black shadow-[0_10px_18px_rgba(0,0,0,0.35)]",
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
        "focus-visible:ring-2 focus-visible:ring-[#2C4CFD] focus-visible:ring-offset-2 focus-visible:ring-offset-[#010101]",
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
          rest: { y: 0 },
          hover: { y: -2 },
          tap: { y: 6 },
        }}
        transition={pressTransition}
        className={cn(
          "relative z-10 inline-flex w-full items-center justify-center gap-2 overflow-hidden rounded-full px-5 py-2.5 text-sm font-medium",
          TONE_FACE[tone],
          "backface-hidden will-change-transform",
          faceClassName,
        )}
      >
        <motion.span
          aria-hidden
          variants={{
            rest: { opacity: 0, scaleX: 0.25 },
            hover: { opacity: 0.3, scaleX: 0.45 },
            tap: { opacity: 1, scaleX: 1 },
          }}
          transition={pressTransition}
          className="pointer-events-none absolute inset-y-1 left-1/2 w-10 -translate-x-1/2 rounded-full bg-white/10 blur-sm"
        />
        <motion.span
          aria-hidden
          variants={{
            rest: { opacity: 0, x: "-100%" },
            hover: { opacity: 0.55, x: "-35%" },
            tap: { opacity: 0.85, x: "82%" },
          }}
          transition={pressTransition}
          className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-linear-to-r from-transparent via-white/35 to-transparent"
        />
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
