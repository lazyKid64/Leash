"use client";
import { Fragment, useEffect, useState } from "react";
import { Pause, X } from "lucide-react";
import { isAddress, zeroAddress, type Address } from "viem";
import { ChangeKey, leashVaultAbi } from "shared";
import { Card, Danger, ErrorText, NeedVault, PageHeader, Primary, Secondary, Warning } from "@/components/ui/bits";
import { short } from "@/lib/chain";
import { usePendingChanges, useTasks, useVaultRow, type ChangeRow, type TaskRow } from "@/lib/indexer";
import { fmt, toUnits } from "@/lib/money";
import { sellerLabel } from "@/lib/rows";
import { useTx } from "@/lib/tx";
import { useTotalReserved, useVaultBalance, useVaultConfig } from "@/lib/vault";

export default function RulesPage() {
  return <NeedVault>{(vault) => <Rules vault={vault} />}</NeedVault>;
}

const input = "rounded-lg border border-white/15 bg-[#06070B] px-2.5 py-1.5 text-sm text-white placeholder:text-white/35 focus:border-[#2C4CFD] focus:outline-none";

function useNow() {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const id = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

function Rules({ vault }: { vault: Address }) {
  const tx = useTx();
  const cfg = useVaultConfig(vault);
  const vaultRow = useVaultRow(vault);
  const changes = usePendingChanges(vault);
  const tasks = useTasks(vault);
  const balance = useVaultBalance(vault);
  const reserved = useTotalReserved(vault);
  const now = useNow();
  const [problem, setProblem] = useState<string | null>(null);
  const call = (functionName: string, args: readonly unknown[] = []) =>
    tx.send([{ address: vault, abi: leashVaultAbi, functionName, args }]);
  /**
   * Changes a rule, then cancels older pending changes to it. A pending change never expires and anyone can apply
   * it once due, so an old one could undo this one.
   */
  const replace = (key: number, functionName: string, args: readonly unknown[], only?: bigint) => {
    const old = (changes.data ?? []).filter((c) => ChangeKey[c.key as keyof typeof ChangeKey] === key && (only === undefined || BigInt(c.value) === only));
    return tx.send([
      { address: vault, abi: leashVaultAbi, functionName, args },
      ...old.map((c) => ({ address: vault, abi: leashVaultAbi, functionName: "cancelChange", args: [BigInt(c.changeId)] })),
    ]);
  };

  const [dailyCap, defThreshold, defPerMinute, breakerBlocks, breakerWindow] = cfg.data ?? [];

  /** Lower is instant; higher becomes a 10-minute pending change. */
  async function setLimit(kind: "cap" | "threshold" | "perMinute", raw: string) {
    setProblem(null);
    try {
      const value = kind === "perMinute" ? BigInt(raw) : toUnits(raw);
      const current = kind === "cap" ? dailyCap : kind === "threshold" ? defThreshold : defPerMinute;
      if (current === undefined) return;
      if (value === current) return;
      const key = kind === "cap" ? ChangeKey.DAILY_CAP : kind === "threshold" ? ChangeKey.DEFAULT_THRESHOLD : ChangeKey.DEFAULT_MAX_PER_MINUTE;
      if (value < current) {
        const fn = kind === "cap" ? "setDailyCapLower" : kind === "threshold" ? "setDefaultThresholdLower" : "setDefaultMaxPerMinuteLower";
        await replace(key, fn, [value]);
      } else {
        await replace(key, "proposeChange", [key, value]);
      }
    } catch (err) {
      setProblem(err instanceof Error ? err.message : String(err));
    }
  }

  /** Optional guards, where 0 means off: turning on or lowering is instant, raising or turning off waits. */
  async function setGuard(kind: "hourly" | "disputes", raw: string) {
    setProblem(null);
    try {
      if (!vaultRow.data) return;
      if (kind === "disputes" && !/^\d+$/.test(raw)) throw new Error("Give a whole number of disputes (0 turns it off).");
      const value = kind === "hourly" ? toUnits(raw) : BigInt(raw);
      const current = BigInt(kind === "hourly" ? vaultRow.data.hourlyApprovalCap : vaultRow.data.maxConfirmedDisputes);
      if (value === current) return;
      const key = kind === "hourly" ? ChangeKey.HOURLY_APPROVAL_CAP : ChangeKey.MAX_CONFIRMED_DISPUTES;
      if (value !== 0n && (current === 0n || value < current)) {
        await replace(key, kind === "hourly" ? "setHourlyApprovalCap" : "setMaxConfirmedDisputes", [value]);
      } else {
        await replace(key, "proposeChange", [key, value]);
      }
    } catch (err) {
      setProblem(err instanceof Error ? err.message : String(err));
    }
  }

  const guards = vaultRow.data;
  const active = (tasks.data ?? []).filter((t) => !t.closed);
  const autoEvents = active.flatMap((t) => [
    ...(t.autoPaused ? [`${t.name}: paused after 3 blocked attempts`] : []),
    ...t.sellers.filter((s) => s.autoBlocked && !s.allowed).map((s) => `${t.name}: ${sellerLabel(s)} blocked for this task`),
  ]);
  const free = balance.data !== undefined && reserved.data !== undefined ? balance.data - reserved.data : undefined;

  return (
    <>
      <PageHeader title="Rules" sub="Only your wallet can change these. Tightening a rule is instant, loosening one waits 10 minutes." />
      <ErrorText error={problem ?? tx.error} />

      {(changes.data ?? []).map((c) => (
        <PendingChange key={c.id} change={c} now={now} busy={tx.pending}
          onCancel={() => call("cancelChange", [BigInt(c.changeId)])}
          onExecute={() => call("executeChange", [BigInt(c.changeId)])} />
      ))}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <h2 className="m-0 text-[17px] font-bold">Hard limits</h2>
          <LimitRow name="Daily cap" note="Across all tasks, per day" value={dailyCap !== undefined ? fmt(dailyCap) : "…"} unit="$" onSave={(v) => setLimit("cap", v)} busy={tx.pending} />
          <LimitRow name="Default approval threshold" note="For new tasks. They can set it lower, never higher" value={defThreshold !== undefined ? fmt(defThreshold) : "…"} unit="$" onSave={(v) => setLimit("threshold", v)} busy={tx.pending} />
          <LimitRow name="Speed limit" note="For new tasks. Payments per minute, per task; more asks you" value={defPerMinute !== undefined ? `${defPerMinute} / min` : "…"} unit="/min" onSave={(v) => setLimit("perMinute", v)} busy={tx.pending} />
        </Card>

        <Card>
          <h2 className="m-0 text-[17px] font-bold">Extra guards</h2>
          <LimitRow name="Hourly cap" note="Rolling hour, all tasks; more asks you. Catches many small payments. 0 is off"
            value={!guards ? "…" : guards.hourlyApprovalCap === "0" ? "Off" : fmt(guards.hourlyApprovalCap)} unit="$" onSave={(v) => setGuard("hourly", v)} busy={tx.pending} />
          <LimitRow name="Block after disputes" note="Disputes you confirm before a seller is blocked everywhere. 0 is off"
            value={!guards ? "…" : guards.maxConfirmedDisputes === "0" ? "Off" : guards.maxConfirmedDisputes} unit="count" onSave={(v) => setGuard("disputes", v)} busy={tx.pending} />
          <div className="flex flex-1 items-center justify-between gap-3 border-t border-line-3 pt-3">
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-semibold">Ask again in each task</span>
              <span className="text-xs text-sub">A seller&apos;s first payment in every task asks you, not only its first ever</span>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="text-[20px] font-medium tracking-[-0.02em]">{!guards ? "…" : guards.perTaskSellerIsolation ? "On" : "Off"}</span>
              <Secondary small className="whitespace-nowrap" disabled={!guards || tx.pending}
                onClick={() => guards?.perTaskSellerIsolation
                  ? call("proposeChange", [ChangeKey.PER_TASK_SELLER_ISOLATION, 0n])
                  : call("enablePerTaskSellerIsolation")}>
                {guards?.perTaskSellerIsolation ? "Turn off" : "Turn on"}
              </Secondary>
            </div>
          </div>
        </Card>

        <PriceGuard tasks={active} />

        <Card>
          <div className="flex items-center justify-between gap-2">
            <h2 className="m-0 text-[17px] font-bold">Auto-pause</h2>
            <span className="rounded-md border border-[#00D294]/30 bg-[#00D294]/14 px-2 py-1 font-mono text-[11px] font-medium text-[#00D294]">Armed</span>
          </div>
          <div className="flex items-center gap-2 pt-1" aria-hidden="true">
            {[1, 2, 3].map((n) => (
              <span key={n} className="flex h-9 flex-1 items-center justify-center rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/12 text-[#FF8A65]">
                <X className="size-4" strokeWidth={2.5} />
              </span>
            ))}
            <span className="flex h-9 flex-[1.6] items-center justify-center gap-2 rounded-lg bg-[#2C4CFD] text-[13px] font-medium">
              <Pause className="size-4 fill-current" strokeWidth={0} />
              <span className="whitespace-nowrap">Paused</span>
            </span>
          </div>
          <span className="text-[15px] leading-relaxed">
            Pause a task after <b className="text-teal">{breakerBlocks?.toString() ?? "…"}</b> blocked attempts in{" "}
            <b className="text-teal">{breakerWindow !== undefined ? Number(breakerWindow) / 60 : "…"}</b> minutes.
          </span>
          <span className="text-xs text-sub">
            One seller causing all 3 blocks is blocked for that task instead. Blocks across 2+ tasks pause the whole vault.
          </span>
          <div className="flex flex-col gap-1 mt-auto border-t border-line-3 pt-2.5 text-[13px]">
            <span className="text-sub">Recent auto-pauses</span>
            {autoEvents.length === 0 ? <span>None right now.</span> : autoEvents.map((e) => <span key={e}>{e}</span>)}
          </div>
        </Card>

        <DeliveryOperators operators={vaultRow.data?.captureOperators ?? {}} busy={tx.pending}
          onSet={(seller, operator) => call("setCaptureOperator", [seller, operator])} />

        <Blocklist blocked={vaultRow.data?.blockedSellers ?? []} busy={tx.pending}
          onBlock={(a) => replace(ChangeKey.UNBLOCK_SELLER, "blockSeller", [a], BigInt(a))}
          onUnblock={(a) => call("proposeChange", [ChangeKey.UNBLOCK_SELLER, BigInt(a)])} />

        <Agents agents={vaultRow.data?.agents ?? {}} busy={tx.pending}
          onRotate={(id, key) => call("rotateAgent", [BigInt(id), key])}
          onAdd={(key) => call("proposeChange", [ChangeKey.ADD_AGENT, BigInt(key)])} />

        <Withdraw free={free} busy={tx.pending}
          onWithdraw={(amount) => call("withdraw", [amount])}
          onWithdrawAll={() => call("withdrawAll")} />
      </div>
    </>
  );
}

const SELLER_STATE = {
  allowed: "border-[#00D294]/30 bg-[#00D294]/14 text-[#00D294]",
  "auto-blocked": "border-[#EF4444]/40 bg-[#EF4444]/14 text-[#FF8A65]",
  removed: "border-white/15 bg-white/5 text-[#94A3B8]",
};

/** Every open task's sellers, with the price above which the vault refuses to pay. */
function PriceGuard({ tasks }: { tasks: TaskRow[] }) {
  return (
    <Card className="col-span-full">
      <div className="flex items-center justify-between gap-2">
        <h2 className="m-0 text-[17px] font-bold">Price guard</h2>
        <span className="rounded-md border border-[#00D294]/30 bg-[#00D294]/14 px-2 py-1 font-mono text-[11px] font-medium text-[#00D294]">On</span>
      </div>
      <span className="text-[13px] text-ink-2">A cap is not a price. Payments above a seller&apos;s expected price are blocked, even under your limits.</span>
      {tasks.length === 0 && <span className="text-[13px] text-sub">No open tasks, so there are no sellers to pay.</span>}
      {tasks.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[13.5px]">
            <thead>
              <tr className="text-left text-xs text-sub">
                <th className="py-2 pr-4 font-semibold max-sm:w-full">Seller</th>
                <th className="py-2 pr-4 text-right font-semibold max-sm:hidden">Expected</th>
                <th className="py-2 pr-4 text-right font-semibold">Blocked above</th>
                <th className="py-2 text-right font-semibold">State</th>
              </tr>
            </thead>
            <tbody>
              {tasks.map((t) => (
                <Fragment key={t.id}>
                  <tr>
                    <th colSpan={4} scope="colgroup" className="rounded-md bg-[#0B43A2]/22 px-3 py-2 text-left text-[13px] font-medium text-[#D7E5FF]">{t.name}</th>
                  </tr>
                  {t.sellers.map((s) => {
                    const state = s.allowed ? "allowed" : s.autoBlocked ? "auto-blocked" : "removed";
                    return (
                      <tr key={s.seller} className="border-t border-line-3 first-of-type:border-t-0">
                        <td className="py-2.5 pl-3 pr-4 font-medium [overflow-wrap:anywhere]">
                          {sellerLabel(s)} <span className="ml-1.5 font-mono text-[11.5px] font-normal text-sub max-sm:hidden">{short(s.seller)}</span>
                        </td>
                        <td className="py-2.5 pr-4 text-right tabular-nums max-sm:hidden">{fmt(s.maxPrice)}</td>
                        <td className="py-2.5 pr-4 text-right tabular-nums">{fmt((BigInt(s.maxPrice) * BigInt(10_000 + s.tolBps)) / 10_000n)}</td>
                        <td className="py-2.5 text-right">
                          <span className={`whitespace-nowrap rounded-md border px-2 py-1 font-mono text-[11px] font-medium ${SELLER_STATE[state]}`}>{state}</span>
                        </td>
                      </tr>
                    );
                  })}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

function LimitRow({ name, note, value, unit, onSave, busy }: { name: string; note: string; value: string; unit: string; onSave: (v: string) => void; busy: boolean }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  return (
    <div className="flex flex-1 items-center justify-between gap-3 border-t border-line-3 pt-3">
      <div className="flex flex-col gap-0.5"><span className="text-sm font-semibold">{name}</span><span className="text-xs text-sub">{note}</span></div>
      {editing ? (
        <div className="flex items-center gap-2">
          <input aria-label={name} className={`${input} w-24`} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={unit} />
          <button type="button" disabled={busy} className="cursor-pointer text-xs font-semibold text-teal" onClick={() => { onSave(draft); setEditing(false); }}>Save</button>
          <button type="button" className="cursor-pointer text-xs text-sub" onClick={() => setEditing(false)}>Cancel</button>
        </div>
      ) : (
        <div className="flex items-center gap-2.5">
          <span className="text-[20px] font-medium tracking-[-0.02em] tabular-nums">{value}</span>
          <Secondary small onClick={() => setEditing(true)}>Edit</Secondary>
        </div>
      )}
    </div>
  );
}

function PendingChange({ change, now, busy, onCancel, onExecute }: { change: ChangeRow; now: number; busy: boolean; onCancel: () => void; onExecute: () => void }) {
  const left = Number(change.executeAfter) - now;
  const due = left <= 0;
  const value =
    change.value === "0" && (change.key === "HOURLY_APPROVAL_CAP" || change.key === "MAX_CONFIRMED_DISPUTES" || change.key === "PER_TASK_SELLER_ISOLATION") ? "off"
      : change.key === "DAILY_CAP" || change.key === "DEFAULT_THRESHOLD" || change.key === "HOURLY_APPROVAL_CAP" ? fmt(change.value)
      : change.key === "UNBLOCK_SELLER" || change.key === "ADD_AGENT" ? short(`0x${BigInt(change.value).toString(16).padStart(40, "0")}`)
        : change.value;
  const label: Record<string, string> = {
    DAILY_CAP: "daily cap", DEFAULT_THRESHOLD: "default approval threshold", DEFAULT_MAX_PER_MINUTE: "speed limit",
    UNBLOCK_SELLER: "unblock seller", ADD_AGENT: "add agent",
    HOURLY_APPROVAL_CAP: "hourly cap", PER_TASK_SELLER_ISOLATION: "ask again in each task", MAX_CONFIRMED_DISPUTES: "block after disputes",
  };
  const at = new Date(Number(change.executeAfter) * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return (
    <div className="flex flex-wrap items-center gap-3.5 rounded-xl border border-[#FBBF24]/35 bg-[#FBBF24]/12 px-[18px] py-3.5">
      <div className="flex flex-[1_1_360px] flex-col gap-0.5">
        <span className="text-sm font-medium text-[#FBBF24]">Pending change: {label[change.key] ?? change.key} → {value}</span>
        <span className="text-[13px] text-[#FDE68A]/85">
          Loosening waits 10 minutes. {due ? "Due now. It stays open until you cancel it, and anyone can apply it." : `Applies at ${at} · ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")} left.`}
        </span>
      </div>
      {due && <Primary onClick={onExecute} disabled={busy}>Execute</Primary>}
      <Warning onClick={onCancel} disabled={busy}>Cancel change</Warning>
    </div>
  );
}

function Blocklist({ blocked, busy, onBlock, onUnblock }: { blocked: Address[]; busy: boolean; onBlock: (a: Address) => void; onUnblock: (a: Address) => void }) {
  const [addr, setAddr] = useState("");
  return (
    <Card>
      <h2 className="m-0 text-[17px] font-bold">Blocklist</h2>
      <span className="text-[13px] text-ink-2">Never pay these sellers, in any task. Blocking is instant; unblocking waits 10 minutes.</span>
      {blocked.length === 0 && <span className="text-[13px] text-sub">No blocked sellers.</span>}
      {blocked.map((a) => (
        <div key={a} className="flex items-center justify-between gap-2 border-t border-line-3 pt-2 text-[13px]">
          <span>{short(a)}</span>
          <button type="button" disabled={busy} onClick={() => onUnblock(a)} className="cursor-pointer text-xs font-semibold text-teal">Unblock</button>
        </div>
      ))}
      <div className="mt-auto flex gap-2 pt-1">
        <input aria-label="Seller address to block" className={`${input} min-w-0 flex-1`} value={addr} onChange={(e) => setAddr(e.target.value.trim())} placeholder="0x seller address" />
        <Secondary disabled={busy || !isAddress(addr)} onClick={() => onBlock(addr as Address)}>Block</Secondary>
      </div>
    </Card>
  );
}

function DeliveryOperators({ operators, busy, onSet }: { operators: Record<string, Address>; busy: boolean; onSet: (seller: Address, operator: Address) => void }) {
  const [seller, setSeller] = useState("");
  const [operator, setOperator] = useState("");
  return (
    <Card>
      <h2 className="m-0 text-[17px] font-bold">Pay on delivery</h2>
      <span className="text-[13px] text-ink-2">
        The operator holds a payment in escrow until the seller delivers. Set the one you trust for each seller; any other
        is blocked. It can only pay that seller or return the money to you.
      </span>
      {Object.keys(operators).length === 0 && <span className="text-[13px] text-sub">No operators set.</span>}
      {Object.entries(operators).map(([s, op]) => (
        <div key={s} className="flex items-center justify-between gap-2 border-t border-line-3 pt-2 text-[13px]">
          <span>{short(s as Address)} → {short(op)}</span>
          <button type="button" disabled={busy} onClick={() => onSet(s as Address, zeroAddress)} className="cursor-pointer text-xs font-semibold text-teal">Remove</button>
        </div>
      ))}
      <div className="mt-auto flex flex-wrap gap-2 pt-1">
        <input aria-label="Seller address" className={`${input} min-w-0 flex-1 max-sm:basis-full`} value={seller} onChange={(e) => setSeller(e.target.value.trim())} placeholder="0x seller address" />
        <input aria-label="Operator address" className={`${input} min-w-0 flex-1 max-sm:basis-full`} value={operator} onChange={(e) => setOperator(e.target.value.trim())} placeholder="0x operator address" />
        <Secondary disabled={busy || !isAddress(seller) || !isAddress(operator)} onClick={() => onSet(seller as Address, operator as Address)}>Set</Secondary>
      </div>
    </Card>
  );
}

function Agents({ agents, busy, onRotate, onAdd }: { agents: Record<string, Address>; busy: boolean; onRotate: (id: string, key: Address) => void; onAdd: (key: Address) => void }) {
  const [rotating, setRotating] = useState<string | null>(null);
  const [key, setKey] = useState("");
  const [newAgent, setNewAgent] = useState("");
  return (
    <Card>
      <h2 className="m-0 text-[17px] font-bold">Agents</h2>
      <span className="text-[13px] text-ink-2">Public addresses only. Rotating keeps the agent&apos;s tasks and limits. Adding an agent waits 10 minutes.</span>
      {Object.entries(agents).map(([id, addr]) => (
        <div key={id} className="flex flex-wrap items-center justify-between gap-2 border-t border-line-3 pt-2 text-[13px]">
          <span>Agent {id} · {short(addr)}</span>
          {rotating === id ? (
            <span className="flex gap-2">
              <input aria-label="New agent address" className={`${input} w-44`} value={key} onChange={(e) => setKey(e.target.value.trim())} placeholder="0x new address" />
              <button type="button" disabled={busy || !isAddress(key)} onClick={() => { onRotate(id, key as Address); setRotating(null); }} className="cursor-pointer text-xs font-semibold text-teal">Save</button>
            </span>
          ) : (
            <Secondary small onClick={() => { setRotating(id); setKey(""); }}>Rotate</Secondary>
          )}
        </div>
      ))}
      <div className="mt-auto flex gap-2 pt-1">
        <input aria-label="New agent address" className={`${input} min-w-0 flex-1`} value={newAgent} onChange={(e) => setNewAgent(e.target.value.trim())} placeholder="0x agent address" />
        <Secondary disabled={busy || !isAddress(newAgent)} onClick={() => onAdd(newAgent as Address)}>Add agent</Secondary>
      </div>
    </Card>
  );
}

function Withdraw({ free, busy, onWithdraw, onWithdrawAll }: { free: bigint | undefined; busy: boolean; onWithdraw: (a: bigint) => void; onWithdrawAll: () => void }) {
  const [amount, setAmount] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <section
      className="col-span-full flex flex-col justify-between gap-4 rounded-xl border border-[#2C4CFD]/40 p-5 text-white md:flex-row md:items-center"
      style={{
        background: "linear-gradient(125deg, rgba(11, 67, 162, 0.45) 0%, #0B0C10 62%, #07080D 100%)",
      }}
    >
      <div className="flex flex-col gap-1">
        <span className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-[#6F8BFF]">Withdraw</span>
        <span className="text-[15px] font-medium text-white">Money only goes back to your own wallet.</span>
        <span className="text-[13px] text-[#9FC7FF]">Available (not reserved for open payments): {free !== undefined ? fmt(free) : "…"}</span>
      </div>
      <div className="flex flex-col gap-2 md:min-w-[360px]">
        <div className="flex gap-2">
          <input aria-label="Amount to withdraw" className={`${input} min-w-0 flex-1`} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="$ amount" />
          <Primary disabled={busy}
            onClick={() => { try { setProblem(null); onWithdraw(toUnits(amount)); } catch (e) { setProblem(e instanceof Error ? e.message : String(e)); } }}>
            Withdraw
          </Primary>
        </div>
        <Danger className="self-start" disabled={busy} onClick={onWithdrawAll}>
          Withdraw all and freeze
        </Danger>
        <ErrorText error={problem} />
      </div>
    </section>
  );
}
