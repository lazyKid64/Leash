import { deployments } from "shared";
import type { Address } from "viem";

export const deployment = deployments.baseSepolia;
export const factoryAddress = (process.env.NEXT_PUBLIC_FACTORY_ADDRESS || deployment.factory) as Address;
export const usdcAddress = (process.env.NEXT_PUBLIC_USDC_ADDRESS || deployment.usdc) as Address;
export const indexerUrl = process.env.NEXT_PUBLIC_INDEXER_URL || "http://localhost:42069";
/** The public demo agent (packages/agent/src/serve.ts). Unset: the Agent page only runs on the owner's computer. */
export const demoAgentUrl = process.env.NEXT_PUBLIC_DEMO_AGENT_URL || undefined;
export const paymasterUrl = process.env.NEXT_PUBLIC_PAYMASTER_URL || undefined;

export const explorer = "https://sepolia.basescan.org";
export const txLink = (hash: string) => `${explorer}/tx/${hash}`;
export const addressLink = (address: string) => `${explorer}/address/${address}`;
export const short = (value: string) => `${value.slice(0, 6)}…${value.slice(-4)}`;
