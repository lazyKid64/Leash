const MAX_BYTES = 5_000_000;

/** How long to wait for a seller. A paid answer takes longer, because the seller settles the payment first. */
export const SELLER_TIMEOUT_MS = { unpaid: 20_000, paid: 60_000 };

/**
 * Fetches a seller's URL and reads its answer, without following redirects. Sellers are strangers, so one that
 * never finishes, or sends more than 5 MB, is cut off with an error.
 */
export async function fetchSeller(url: URL, init: RequestInit, timeoutMs: number): Promise<{ res: Response; text: string }> {
  const res = await fetch(url, { ...init, redirect: "manual", signal: AbortSignal.timeout(timeoutMs) });
  if (!res.body) return { res, text: "" };
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  let size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return { res, text: text + decoder.decode() };
    size += value.byteLength;
    if (size > MAX_BYTES) {
      await reader.cancel();
      throw new Error("the answer is larger than 5 MB");
    }
    text += decoder.decode(value, { stream: true });
  }
}
