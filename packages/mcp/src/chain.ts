import {
  createPublicClient,
  createWalletClient,
  http,
  keccak256,
  parseEventLogs,
  toBytes,
  toHex,
  zeroAddress,
  getAddress,
  type Address,
  type Hex,
} from "viem";
import { nonceManager, privateKeyToAccount } from "viem/accounts";
import { baseSepolia } from "viem/chains";
import {
  authCaptureEscrowAbi,
  ApprovalStatus,
  deployments,
  leashVaultAbi,
  Outcome,
  type AuthorizeResult,
  type EscrowTerms,
} from "shared";
import type { Config } from "./config.js";
import { createGuards } from "./guards.js";

const EIP712_TYPES = {
  Authorize: [
    { name: "taskId", type: "uint256" },
    { name: "seller", type: "address" },
    { name: "amount", type: "uint256" },
    { name: "originHash", type: "bytes32" },
    { name: "resourceHash", type: "bytes32" },
    { name: "validBefore", type: "uint256" },
    { name: "intent", type: "string" },
    { name: "nonce", type: "uint256" },
    { name: "deadline", type: "uint256" },
  ],
  EscrowTerms: [
    { name: "operator", type: "address" },
    { name: "authorizationExpiry", type: "uint48" },
    { name: "refundExpiry", type: "uint48" },
    { name: "receiverAuthorizer", type: "address" },
  ],
  AuthorizeEscrow: [
    { name: "taskId", type: "uint256" },
    { name: "seller", type: "address" },
    { name: "amount", type: "uint256" },
    { name: "originHash", type: "bytes32" },
    { name: "resourceHash", type: "bytes32" },
    { name: "validBefore", type: "uint256" },
    { name: "terms", type: "EscrowTerms" },
    { name: "intent", type: "string" },
    { name: "nonce", type: "uint256" },
    { name: "deadline", type: "uint256" },
  ],
  FlagDispute: [
    { name: "paymentId", type: "bytes32" },
    { name: "evidenceHash", type: "bytes32" },
    { name: "nonce", type: "uint256" },
    { name: "deadline", type: "uint256" },
  ],
} as const;

export type Chain = ReturnType<typeof createChain>;

export function createChain(config: Config) {
  const account = privateKeyToAccount(config.agentKey, { nonceManager });
  const publicClient = createPublicClient({ chain: baseSepolia, transport: http(config.rpc) });
  const walletClient = createWalletClient({ chain: baseSepolia, transport: http(config.rpc), account });
  const vault = { address: config.vault, abi: leashVaultAbi } as const;
  const deployment = deployments.baseSepolia;

  // One queue per task: authorize and flagDispute calls are sent one at a time, so nonces never collide.
  let queue: Promise<unknown> = Promise.resolve();
  function enqueue<T>(job: () => Promise<T>): Promise<T> {
    const run = queue.then(job, job);
    queue = run.catch(() => undefined);
    return run;
  }

  /** Sellers on this task that are still allowed, with their origin. Several sellers may share one origin. */
  async function allowedSellers(taskId: bigint = config.taskId): Promise<{ origin: string; seller: Address }[]> {
    const result: { origin: string; seller: Address }[] = [];
    for (const { seller, origin } of await candidateSellers(taskId)) {
      // The vault is the source of truth: a candidate counts only if it is allowed onchain for this origin.
      const ts = await publicClient.readContract({
        ...vault,
        functionName: "taskSeller",
        args: [taskId, seller],
      });
      if (ts.allowed && ts.originHash === keccak256(toBytes(origin))) result.push({ origin, seller: getAddress(seller) });
    }
    return result;
  }

  /**
   * The task's sellers as added at creation. From the indexer when one is configured (RPCs such as free Alchemy
   * cap eth_getLogs at a few blocks); otherwise from the vault's TaskSellerAdded logs.
   */
  async function candidateSellers(taskId: bigint = config.taskId): Promise<{ origin: string; seller: Address }[]> {
    if (config.indexerUrl) {
      const res = await fetch(`${config.indexerUrl}/tasks?vault=${config.vault}`);
      if (res.ok) {
        const tasks = (await res.json()) as { taskId: string; sellers: { seller: Address; origin: string }[] }[];
        const task = tasks.find((t) => t.taskId === taskId.toString());
        if (task) return task.sellers.map((s) => ({ seller: s.seller, origin: s.origin }));
      }
    }
    const logs = await publicClient.getContractEvents({
      ...vault,
      eventName: "TaskSellerAdded",
      args: { taskId },
      fromBlock: BigInt(deployment.deployBlock),
      toBlock: "latest",
    });
    return logs.flatMap((log) =>
      log.args.seller && log.args.origin !== undefined ? [{ seller: log.args.seller, origin: log.args.origin }] : [],
    );
  }

  async function eip712Domain() {
    return { name: "LeashVault", version: "2", chainId: baseSepolia.id, verifyingContract: config.vault };
  }

  async function postRelay(path: string, body: unknown): Promise<{ txHash: Hex; events: { eventName: string; args: Record<string, unknown> }[] }> {
    const headers: Record<string, string> = { "content-type": "application/json" };
    if (config.relayerApiKey) headers["x-relayer-key"] = config.relayerApiKey;
    const res = await fetch(new URL(path, config.relayerUrl), {
      method: "POST",
      headers,
      body: JSON.stringify(body, (_k, v) => (typeof v === "bigint" ? v.toString() : v)),
    });
    const data = (await res.json()) as { txHash?: Hex; events?: { eventName: string; args: Record<string, unknown> }[]; error?: string };
    if (!res.ok || !data.txHash) throw new Error(data.error || `relayer ${path} returned ${res.status}`);
    return { txHash: data.txHash, events: data.events ?? [] };
  }

  function decodeParsedEvents(events: { eventName?: string; args?: Record<string, unknown> }[]): AuthorizeResult & { expiresAt?: bigint } {
    const zero = `0x${"0".repeat(64)}` as Hex;
    for (const e of events) {
      if (e.eventName === "PaymentAuthorized" && e.args) {
        return { outcome: Outcome.Authorized, code: 0, paymentId: e.args.paymentId as Hex, requestId: zero };
      }
      if (e.eventName === "PaymentBlocked" && e.args) {
        return { outcome: Outcome.Blocked, code: Number(e.args.code), paymentId: zero, requestId: zero };
      }
      if (e.eventName === "ApprovalRequested" && e.args) {
        return {
          outcome: Outcome.NeedsApproval,
          code: Number(e.args.reasonMask),
          paymentId: zero,
          requestId: e.args.requestId as Hex,
          expiresAt: BigInt(String(e.args.expiresAt)),
        };
      }
    }
    throw new Error("authorize receipt had no outcome event");
  }

  /**
   * Simulates authorize (or authorizeEscrow, when `terms` are given for auth-capture), then always sends it (so
   * blocked attempts are logged onchain) and reads the outcome. Uses the gasless relayer when LEASH_RELAYER_URL is set.
   */
  function authorize(args: {
    taskId?: bigint;
    seller: Address;
    amount: bigint;
    originHash: Hex;
    resourceHash: Hex;
    validBefore: bigint;
    intent?: string;
    terms?: EscrowTerms;
  }): Promise<AuthorizeResult & { txHash: Hex; expiresAt?: bigint }> {
    const taskId = args.taskId ?? config.taskId;
    return enqueue(async () => {
      if (config.relayerUrl) {
        const task = await publicClient.readContract({ ...vault, functionName: "tasks", args: [taskId] });
        const agentId = task[0];
        const [nonce, domain, block] = await Promise.all([
          publicClient.readContract({ ...vault, functionName: "agentNonces", args: [agentId] }),
          eip712Domain(),
          publicClient.getBlock(),
        ]);
        const deadline = block.timestamp + 120n;
        const intent = args.intent ?? "";
        if (args.terms) {
          const signature = await account.signTypedData({
            domain,
            types: { EscrowTerms: EIP712_TYPES.EscrowTerms, AuthorizeEscrow: EIP712_TYPES.AuthorizeEscrow },
            primaryType: "AuthorizeEscrow",
            message: {
              taskId,
              seller: args.seller,
              amount: args.amount,
              originHash: args.originHash,
              resourceHash: args.resourceHash,
              validBefore: args.validBefore,
              terms: args.terms,
              intent,
              nonce,
              deadline,
            },
          });
          const rel = await postRelay("/relay/authorize-escrow", {
            vault: config.vault,
            params: {
              taskId,
              seller: args.seller,
              amount: args.amount,
              originHash: args.originHash,
              resourceHash: args.resourceHash,
              validBefore: args.validBefore,
            },
            terms: args.terms,
            intent,
            deadline,
            signature,
          });
          return { ...decodeParsedEvents(rel.events), txHash: rel.txHash };
        }
        const signature = await account.signTypedData({
          domain,
          types: { Authorize: EIP712_TYPES.Authorize },
          primaryType: "Authorize",
          message: {
            taskId,
            seller: args.seller,
            amount: args.amount,
            originHash: args.originHash,
            resourceHash: args.resourceHash,
            validBefore: args.validBefore,
            intent,
            nonce,
            deadline,
          },
        });
        const rel = await postRelay("/relay/authorize", {
          vault: config.vault,
          params: {
            taskId,
            seller: args.seller,
            amount: args.amount,
            originHash: args.originHash,
            resourceHash: args.resourceHash,
            validBefore: args.validBefore,
          },
          intent,
          deadline,
          signature,
        });
        return { ...decodeParsedEvents(rel.events), txHash: rel.txHash };
      }

      const params = [
        taskId,
        args.seller,
        args.amount,
        args.originHash,
        args.resourceHash,
        args.validBefore,
      ] as const;
      // Reverts (not the task's agent, bad validBefore or escrow terms) surface here before anything is sent.
      let txHash: Hex;
      if (args.terms) {
        const { request } = await publicClient.simulateContract({
          ...vault,
          functionName: "authorizeEscrowWithIntent",
          args: [
            {
              taskId,
              seller: args.seller,
              amount: args.amount,
              originHash: args.originHash,
              resourceHash: args.resourceHash,
              validBefore: args.validBefore,
            },
            args.terms,
            args.intent ?? "",
          ],
          account,
        });
        txHash = await walletClient.writeContract(request);
      } else if (args.intent) {
        const { request } = await publicClient.simulateContract({
          ...vault,
          functionName: "authorizeWithIntent",
          args: [...params, args.intent],
          account,
        });
        txHash = await walletClient.writeContract(request);
      } else {
        const { request } = await publicClient.simulateContract({ ...vault, functionName: "authorize", args: params, account });
        txHash = await walletClient.writeContract(request);
      }
      const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash, confirmations: 1 });
      if (receipt.status !== "success") throw new Error(`authorize transaction ${txHash} reverted`);
      return { ...decodeOutcome(receipt.logs), txHash };
    });
  }

  function decodeOutcome(logs: Parameters<typeof parseEventLogs>[0]["logs"]): AuthorizeResult & { expiresAt?: bigint } {
    const events = parseEventLogs({ abi: leashVaultAbi, logs });
    const zero = `0x${"0".repeat(64)}` as Hex;
    for (const e of events) {
      if (e.address.toLowerCase() !== config.vault.toLowerCase()) continue;
      if (e.eventName === "PaymentAuthorized") {
        return { outcome: Outcome.Authorized, code: 0, paymentId: e.args.paymentId, requestId: zero };
      }
      if (e.eventName === "PaymentBlocked") {
        return { outcome: Outcome.Blocked, code: e.args.code, paymentId: zero, requestId: zero };
      }
      if (e.eventName === "ApprovalRequested") {
        return {
          outcome: Outcome.NeedsApproval,
          code: e.args.reasonMask,
          paymentId: zero,
          requestId: e.args.requestId,
          expiresAt: e.args.expiresAt,
        };
      }
    }
    throw new Error("authorize receipt had no outcome event");
  }

  /**
   * For an auth-capture payment: the PaymentInfo salt the vault committed to and the ERC-3009 nonce it approved
   * (the escrow's hash of that PaymentInfo with the payer zeroed).
   */
  async function escrowNonce(paymentId: Hex): Promise<{ salt: Hex; nonce: Hex }> {
    const info = await publicClient.readContract({ ...vault, functionName: "paymentInfo", args: [paymentId] });
    const nonce = await publicClient.readContract({
      address: deployment.authCaptureEscrow,
      abi: authCaptureEscrowAbi,
      functionName: "getHash",
      args: [{ ...info, payer: zeroAddress }],
    });
    return { salt: toHex(info.salt, { size: 32 }), nonce };
  }

  function flagDispute(paymentId: Hex, reason: string): Promise<Hex> {
    return enqueue(async () => {
      const evidenceHash = keccak256(toBytes(reason));
      if (config.relayerUrl) {
        const payment = await publicClient.readContract({ ...vault, functionName: "payments", args: [paymentId] });
        const task = await publicClient.readContract({ ...vault, functionName: "tasks", args: [payment[0]] });
        const agentId = task[0];
        const [nonce, domain, block] = await Promise.all([
          publicClient.readContract({ ...vault, functionName: "agentNonces", args: [agentId] }),
          eip712Domain(),
          publicClient.getBlock(),
        ]);
        const deadline = block.timestamp + 120n;
        const signature = await account.signTypedData({
          domain,
          types: { FlagDispute: EIP712_TYPES.FlagDispute },
          primaryType: "FlagDispute",
          message: { paymentId, evidenceHash, nonce, deadline },
        });
        const rel = await postRelay("/relay/flag-dispute", {
          vault: config.vault,
          paymentId,
          evidenceHash,
          deadline,
          signature,
        });
        return rel.txHash;
      }
      const { request } = await publicClient.simulateContract({
        ...vault,
        functionName: "flagDispute",
        args: [paymentId, evidenceHash],
        account,
      });
      const txHash = await walletClient.writeContract(request);
      await publicClient.waitForTransactionReceipt({ hash: txHash, confirmations: 1 });
      return txHash;
    });
  }

  async function waitForApproval(requestId: Hex, timeoutSeconds = 120): Promise<"Granted" | "Rejected" | "Expired" | "Timeout"> {
    const deadlineMs = Date.now() + timeoutSeconds * 1000;
    while (Date.now() < deadlineMs) {
      const [a, block] = await Promise.all([
        publicClient.readContract({ ...vault, functionName: "approvals", args: [requestId] }),
        publicClient.getBlock(),
      ]);
      const statusCode = a[5];
      if (statusCode === ApprovalStatus.Granted) {
        return block.timestamp >= a[4] ? "Expired" : "Granted";
      }
      if (statusCode === ApprovalStatus.Rejected) return "Rejected";
      if (statusCode === ApprovalStatus.Used) return "Granted";
      if (statusCode === ApprovalStatus.Pending && block.timestamp >= a[4]) return "Expired";
      await new Promise((r) => setTimeout(r, 2_500));
    }
    return "Timeout";
  }

  async function listTasks() {
    if (config.indexerUrl) {
      const res = await fetch(`${config.indexerUrl}/tasks?vault=${config.vault}`);
      if (res.ok) return (await res.json()) as unknown[];
    }
    const count = await publicClient.readContract({ ...vault, functionName: "taskCount" });
    const rows = [];
    for (let id = 1n; id <= count; id++) {
      const t = await publicClient.readContract({ ...vault, functionName: "tasks", args: [id] });
      rows.push({
        taskId: id.toString(),
        agentId: t[0].toString(),
        budget: t[1].toString(),
        spent: t[2].toString(),
        reserved: t[3].toString(),
        expiry: t[4].toString(),
        paused: t[7],
        closed: t[8],
      });
    }
    return rows;
  }

  async function simulateAuthorize(args: {
    taskId?: bigint;
    seller: Address;
    amount: bigint;
    originHash: Hex;
    resourceHash: Hex;
    validBefore: bigint;
    terms?: EscrowTerms;
  }): Promise<AuthorizeResult> {
    const taskId = args.taskId ?? config.taskId;
    const params = [
      taskId,
      args.seller,
      args.amount,
      args.originHash,
      args.resourceHash,
      args.validBefore,
    ] as const;
    const { result } = args.terms
      ? await publicClient.simulateContract({
          ...vault,
          functionName: "authorizeEscrow",
          args: [...params, args.terms],
          account,
        })
      : await publicClient.simulateContract({
          ...vault,
          functionName: "authorize",
          args: params,
          account,
        });
    return {
      outcome: result[0] as Outcome,
      code: Number(result[1]),
      paymentId: result[2],
      requestId: result[3],
    };
  }

  async function sellerKyt(seller: Address): Promise<{
    confirmedDisputes: number;
    autoBlocks: number;
    vaultBlocks: number;
    riskScore: number;
    riskLevel: "clean" | "caution" | "high";
  } | null> {
    if (!config.indexerUrl) return null;
    try {
      const res = await fetch(new URL(`/kyt/seller?seller=${seller}&vault=${config.vault}`, config.indexerUrl), {
        signal: AbortSignal.timeout(2_500),
      });
      if (!res.ok) return null;
      return (await res.json()) as {
        confirmedDisputes: number;
        autoBlocks: number;
        vaultBlocks: number;
        riskScore: number;
        riskLevel: "clean" | "caution" | "high";
      };
    } catch {
      return null;
    }
  }

  return {
    allowLocal: config.allowLocal,
    guards: createGuards(config),
    publicClient,
    vault,
    deployment,
    account,
    allowedSellers,
    authorize,
    simulateAuthorize,
    sellerKyt,
    escrowNonce,
    flagDispute,
    waitForApproval,
    listTasks,
  };
}
