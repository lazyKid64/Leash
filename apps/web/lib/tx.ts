"use client";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { Abi, Address } from "viem";
import { useConfig } from "wagmi";
import { sendCalls, waitForCallsStatus } from "wagmi/actions";
import { paymasterUrl } from "./chain";

export interface Call {
  address: Address;
  abi: Abi;
  functionName: string;
  args?: readonly unknown[];
}

/**
 * Sends one or more contract calls. Uses EIP-5792 wallet_sendCalls (one prompt, atomic where supported)
 * and falls back to one transaction per call for wallets without it. Adds the paymaster capability when
 * NEXT_PUBLIC_PAYMASTER_URL is set.
 */
export function useTx() {
  const config = useConfig();
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(calls: Call[]): Promise<boolean> {
    setPending(true);
    setError(null);
    try {
      const { id } = await sendCalls(config, {
        calls: calls.map((c) => ({ to: c.address, abi: c.abi, functionName: c.functionName, args: c.args })) as never,
        capabilities: paymasterUrl ? { paymasterService: { url: paymasterUrl } } : undefined,
        experimental_fallback: true,
      });
      const result = await waitForCallsStatus(config, { id, timeout: 120_000 });
      if (result.status !== "success") throw new Error("The transaction failed onchain.");
      await queryClient.invalidateQueries();
      return true;
    } catch (err) {
      setError(err instanceof Error ? (err as { shortMessage?: string }).shortMessage ?? err.message : String(err));
      return false;
    } finally {
      setPending(false);
    }
  }

  return { send, pending, error };
}
