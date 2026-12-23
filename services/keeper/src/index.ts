// Keeper: every 30 s, settles used payments, releases expired ones, reclaims escrow past its capture deadline
// and executes due rule changes.
// Correctness never depends on it; anyone can make these calls.
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { createPublicClient, createWalletClient, http, isAddress, isHex, parseEventLogs, type Address, type Hex } from "viem";
import { nonceManager, privateKeyToAccount } from "viem/accounts";
import { baseSepolia } from "viem/chains";
import { authCaptureEscrowAbi, deployments, leashVaultAbi, usdcAbi } from "shared";

try {
  process.loadEnvFile("../../.env");
} catch {
  // Use the process environment.
}

const INTERVAL_MS = 30_000;
const { BASE_SEPOLIA_RPC: rpc, KEEPER_KEY: key } = process.env;
const indexer = process.env.LEASH_INDEXER_URL || process.env.NEXT_PUBLIC_INDEXER_URL;
if (!rpc || !indexer || !key || !isHex(key) || key.length !== 66) {
  console.error("keeper: set BASE_SEPOLIA_RPC, LEASH_INDEXER_URL and KEEPER_KEY (a 32-byte 0x key) in .env");
  process.exit(1);
}

const account = privateKeyToAccount(key, { nonceManager });
const publicClient = createPublicClient({ chain: baseSepolia, transport: http(rpc) });
const walletClient = createWalletClient({ chain: baseSepolia, transport: http(rpc), account });
const usdc = deployments.baseSepolia.usdc;

interface OpenPayment {
  vault: Hex;
  paymentId: Hex;
  validBefore: string;
  /** Set for auth-capture payments. */
  operator: Hex | null;
}
interface PendingChange {
  vault: Hex;
  changeId: string;
}
interface PendingSellerProposal {
  vault: Hex;
  proposalId: string;
  origin: string;
}
interface PendingAlerts {
  approvals: { id: Hex; vault: Hex; taskId: string; seller: Hex; amount: string; reasons: string[]; expiresAt: string }[];
  autoPausedTasks: { id: string; vault: Hex; taskId: string; name: string }[];
  frozenVaults: { id: Hex }[];
}

// Alerts cover only the owner's own vault: anyone can create a vault, and task names are free text.
const alertVault = process.env.LEASH_VAULT;
const alertWebhook = process.env.ALERT_WEBHOOK_URL;
const telegramToken = process.env.TELEGRAM_BOT_TOKEN;
const telegramChatId = process.env.TELEGRAM_CHAT_ID;
const webAppUrl = (process.env.WEB_APP_URL || "http://localhost:3000").replace(/\/$/, "");
const relayerPort = Number(process.env.RELAYER_PORT || 4023);
const relayerApiKey = process.env.RELAYER_API_KEY;
const sentAlerts = new Set<string>();
const relayCounts = new Map<string, { windowStart: number; count: number }>();

async function isKnownVault(vault: Address): Promise<boolean> {
  try {
    const res = await fetch(new URL(`/vaults/${vault}`, indexer), { signal: AbortSignal.timeout(2_500) });
    return res.ok;
  } catch {
    return false;
  }
}

function allowRelay(vault: Address): boolean {
  const key = vault.toLowerCase();
  const now = Date.now();
  const cur = relayCounts.get(key);
  if (!cur || now - cur.windowStart >= 60_000) {
    relayCounts.set(key, { windowStart: now, count: 1 });
    return true;
  }
  if (cur.count >= 30) return false;
  cur.count += 1;
  return true;
}

const log = (msg: string) => console.log(`${new Date().toISOString()} ${msg}`);

async function get<T>(path: string): Promise<T> {
  const res = await fetch(new URL(path, indexer));
  if (!res.ok) throw new Error(`indexer ${path} returned ${res.status}`);
  return (await res.json()) as T;
}

/** Simulates then sends one vault call, waiting for it, so transactions go out one at a time. */
async function send(
  label: string,
  vault: Hex,
  functionName: "settle" | "release" | "reclaim" | "executeChange" | "executeAddTaskSeller",
  ...args: unknown[]
) {
  try {
    const { request } = await publicClient.simulateContract({
      address: vault,
      abi: leashVaultAbi,
      functionName,
      args: args as never,
      account,
    });
    const hash = await walletClient.writeContract(request);
    const receipt = await publicClient.waitForTransactionReceipt({ hash });
    log(`${label} ${receipt.status} tx=${hash}`);
  } catch (err) {
    const message = err instanceof Error ? err.message.split("\n")[0] : String(err);
    log(`${label} skipped: ${message}`);
  }
}

/** Whether the escrow collected an auth-capture payment (the vault's settle condition for that scheme). */
async function collected(p: OpenPayment): Promise<boolean> {
  const info = await publicClient.readContract({
    address: p.vault,
    abi: leashVaultAbi,
    functionName: "paymentInfo",
    args: [p.paymentId],
  });
  const escrow = deployments.baseSepolia.authCaptureEscrow;
  const hash = await publicClient.readContract({ address: escrow, abi: authCaptureEscrowAbi, functionName: "getHash", args: [info] });
  const [hasCollected] = await publicClient.readContract({
    address: escrow,
    abi: authCaptureEscrowAbi,
    functionName: "paymentState",
    args: [hash],
  });
  return hasCollected;
}

async function notify(key: string, text: string, payload: Record<string, unknown>) {
  if (sentAlerts.has(key)) return;
  sentAlerts.add(key);
  log(`alert: ${text}`);
  if (alertWebhook) {
    await fetch(alertWebhook, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text, content: text, ...payload }),
    }).catch((err) => log(`webhook failed: ${String(err)}`));
  }
  if (telegramToken && telegramChatId) {
    await fetch(`https://api.telegram.org/bot${telegramToken}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: telegramChatId, text }),
    }).catch((err) => log(`telegram failed: ${String(err)}`));
  }
}

async function sendAlerts(alerts: PendingAlerts) {
  // Forget what is over, so the next pause or freeze alerts again.
  const active = new Set([
    ...alerts.approvals.map((a) => `approval:${a.id}`),
    ...alerts.autoPausedTasks.map((t) => `autopause:${t.id}`),
    ...alerts.frozenVaults.map((v) => `frozen:${v.id}`),
  ]);
  for (const key of sentAlerts) if (!active.has(key)) sentAlerts.delete(key);
  for (const a of alerts.approvals) {
    const usd = (Number(a.amount) / 1e6).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 6 });
    const link = `${webAppUrl}/approve/${a.id}?vault=${a.vault}`;
    await notify(
      `approval:${a.id}`,
      `Leash approval needed ($${usd} to ${a.seller} on task #${a.taskId}): ${link}`,
      { type: "approval_requested", ...a, approveUrl: link },
    );
  }
  for (const t of alerts.autoPausedTasks) {
    await notify(
      `autopause:${t.id}`,
      `Leash task #${t.taskId} (${t.name}) auto-paused on vault ${t.vault}`,
      { type: "auto_paused", ...t },
    );
  }
  for (const v of alerts.frozenVaults) {
    await notify(`frozen:${v.id}`, `Leash vault ${v.id} is frozen`, { type: "vault_frozen", vault: v.id });
  }
}

async function tick() {
  const now = BigInt(Math.floor(Date.now() / 1000));
  const [payments, escrowed, changes, sellerProposals, alerts] = await Promise.all([
    get<OpenPayment[]>("/payments/open"),
    get<OpenPayment[]>("/payments/escrowed"),
    get<PendingChange[]>("/changes/pending?due=1"),
    get<PendingSellerProposal[]>("/task-seller-proposals/pending?due=1").catch(() => []),
    alertVault
      ? get<PendingAlerts>(`/alerts/pending?vault=${alertVault}`).catch(() => undefined)
      : { approvals: [], autoPausedTasks: [], frozenVaults: [] },
  ]);
  if (alerts) await sendAlerts(alerts);
  for (const p of payments) {
    const used = p.operator ? await collected(p) : await publicClient.readContract({
      address: usdc,
      abi: usdcAbi,
      functionName: "authorizationState",
      args: [p.vault, p.paymentId],
    });
    if (used) await send(`settle vault=${p.vault} payment=${p.paymentId}`, p.vault, "settle", p.paymentId);
    else if (now >= BigInt(p.validBefore)) {
      await send(`release vault=${p.vault} payment=${p.paymentId}`, p.vault, "release", p.paymentId);
    }
  }
  for (const p of escrowed) {
    await send(`reclaim vault=${p.vault} payment=${p.paymentId}`, p.vault, "reclaim", p.paymentId);
  }
  for (const c of changes) {
    await send(`executeChange vault=${c.vault} change=${c.changeId}`, c.vault, "executeChange", BigInt(c.changeId));
  }
  for (const sp of sellerProposals) {
    await send(
      `executeAddTaskSeller vault=${sp.vault} proposal=${sp.proposalId}`,
      sp.vault,
      "executeAddTaskSeller",
      BigInt(sp.proposalId),
      sp.origin,
    );
  }
}

const MAX_BODY_BYTES = 65_536;

class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

function isUintString(v: unknown): v is string | number {
  if (typeof v === "number") return Number.isInteger(v) && v >= 0;
  return typeof v === "string" && /^\d+$/.test(v);
}

function isBytes32(v: unknown): v is Hex {
  return typeof v === "string" && isHex(v) && v.length === 66;
}

function isSig(v: unknown): v is Hex {
  return typeof v === "string" && isHex(v) && v.length >= 130;
}

/** The agent's reason, which the relayer pays to log onchain. Empty when there is none. */
function isIntent(v: unknown): v is string {
  return typeof v === "string" && v.length <= 500;
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = chunk as Buffer;
    total += buf.length;
    if (total > MAX_BODY_BYTES) throw new HttpError(413, "payload too large");
    chunks.push(buf);
  }
  try {
    const parsed = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new HttpError(400, "JSON body must be an object");
    }
    return parsed as Record<string, unknown>;
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw new HttpError(400, "invalid JSON body");
  }
}

function sendJson(res: ServerResponse, status: number, data: unknown) {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(data, (_k, v) => (typeof v === "bigint" ? v.toString() : v)));
}

async function relayCall(
  vault: Address,
  functionName: "authorizeBySig" | "authorizeEscrowBySig" | "flagDisputeBySig",
  args: readonly unknown[],
) {
  const { request } = await publicClient.simulateContract({
    address: vault,
    abi: leashVaultAbi,
    functionName,
    args: args as never,
    account,
  });
  const txHash = await walletClient.writeContract(request);
  const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash, confirmations: 1 });
  const events = parseEventLogs({ abi: leashVaultAbi, logs: receipt.logs });
  return { txHash, status: receipt.status, events: events.map((e) => ({ eventName: e.eventName, args: e.args })) };
}

createServer(async (req, res) => {
  try {
    if (req.method === "GET" && req.url === "/health") return sendJson(res, 200, { ok: true, relayer: account.address });
    if (req.method === "POST" && req.url?.startsWith("/relay/")) {
      if (relayerApiKey) {
        const auth = req.headers.authorization;
        const headerKey = req.headers["x-relayer-key"];
        if (auth !== `Bearer ${relayerApiKey}` && headerKey !== relayerApiKey) {
          return sendJson(res, 401, { error: "unauthorized relayer request" });
        }
      }
      const b = await readJson(req);
      if (typeof b.vault !== "string" || !isAddress(b.vault)) return sendJson(res, 400, { error: "invalid vault" });
      if (!allowRelay(b.vault)) return sendJson(res, 429, { error: "rate limit exceeded for vault" });
      if (!(await isKnownVault(b.vault))) return sendJson(res, 403, { error: "unknown vault (not indexed)" });

      if (req.url === "/relay/authorize") {
        const p = b.params as Record<string, unknown> | undefined;
        if (
          !p ||
          typeof p !== "object" ||
          !isUintString(p.taskId) ||
          typeof p.seller !== "string" ||
          !isAddress(p.seller) ||
          !isUintString(p.amount) ||
          !isBytes32(p.originHash) ||
          !isBytes32(p.resourceHash) ||
          !isUintString(p.validBefore) ||
          !isIntent(b.intent) ||
          !isUintString(b.deadline) ||
          !isSig(b.signature)
        ) {
          return sendJson(res, 400, { error: "invalid authorize relay payload" });
        }
        const result = await relayCall(b.vault, "authorizeBySig", [
          {
            taskId: BigInt(String(p.taskId)),
            seller: p.seller as Address,
            amount: BigInt(String(p.amount)),
            originHash: p.originHash,
            resourceHash: p.resourceHash,
            validBefore: BigInt(String(p.validBefore)),
          },
          b.intent,
          BigInt(String(b.deadline)),
          b.signature,
        ]);
        log(`relayed authorizeBySig vault=${b.vault} tx=${result.txHash}`);
        return sendJson(res, 200, result);
      }
      if (req.url === "/relay/authorize-escrow") {
        const p = b.params as Record<string, unknown> | undefined;
        const t = b.terms as Record<string, unknown> | undefined;
        if (
          !p ||
          typeof p !== "object" ||
          !t ||
          typeof t !== "object" ||
          !isUintString(p.taskId) ||
          typeof p.seller !== "string" ||
          !isAddress(p.seller) ||
          !isUintString(p.amount) ||
          !isBytes32(p.originHash) ||
          !isBytes32(p.resourceHash) ||
          !isUintString(p.validBefore) ||
          typeof t.operator !== "string" ||
          !isAddress(t.operator) ||
          !isUintString(t.authorizationExpiry) ||
          !isUintString(t.refundExpiry) ||
          typeof t.receiverAuthorizer !== "string" ||
          !isAddress(t.receiverAuthorizer) ||
          !isIntent(b.intent) ||
          !isUintString(b.deadline) ||
          !isSig(b.signature)
        ) {
          return sendJson(res, 400, { error: "invalid authorize-escrow relay payload" });
        }
        const result = await relayCall(b.vault, "authorizeEscrowBySig", [
          {
            taskId: BigInt(String(p.taskId)),
            seller: p.seller as Address,
            amount: BigInt(String(p.amount)),
            originHash: p.originHash,
            resourceHash: p.resourceHash,
            validBefore: BigInt(String(p.validBefore)),
          },
          {
            operator: t.operator as Address,
            authorizationExpiry: Number(t.authorizationExpiry),
            refundExpiry: Number(t.refundExpiry),
            receiverAuthorizer: t.receiverAuthorizer as Address,
          },
          b.intent,
          BigInt(String(b.deadline)),
          b.signature,
        ]);
        log(`relayed authorizeEscrowBySig vault=${b.vault} tx=${result.txHash}`);
        return sendJson(res, 200, result);
      }
      if (req.url === "/relay/flag-dispute") {
        if (
          !isBytes32(b.paymentId) ||
          !isBytes32(b.evidenceHash) ||
          !isUintString(b.deadline) ||
          !isSig(b.signature)
        ) {
          return sendJson(res, 400, { error: "invalid flag-dispute relay payload" });
        }
        const result = await relayCall(b.vault, "flagDisputeBySig", [
          b.paymentId,
          b.evidenceHash,
          BigInt(String(b.deadline)),
          b.signature,
        ]);
        log(`relayed flagDisputeBySig vault=${b.vault} tx=${result.txHash}`);
        return sendJson(res, 200, result);
      }
    }
    sendJson(res, 404, { error: "not found" });
  } catch (err) {
    if (err instanceof HttpError) {
      return sendJson(res, err.status, { error: err.message });
    }
    const msg = err instanceof Error ? err.message.split("\n")[0] : String(err);
    log(`relay error: ${msg}`);
    sendJson(res, 500, { error: msg });
  }
  // Without a key anyone who can reach it could spend the keeper's gas, so then only this machine can.
}).listen(relayerPort, relayerApiKey ? undefined : "127.0.0.1", () => {
  log(`keeper relayer listening on http://localhost:${relayerPort}`);
  if (!relayerApiKey) {
    log("RELAYER_API_KEY is unset, so the relayer only accepts calls from this machine");
  }
});

if (!alertVault && (alertWebhook || telegramToken)) log("alerts are off: set LEASH_VAULT to the vault to watch");
log(`keeper started as ${account.address}, indexer ${indexer}`);
for (;;) {
  await tick().catch((err) => log(`tick failed: ${err instanceof Error ? err.message : String(err)}`));
  await new Promise((r) => setTimeout(r, INTERVAL_MS));
}
