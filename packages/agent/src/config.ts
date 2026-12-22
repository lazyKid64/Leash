import { isAddress, isHex, type Address, type Hex } from "viem";

const REQUIRED = [
  "LEASH_VAULT",
  "LEASH_AGENT_KEY",
  "LEASH_RPC",
  "LEASH_INDEXER_URL",
  "WEB_APP_URL",
  "GEMINI_API_KEY",
  "AGENT_MODEL_URL",
  "AGENT_MODELS",
  "X402_CATALOGUE_URL",
] as const;

export interface Config {
  vault: Address;
  agentKey: Hex;
  rpc: string;
  indexerUrl: string;
  webUrl: string;
  modelKey: string;
  modelUrl: string;
  /** Tried in order: the next one takes over when a model is busy or out of free quota. */
  models: string[];
  catalogueUrl: string;
  allowLocal: boolean;
}

export function loadConfig(): Config {
  try {
    process.loadEnvFile(".env");
  } catch {
    // Fall back to the process environment.
  }
  const env = process.env;
  const missing = REQUIRED.filter((k) => !env[k]);
  if (missing.length) throw new Error(`Set ${missing.join(", ")} in .env first (see .env.example).`);
  if (!isAddress(env.LEASH_VAULT!)) throw new Error("LEASH_VAULT must be a 0x address.");
  if (!isHex(env.LEASH_AGENT_KEY) || env.LEASH_AGENT_KEY.length !== 66) {
    throw new Error("LEASH_AGENT_KEY must be a 32-byte 0x private key.");
  }
  return {
    vault: env.LEASH_VAULT as Address,
    agentKey: env.LEASH_AGENT_KEY,
    rpc: env.LEASH_RPC!,
    indexerUrl: env.LEASH_INDEXER_URL!,
    webUrl: env.WEB_APP_URL!,
    modelKey: env.GEMINI_API_KEY!,
    modelUrl: env.AGENT_MODEL_URL!,
    models: env.AGENT_MODELS!.split(",").map((m) => m.trim()).filter(Boolean),
    catalogueUrl: env.X402_CATALOGUE_URL!,
    allowLocal: env.LEASH_ALLOW_LOCAL === "1",
  };
}
