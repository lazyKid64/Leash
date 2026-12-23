import { ponder } from "ponder:registry";
import { approval, change, dispute, payment, task, taskSeller, taskSellerProposal, vault } from "ponder:schema";
import { and, eq } from "ponder";
import type { Hex } from "viem";
import { BLOCK_CODES, blockReason, ChangeKey, escalationReasons, leashVaultAbi, type BlockCode } from "shared";

// State changes only from events. The one chain read is the vault's starting config at creation.

const taskKey = (v: Hex, taskId: bigint) => `${v}:${taskId}`;
const sellerKey = (v: Hex, taskId: bigint, seller: Hex) => `${v}:${taskId}:${seller.toLowerCase()}`;
const changeKeyName = (k: number) => Object.entries(ChangeKey).find(([, v]) => v === k)?.[0] ?? `KEY_${k}`;

ponder.on("LeashVaultFactory:VaultCreated", async ({ event, context }) => {
  // initialize() runs (and emits AgentAdded for agent 1) before VaultCreated, so read both here.
  const [cfg, firstAgent] = await Promise.all([
    context.client.readContract({ abi: leashVaultAbi, address: event.args.vault, functionName: "config" }),
    context.client.readContract({ abi: leashVaultAbi, address: event.args.vault, functionName: "agentKeyOf", args: [1n] }),
  ]);
  await context.db.insert(vault).values({
    id: event.args.vault,
    owner: event.args.owner,
    createdAt: event.block.timestamp,
    frozen: false,
    dailyCap: cfg[0],
    defaultApprovalThreshold: cfg[1],
    defaultMaxPerMinute: cfg[2],
    blockedSellers: [],
    agents: { "1": firstAgent },
    agentLabels: {},
    captureOperators: {},
    deposited: 0n,
    withdrawn: 0n,
    hourlyApprovalCap: 0n,
    perTaskSellerIsolation: false,
    maxConfirmedDisputes: 0n,
  });
});

// ------------------------------------------------------------------ tasks

ponder.on("LeashVault:TaskCreated", async ({ event, context }) => {
  const a = event.args;
  await context.db.insert(task).values({
    id: taskKey(event.log.address, a.taskId),
    vault: event.log.address,
    taskId: a.taskId,
    name: a.name,
    agentId: a.agentId,
    budget: a.budget,
    spent: 0n,
    expiry: a.expiry,
    approvalThreshold: a.approvalThreshold,
    maxPerMinute: a.maxPerMinute,
    paused: false,
    autoPaused: false,
    closed: false,
    createdAt: event.block.timestamp,
  });
});

ponder.on("LeashVault:TaskSellerAdded", async ({ event, context }) => {
  const a = event.args;
  const terms = {
    origin: a.origin,
    originHash: a.originHash,
    maxPrice: a.maxPrice,
    tolBps: a.tolBps,
    allowed: true,
    autoBlocked: false,
  };
  // An owner can remove a seller and add it again, so the row may exist already.
  await context.db
    .insert(taskSeller)
    .values({
      id: sellerKey(event.log.address, a.taskId, a.seller),
      vault: event.log.address,
      taskId: a.taskId,
      seller: a.seller,
      ...terms,
    })
    .onConflictDoUpdate(terms);
});

ponder.on("LeashVault:TaskLowered", async ({ event, context }) => {
  const a = event.args;
  await context.db
    .update(task, { id: taskKey(event.log.address, a.taskId) })
    .set({ budget: a.budget, approvalThreshold: a.approvalThreshold, maxPerMinute: a.maxPerMinute });
});

ponder.on("LeashVault:TaskClosed", async ({ event, context }) => {
  await context.db.update(task, { id: taskKey(event.log.address, event.args.taskId) }).set({ closed: true });
});

ponder.on("LeashVault:TaskPaused", async ({ event, context }) => {
  await context.db.update(task, { id: taskKey(event.log.address, event.args.taskId) }).set({ paused: true });
});

ponder.on("LeashVault:AutoPaused", async ({ event, context }) => {
  await context.db
    .update(task, { id: taskKey(event.log.address, event.args.taskId) })
    .set({ paused: true, autoPaused: true });
});

ponder.on("LeashVault:TaskUnpaused", async ({ event, context }) => {
  await context.db
    .update(task, { id: taskKey(event.log.address, event.args.taskId) })
    .set({ paused: false, autoPaused: false });
});

ponder.on("LeashVault:TaskSellerRemoved", async ({ event, context }) => {
  const a = event.args;
  await context.db.update(taskSeller, { id: sellerKey(event.log.address, a.taskId, a.seller) }).set({ allowed: false });
});

ponder.on("LeashVault:TaskSellerPriceLowered", async ({ event, context }) => {
  const a = event.args;
  await context.db
    .update(taskSeller, { id: sellerKey(event.log.address, a.taskId, a.seller) })
    .set({ maxPrice: a.maxPrice });
});

ponder.on("LeashVault:SellerAutoBlocked", async ({ event, context }) => {
  const a = event.args;
  await context.db
    .update(taskSeller, { id: sellerKey(event.log.address, a.taskId, a.seller) })
    .set({ allowed: false, autoBlocked: true });
});

ponder.on("LeashVault:TaskSellerReallowed", async ({ event, context }) => {
  const a = event.args;
  await context.db
    .update(taskSeller, { id: sellerKey(event.log.address, a.taskId, a.seller) })
    .set({ allowed: true, autoBlocked: false });
});

// --------------------------------------------------------------- payments

async function originOf(context: { db: any }, v: Hex, taskId: bigint, seller: Hex): Promise<string | null> {
  const row = await context.db.find(taskSeller, { id: sellerKey(v, taskId, seller) });
  return row?.origin ?? null;
}

ponder.on("LeashVault:PaymentAuthorized", async ({ event, context }) => {
  const a = event.args;
  const v = event.log.address;
  await context.db.insert(payment).values({
    id: a.paymentId,
    vault: v,
    taskId: a.taskId,
    outcome: "Authorized",
    code: 0,
    paymentId: a.paymentId,
    seller: a.seller,
    origin: await originOf(context, v, a.taskId, a.seller),
    amount: a.amount,
    resourceHash: a.resourceHash,
    validBefore: a.validBefore,
    status: "Open",
    disputed: false,
    txHash: event.transaction.hash,
    timestamp: event.block.timestamp,
  });
  await context.db
    .update(task, { id: taskKey(v, a.taskId) })
    .set((row) => ({ spent: row.spent + a.amount }));

  // A granted approval for this exact request is consumed by this authorization.
  const granted = await context.db.sql
    .select({ id: approval.id })
    .from(approval)
    .where(
      and(
        eq(approval.vault, v),
        eq(approval.taskId, a.taskId),
        eq(approval.seller, a.seller),
        eq(approval.resourceHash, a.resourceHash),
        eq(approval.status, "Granted"),
      ),
    );
  for (const g of granted) await context.db.update(approval, { id: g.id }).set({ status: "Used" });
});

ponder.on("LeashVault:PaymentBlocked", async ({ event, context }) => {
  const a = event.args;
  const v = event.log.address;
  await context.db.insert(payment).values({
    id: event.id,
    vault: v,
    taskId: a.taskId,
    outcome: "Blocked",
    code: a.code,
    codeName: BLOCK_CODES[a.code as BlockCode] ?? null,
    reason: blockReason(a.code) ?? null,
    seller: a.seller,
    origin: await originOf(context, v, a.taskId, a.seller),
    amount: a.amount,
    disputed: false,
    txHash: event.transaction.hash,
    timestamp: event.block.timestamp,
  });
});

ponder.on("LeashVault:ApprovalRequested", async ({ event, context }) => {
  const a = event.args;
  const v = event.log.address;
  const origin = await originOf(context, v, a.taskId, a.seller);
  const reasons = escalationReasons(a.reasonMask);
  await context.db.insert(payment).values({
    id: event.id,
    vault: v,
    taskId: a.taskId,
    outcome: "NeedsApproval",
    code: a.reasonMask,
    escalation: reasons,
    requestId: a.requestId,
    seller: a.seller,
    origin,
    amount: a.amount,
    resourceHash: a.resourceHash,
    disputed: false,
    txHash: event.transaction.hash,
    timestamp: event.block.timestamp,
  });
  // The vault re-emits for an identical pending request; keep one approval row per requestId.
  await context.db
    .insert(approval)
    .values({
      id: a.requestId,
      vault: v,
      taskId: a.taskId,
      seller: a.seller,
      origin,
      amount: a.amount,
      resourceHash: a.resourceHash,
      reasons,
      expiresAt: a.expiresAt,
      status: "Pending",
      txHash: event.transaction.hash,
      timestamp: event.block.timestamp,
    })
    .onConflictDoNothing();
});

ponder.on("LeashVault:ApprovalGranted", async ({ event, context }) => {
  await context.db.update(approval, { id: event.args.requestId }).set({ status: "Granted" });
});

ponder.on("LeashVault:ApprovalRejected", async ({ event, context }) => {
  await context.db.update(approval, { id: event.args.requestId }).set({ status: "Rejected" });
});

ponder.on("LeashVault:PaymentSettled", async ({ event, context }) => {
  await context.db.update(payment, { id: event.args.paymentId }).set({ status: "Settled" });
});

// The seller sent money back: the task budget grows by the same amount.
ponder.on("LeashVault:PaymentRefunded", async ({ event, context }) => {
  const p = await context.db.update(payment, { id: event.args.paymentId }).set((row) => {
    const returned = (row.returned ?? 0n) + event.args.amount;
    return { returned, status: returned === row.amount ? "Returned" : "Settled" };
  });
  await context.db
    .update(task, { id: taskKey(event.log.address, p.taskId) })
    .set((row) => ({ spent: row.spent - event.args.amount }));
});

// Auth-capture (SPEC 11): terms right after PaymentAuthorized, Escrowed once collected, Returned on reclaim.
ponder.on("LeashVault:PaymentEscrowTerms", async ({ event, context }) => {
  await context.db
    .update(payment, { id: event.args.paymentId })
    .set({ operator: event.args.operator, captureDeadline: BigInt(event.args.authorizationExpiry) });
});

ponder.on("LeashVault:PaymentEscrowed", async ({ event, context }) => {
  await context.db.update(payment, { id: event.args.paymentId }).set({ status: "Escrowed" });
});

ponder.on("LeashVault:PaymentReclaimed", async ({ event, context }) => {
  const p = await context.db
    .update(payment, { id: event.args.paymentId })
    .set({ status: "Returned", returned: event.args.returned });
  await context.db
    .update(task, { id: taskKey(event.log.address, p.taskId) })
    .set((row) => ({ spent: row.spent - event.args.returned }));
});

ponder.on("LeashVault:CaptureOperatorSet", async ({ event, context }) => {
  const seller = event.args.seller.toLowerCase();
  await context.db.update(vault, { id: event.log.address }).set((row) => {
    const captureOperators = { ...row.captureOperators };
    if (BigInt(event.args.operator) === 0n) delete captureOperators[seller];
    else captureOperators[seller] = event.args.operator;
    return { captureOperators };
  });
});

ponder.on("LeashVault:PaymentReleased", async ({ event, context }) => {
  const p = await context.db.update(payment, { id: event.args.paymentId }).set({ status: "Released" });
  await context.db
    .update(task, { id: taskKey(event.log.address, p.taskId) })
    .set((row) => ({ spent: row.spent - p.amount }));
});

// ---------------------------------------------------------- vault and rules

ponder.on("LeashVault:Frozen", async ({ event, context }) => {
  await context.db.update(vault, { id: event.log.address }).set({ frozen: true });
});

ponder.on("LeashVault:VaultAutoFrozen", async ({ event, context }) => {
  await context.db.update(vault, { id: event.log.address }).set({ frozen: true });
});

ponder.on("LeashVault:Unfrozen", async ({ event, context }) => {
  await context.db.update(vault, { id: event.log.address }).set({ frozen: false });
});

function applyRule(key: number, value: bigint) {
  if (key === ChangeKey.DAILY_CAP) return { dailyCap: value };
  if (key === ChangeKey.DEFAULT_THRESHOLD) return { defaultApprovalThreshold: value };
  if (key === ChangeKey.DEFAULT_MAX_PER_MINUTE) return { defaultMaxPerMinute: value };
  if (key === ChangeKey.HOURLY_APPROVAL_CAP) return { hourlyApprovalCap: value };
  if (key === ChangeKey.PER_TASK_SELLER_ISOLATION) return { perTaskSellerIsolation: value !== 0n };
  if (key === ChangeKey.MAX_CONFIRMED_DISPUTES) return { maxConfirmedDisputes: value };
  return {};
}

ponder.on("LeashVault:RuleTightened", async ({ event, context }) => {
  await context.db.update(vault, { id: event.log.address }).set(applyRule(event.args.key, event.args.value));
});

ponder.on("LeashVault:SellerBlocked", async ({ event, context }) => {
  const seller = event.args.seller;
  await context.db
    .update(vault, { id: event.log.address })
    .set((row) => ({ blockedSellers: [...row.blockedSellers.filter((s) => s !== seller), seller] }));
});

ponder.on("LeashVault:ChangeProposed", async ({ event, context }) => {
  const a = event.args;
  await context.db.insert(change).values({
    id: `${event.log.address}:${a.changeId}`,
    vault: event.log.address,
    changeId: a.changeId,
    key: changeKeyName(a.key),
    value: a.value,
    executeAfter: a.executeAfter,
    status: "Pending",
    txHash: event.transaction.hash,
    timestamp: event.block.timestamp,
  });
});

ponder.on("LeashVault:ChangeCancelled", async ({ event, context }) => {
  await context.db.update(change, { id: `${event.log.address}:${event.args.changeId}` }).set({ status: "Cancelled" });
});

ponder.on("LeashVault:ChangeExecuted", async ({ event, context }) => {
  const v = event.log.address;
  const c = await context.db.update(change, { id: `${v}:${event.args.changeId}` }).set({ status: "Done" });
  const key = ChangeKey[c.key as keyof typeof ChangeKey];
  if (key === ChangeKey.UNBLOCK_SELLER) {
    const seller = `0x${c.value.toString(16).padStart(40, "0")}`.toLowerCase();
    await context.db
      .update(vault, { id: v })
      .set((row) => ({ blockedSellers: row.blockedSellers.filter((s) => s.toLowerCase() !== seller) }));
  } else if (key !== ChangeKey.ADD_AGENT) {
    await context.db.update(vault, { id: v }).set(applyRule(key, c.value));
  }
});

// ------------------------------------------------------- agents and funds

ponder.on("LeashVault:AgentAdded", async ({ event, context }) => {
  const { agentId, key } = event.args;
  if (!(await context.db.find(vault, { id: event.log.address }))) return; // agent 1, handled at VaultCreated
  await context.db
    .update(vault, { id: event.log.address })
    .set((row) => ({ agents: { ...row.agents, [agentId.toString()]: key } }));
});

ponder.on("LeashVault:AgentRotated", async ({ event, context }) => {
  const { agentId, newKey } = event.args;
  await context.db
    .update(vault, { id: event.log.address })
    .set((row) => ({ agents: { ...row.agents, [agentId.toString()]: newKey } }));
});

ponder.on("LeashVault:AgentLabeled", async ({ event, context }) => {
  const { agentId, label } = event.args;
  await context.db
    .update(vault, { id: event.log.address })
    .set((row) => ({ agentLabels: { ...row.agentLabels, [agentId.toString()]: label } }));
});

ponder.on("LeashVault:PaymentIntent", async ({ event, context }) => {
  const { id, intent } = event.args;
  const p = await context.db.find(payment, { id });
  if (p) {
    await context.db.update(payment, { id }).set({ intent });
    return;
  }
  const a = await context.db.find(approval, { id });
  if (a) await context.db.update(approval, { id }).set({ intent });
});

ponder.on("LeashVault:Deposited", async ({ event, context }) => {
  await context.db
    .update(vault, { id: event.log.address })
    .set((row) => ({ deposited: row.deposited + event.args.amount }));
});

ponder.on("LeashVault:Withdrawn", async ({ event, context }) => {
  await context.db
    .update(vault, { id: event.log.address })
    .set((row) => ({ withdrawn: row.withdrawn + event.args.amount }));
});

// --------------------------------------------------------------- disputes

ponder.on("LeashVault:DisputeFlagged", async ({ event, context }) => {
  const { paymentId, evidenceHash } = event.args;
  await context.db
    .insert(dispute)
    .values({
      id: paymentId,
      vault: event.log.address,
      evidenceHash,
      confirmed: false,
      flaggedAt: event.block.timestamp,
    })
    .onConflictDoUpdate({ evidenceHash, flaggedAt: event.block.timestamp });
  await context.db.update(payment, { id: paymentId }).set({ disputed: true });
});

ponder.on("LeashVault:DisputeConfirmed", async ({ event, context }) => {
  await context.db
    .update(dispute, { id: event.args.paymentId })
    .set({ confirmed: true, seller: event.args.seller, confirmedAt: event.block.timestamp });
});

ponder.on("LeashVault:TaskSellerProposed", async ({ event, context }) => {
  const a = event.args;
  await context.db.insert(taskSellerProposal).values({
    id: `${event.log.address}:${a.proposalId}`,
    vault: event.log.address,
    proposalId: a.proposalId,
    taskId: a.taskId,
    seller: a.seller,
    origin: a.origin,
    originHash: a.originHash,
    maxPrice: a.maxPrice,
    tolBps: a.tolBps,
    executeAfter: a.executeAfter,
    status: "Pending",
    txHash: event.transaction.hash,
    timestamp: event.block.timestamp,
  });
});

ponder.on("LeashVault:TaskSellerProposalExecuted", async ({ event, context }) => {
  await context.db
    .update(taskSellerProposal, { id: `${event.log.address}:${event.args.proposalId}` })
    .set({ status: "Done" });
});

ponder.on("LeashVault:TaskSellerProposalCancelled", async ({ event, context }) => {
  await context.db
    .update(taskSellerProposal, { id: `${event.log.address}:${event.args.proposalId}` })
    .set({ status: "Cancelled" });
});
