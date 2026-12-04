"use client";
import { useConnection, useReadContract } from "wagmi";
import { leashVaultAbi, usdcAbi } from "shared";
import type { Address } from "viem";
import { usdcAddress } from "./chain";
import { useVaults } from "./indexer";

/** The connected owner's vault (their first one), from the indexer. */
export function useMyVault() {
  const { address, isConnected } = useConnection();
  const vaults = useVaults(address);
  const vault = vaults.data?.[0]?.id as Address | undefined;
  return { owner: address, isConnected, vault, loading: vaults.isLoading, error: vaults.error };
}

export function useVaultBalance(vault: Address | undefined) {
  return useReadContract({
    address: usdcAddress,
    abi: usdcAbi,
    functionName: "balanceOf",
    args: vault ? [vault] : undefined,
    query: { enabled: !!vault, refetchInterval: 5_000 },
  });
}

export function useVaultConfig(vault: Address | undefined) {
  return useReadContract({
    address: vault,
    abi: leashVaultAbi,
    functionName: "config",
    query: { enabled: !!vault, refetchInterval: 10_000 },
  });
}

export function useTotalReserved(vault: Address | undefined) {
  return useReadContract({
    address: vault,
    abi: leashVaultAbi,
    functionName: "totalReserved",
    query: { enabled: !!vault, refetchInterval: 5_000 },
  });
}
