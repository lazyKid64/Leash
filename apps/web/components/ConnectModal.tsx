"use client";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { useConnect, useConnectors } from "wagmi";
import { Logo } from "./Logo";

/**
 * Clean centered login modal (inspired by Privy-style wallet modals) with deduplicated connectors:
 * Base Account (passkey) and MetaMask (testing).
 */
export function ConnectModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const connectors = useConnectors();
  const { connect, isPending, error, reset } = useConnect();

  // Deduplicate by connector name so EIP-6963 discovery never renders 3x "MetaMask" buttons.
  const uniqueConnectors = connectors.filter(
    (c, idx, arr) => arr.findIndex((other) => other.name === c.name) === idx,
  );

  useEffect(() => {
    if (!open) return;
    reset();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose, reset]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="connect-modal-title"
        className="relative w-full max-w-[390px] overflow-hidden rounded-2xl border border-white/15 bg-[#0B0C10] p-7 text-white shadow-[0_24px_80px_rgba(11,67,162,0.38)]"
      >
        <div className="absolute inset-x-0 top-0 h-1 bg-[#2C4CFD]" />

        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 flex size-8 cursor-pointer items-center justify-center rounded-full border border-white/15 text-sm text-white/60 transition-colors hover:bg-white/10 hover:text-white"
        >
          ✕
        </button>

        <div className="mt-2 flex flex-col items-center text-center">
          <div className="flex items-center gap-2 text-lg font-medium tracking-tight text-white">
            <Logo light size={24} />
            <span>leash</span>
          </div>
          <h2 id="connect-modal-title" className="mt-4 text-2xl font-medium tracking-tight text-white">
            LOG IN TO LEASH
          </h2>
          <p className="mt-1.5 text-sm text-[#9FC7FF]">Connect a wallet or sign in with a passkey.</p>
        </div>

        <div className="mt-6 flex flex-col gap-3">
          {uniqueConnectors.map((c) => {
            const isBase = c.name.toLowerCase().includes("base");
            return (
              <button
                key={c.uid}
                type="button"
                disabled={isPending}
                onClick={() => {
                  connect(
                    { connector: c },
                    {
                      onSuccess: () => onClose(),
                    },
                  );
                }}
                className={
                  isBase
                    ? "flex w-full cursor-pointer items-center gap-3 rounded-xl border border-[#2C4CFD]/45 bg-[#0B43A2]/22 px-4 py-3.5 text-left text-sm font-medium text-white transition-colors hover:border-[#2C4CFD] hover:bg-[#0B43A2]/35 disabled:opacity-60"
                    : "flex w-full cursor-pointer items-center gap-3 rounded-xl border border-white/80 bg-white px-4 py-3.5 text-left text-sm font-semibold tracking-wide text-[#0B43A2] transition-colors hover:bg-[#EEF2FF] disabled:opacity-60"
                }
              >
                <span
                  className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${
                    isBase ? "bg-[#2C4CFD]/25 text-[#9FC7FF]" : "bg-[#0B43A2]/10 text-[#0B43A2]"
                  }`}
                >
                  {isBase ? "◆" : "🦊"}
                </span>
                <span className="flex flex-1 flex-col">
                  <span>{isBase ? "BASE ACCOUNT" : `CONTINUE WITH ${c.name.toUpperCase()}`}</span>
                  <span className={`text-[11px] font-normal ${isBase ? "text-[#9FC7FF]" : "text-[#475569]"}`}>
                    {isBase ? "Passkey smart account · Recommended" : "Browser wallet · Testing"}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        {error && (
          <p className="mt-3 rounded-lg bg-[#EF4444]/15 px-3 py-2 text-center text-xs text-[#FF8A65]">
            {error.message}
          </p>
        )}

        <div className="mt-6 border-t border-white/10 pt-4 text-center text-xs text-white/45">
          Rules enforced onchain on <span className="text-[#9FC7FF]">Base Sepolia</span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
