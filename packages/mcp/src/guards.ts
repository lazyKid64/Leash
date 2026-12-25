// Limits the agent's client keeps on top of the vault's. They stop a confused or prompt-injected agent; someone who
// holds the agent key can skip this client, and only the vault's own rules stop them.
import { appendFileSync } from "node:fs";
import { concat, keccak256, toBytes, toHex, type Address, type Hex } from "viem";
import type { Config } from "./config.js";

export type Guards = ReturnType<typeof createGuards>;

export function createGuards(config: Pick<Config, "taskId" | "repeatMinutes" | "maxPerSeller" | "reasonsFile">, now = Date.now) {
  const lastBought = new Map<string, number>();
  const bought = new Map<string, number>();

  return {
    /** Counts a purchase before it is sent, so two at once can't both pass. Returns why not, or how to undo it. */
    startPurchase(taskId: bigint = config.taskId, seller: Address, resourceHash: Hex): { refused: string } | { undo: () => void } {
      const request = `${taskId}:${resourceHash}`;
      const shop = `${taskId}:${seller.toLowerCase()}`;
      const before = lastBought.get(request);
      const count = bought.get(shop) ?? 0;
      if (before !== undefined && now() - before < config.repeatMinutes * 60_000) {
        return { refused: `This exact request was already paid for in the last ${config.repeatMinutes} minutes. Use that response, or another seller.` };
      }
      if (config.maxPerSeller !== undefined && count >= config.maxPerSeller) {
        return { refused: `The owner allows ${config.maxPerSeller} purchase(s) from this seller for this task, and they are used.` };
      }
      lastBought.set(request, now());
      bought.set(shop, count + 1);
      return {
        undo() {
          if (before === undefined) lastBought.delete(request);
          else lastBought.set(request, before);
          bought.set(shop, (bought.get(shop) ?? 1) - 1);
        },
      };
    },

    /** The reason to publish. With a reasons file, only a salted hash goes onchain and the words stay on this machine. */
    onchainReason(reason: string | undefined, url: string): string | undefined {
      if (!reason || !config.reasonsFile) return reason;
      const salt = toHex(crypto.getRandomValues(new Uint8Array(32)));
      const onchain = `private:${keccak256(concat([salt, toHex(toBytes(reason))]))}`;
      appendFileSync(config.reasonsFile, `${JSON.stringify({ time: new Date(now()).toISOString(), url, reason, salt, onchain })}\n`, { mode: 0o600 });
      return onchain;
    },
  };
}
