import { isAddress, isHex, type Address, type Hex } from "viem";

export interface Config {
  vault: Address;
  taskId: bigint;
  agentKey: Hex;
  rpc: string;
  indexerUrl?: string;
  relayerUrl?: string;
  relayerApiKey?: string;
  /** Lets the agent call sellers on localhost and private addresses. Local development only. */
  allowLocal: boolean;
}

/** Reads the server's environment. Exits with a clear message if a required value is missing or malformed. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const missing = ["LEASH_VAULT", "LEASH_TASK", "LEASH_AGENT_KEY", "LEASH_RPC"].filter((k) => !env[k]);
  if (missing.length > 0) fail(`missing required environment variable(s): ${missing.join(", ")}`);

  const vault = env.LEASH_VAULT!;
  if (!isAddress(vault)) fail("LEASH_VAULT must be a 0x address");
  if (!/^\d+$/.test(env.LEASH_TASK!)) fail("LEASH_TASK must be a task id (a whole number)");
  const agentKey = env.LEASH_AGENT_KEY!;
  if (!isHex(agentKey) || agentKey.length !== 66) fail("LEASH_AGENT_KEY must be a 32-byte 0x private key");

  return {
    vault,
    taskId: BigInt(env.LEASH_TASK!),
    agentKey,
    rpc: env.LEASH_RPC!,
    indexerUrl: env.LEASH_INDEXER_URL || undefined,
    relayerUrl: env.LEASH_RELAYER_URL || undefined,
    relayerApiKey: env.LEASH_RELAYER_API_KEY || env.RELAYER_API_KEY || undefined,
    allowLocal: env.LEASH_ALLOW_LOCAL === "1",
  };
}

function fail(message: string): never {
  // stdout is the MCP channel, so errors go to stderr.
  console.error(`leash-vault-mcp: ${message}`);
  process.exit(1);
}
