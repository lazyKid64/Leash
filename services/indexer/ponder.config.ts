import { createConfig, factory } from "ponder";
import { getAbiItem } from "viem";
import { deployments, leashVaultAbi, leashVaultFactoryAbi } from "shared";

// Secrets and URLs live in the repo-root .env.
try {
  process.loadEnvFile("../../.env");
} catch {
  // Fall back to the process environment (for example on a host).
}

const { factory: factoryAddress, deployBlock } = deployments.baseSepolia;

export default createConfig({
  chains: {
    // INDEXER_RPC lets the indexer use an RPC with a larger eth_getLogs range than BASE_SEPOLIA_RPC.
    baseSepolia: { id: 84532, rpc: process.env.INDEXER_RPC || process.env.BASE_SEPOLIA_RPC },
  },
  contracts: {
    LeashVaultFactory: {
      chain: "baseSepolia",
      abi: leashVaultFactoryAbi,
      address: factoryAddress,
      startBlock: deployBlock,
    },
    LeashVault: {
      chain: "baseSepolia",
      abi: leashVaultAbi,
      address: factory({
        address: factoryAddress,
        event: getAbiItem({ abi: leashVaultFactoryAbi, name: "VaultCreated" }),
        parameter: "vault",
      }),
      startBlock: deployBlock,
    },
  },
});
