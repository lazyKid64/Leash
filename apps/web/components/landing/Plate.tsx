"use client";
import { useEffect, useRef } from "react";

/**
 * A flat generated plate: a field of short teal strokes whose angle and weight follow a per-seed pattern.
 * Drawn once per size (no animation), at the element's size times a devicePixelRatio capped at 2.
 */
export function Plate({ seed, className = "" }: { seed: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const draw = () => {
      const { width, height } = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      const gap = 14;
      for (let y = gap / 2; y < height; y += gap) {
        for (let x = gap / 2; x < width; x += gap) {
          const u = x / width;
          const v = y / height;
          const a = Math.sin(u * (3 + seed) + v * 4 + seed) + Math.cos(v * (2 + seed * 0.7) - u * 3);
          const alpha = 0.08 + 0.32 * Math.abs(Math.sin(a * 1.3 + seed));
          const len = 4 + 5 * Math.abs(Math.cos(a));
          ctx.strokeStyle = (Math.floor(x / gap) + Math.floor(y / gap) + seed) % 11 === 0
            ? `rgba(15,118,110,${Math.min(0.9, alpha + 0.4)})`
            : `rgba(15,26,23,${alpha})`;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(x - Math.cos(a) * len, y - Math.sin(a) * len);
          ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
          ctx.stroke();
        }
      }
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [seed]);

  return <canvas ref={ref} aria-hidden="true" className={`block h-full w-full ${className}`} />;
}
