import type { Address } from "viem";
import baseSepolia from "../deployments/base-sepolia.json" with { type: "json" };

export interface Deployment {
  chainId: number;
  usdc: Address;
  factory: Address;
  implementation: Address;
  deployBlock: number;
}

export const deployments = {
  baseSepolia: baseSepolia as Deployment,
} as const;
