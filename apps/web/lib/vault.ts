"use client";
import { useConnection, useReadContract } from "wagmi";
import { leashVaultAbi, usdcAbi } from "shared";
import type { Address } from "viem";
import { usdcAddress } from "./chain";
import { DEMO_BALANCE, DEMO_CONFIG, DEMO_RESERVED, demoTaskOnchain, useDemo } from "./demo";
import { useVaults } from "./indexer";

/** The connected owner's vault (their first one), from the indexer. */
export function useMyVault() {
  const { address, isConnected } = useConnection();
  const vaults = useVaults(address);
  const vault = vaults.data?.[0]?.id as Address | undefined;
  return { owner: address, isConnected, vault, loading: vaults.isLoading, error: vaults.error };
}

export function useVaultBalance(vault: Address | undefined) {
  const demo = useDemo();
  const read = useReadContract({
    address: usdcAddress,
    abi: usdcAbi,
    functionName: "balanceOf",
    args: vault ? [vault] : undefined,
    query: { enabled: !!vault && !demo, refetchInterval: 5_000 },
  });
  return demo ? { ...read, data: DEMO_BALANCE } : read;
}

export function useVaultConfig(vault: Address | undefined) {
  const demo = useDemo();
  const read = useReadContract({
    address: vault,
    abi: leashVaultAbi,
    functionName: "config",
    query: { enabled: !!vault && !demo, refetchInterval: 10_000 },
  });
  return demo ? { ...read, data: DEMO_CONFIG } : read;
}

export function useTotalReserved(vault: Address | undefined) {
  const demo = useDemo();
  const read = useReadContract({
    address: vault,
    abi: leashVaultAbi,
    functionName: "totalReserved",
    query: { enabled: !!vault && !demo, refetchInterval: 5_000 },
  });
  return demo ? { ...read, data: DEMO_RESERVED } : read;
}

/** A task as the vault stores it: (agentId, budget, spent, reserved, expiry, ...). */
export function useTaskOnchain(vault: Address, taskId: bigint) {
  const demo = useDemo();
  const read = useReadContract({
    address: vault,
    abi: leashVaultAbi,
    functionName: "tasks",
    args: [taskId],
    query: { enabled: !demo, refetchInterval: 5_000 },
  });
  return demo ? { ...read, data: demoTaskOnchain(taskId) } : read;
}
