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
        className="relative w-full max-w-[390px] overflow-hidden rounded-2xl border border-[rgba(230,244,241,0.16)] bg-ink p-7 text-bg shadow-2xl"
      >
        <div className="absolute inset-x-0 top-0 h-1 bg-teal-mid" />

        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 flex size-8 cursor-pointer items-center justify-center rounded-full border border-[rgba(230,244,241,0.2)] text-sm text-[#B8C9C4] transition-colors hover:bg-white/10 hover:text-white"
        >
          ✕
        </button>

        <div className="mt-2 flex flex-col items-center text-center">
          <div className="flex items-center gap-2 text-lg font-bold tracking-tight text-white">
            <Logo size={24} light />
            <span>Leash</span>
          </div>
          <h2 id="connect-modal-title" className="mt-4 text-2xl font-extrabold tracking-wide text-white">
            LOG IN TO LEASH
          </h2>
          <p className="mt-1.5 text-sm text-[#B8C9C4]">Connect a wallet or sign in with a passkey.</p>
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
                    ? "flex w-full cursor-pointer items-center gap-3 rounded-xl border border-[rgba(230,244,241,0.16)] bg-[#14231F] px-4 py-3.5 text-left text-sm font-semibold text-white transition-colors hover:border-teal-mid hover:bg-[#192D28] disabled:opacity-60"
                    : "flex w-full cursor-pointer items-center gap-3 rounded-xl bg-white px-4 py-3.5 text-left text-sm font-bold tracking-wide text-ink transition-colors hover:bg-[#E6F4F1] disabled:opacity-60"
                }
              >
                <span
                  className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${
                    isBase ? "bg-teal/20 text-teal-light" : "bg-[#FEE2E2] text-[#EA580C]"
                  }`}
                >
                  {isBase ? "◆" : "🦊"}
                </span>
                <span className="flex flex-1 flex-col">
                  <span>{isBase ? "BASE ACCOUNT" : `CONTINUE WITH ${c.name.toUpperCase()}`}</span>
                  <span className={`text-[11px] font-normal ${isBase ? "text-[#B8C9C4]" : "text-sub"}`}>
                    {isBase ? "Passkey smart account · Recommended" : "Browser wallet · Testing"}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        {error && (
          <p className="mt-3 rounded-lg bg-[#FEE2E2]/10 px-3 py-2 text-center text-xs text-[#FCA5A5]">
            {error.message}
          </p>
        )}

        <div className="mt-6 border-t border-[rgba(230,244,241,0.12)] pt-4 text-center text-xs text-[#88A099]">
          Rules enforced onchain on <span className="text-[#B8C9C4]">Base Sepolia</span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
