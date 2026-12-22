// Finds paid services in a public x402 catalogue, and reads each one's live price before the agent sees it.
import { decodePaymentRequiredHeader } from "@x402/core/http";
import { getAddress, type Address } from "viem";
import { deployments, isBlockedHost } from "shared";
import type { Config } from "./config.ts";
import { clean } from "./print.ts";

const NETWORK = "eip155:84532";
const MAX_RESULTS = 8;

/** The local test sellers (apps/sellers), offered only when LEASH_ALLOW_LOCAL=1. */
const TEST_SELLERS = [
  ["http://localhost:4021/api/clima/forecast", "Weather forecast, 3 days"],
  ["http://localhost:4021/api/stays/full", "Hotel list"],
  ["http://localhost:4021/api/fares", "Flight fares"],
] as const;

interface Resource {
  resource: string;
  description?: string;
  accepts?: { network?: string }[];
  extensions?: {
    bazaar?: {
      info?: { input?: { method?: string; queryParams?: Record<string, unknown> } };
      schema?: { properties?: { input?: { properties?: { queryParams?: { properties?: Record<string, { description?: string }> } } } } };
    };
  };
}

export interface Quote {
  origin: string;
  payTo: Address;
  amount: bigint;
}

/** Asks a URL for its price without paying. Undefined when it offers no USDC payment Leash can make. */
export async function quote(rawUrl: string, allowLocal: boolean): Promise<Quote | undefined> {
  try {
    const url = new URL(rawUrl);
    if (!/^https?:$/.test(url.protocol) || isBlockedHost(url.hostname, allowLocal)) return undefined;
    const res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(8_000) });
    const header = res.headers.get("PAYMENT-REQUIRED");
    if (res.status !== 402 || !header) return undefined;
    const option = decodePaymentRequiredHeader(header).accepts.find(
      (a) =>
        a.scheme === "exact" &&
        a.network === NETWORK &&
        a.asset.toLowerCase() === deployments.baseSepolia.usdc.toLowerCase(),
    );
    return option && { origin: url.origin, payTo: getAddress(option.payTo), amount: BigInt(option.amount) };
  } catch {
    return undefined;
  }
}

/**
 * Services matching `query` that quote a price right now, those on the signed plan first. Descriptions are the
 * sellers' own words.
 */
export async function searchSellers(config: Config, query: string, signedOrigins: Set<string>) {
  const url = new URL(config.catalogueUrl);
  url.searchParams.set("query", query);
  url.searchParams.set("network", "base-sepolia");
  const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`the catalogue answered ${res.status}`);
  const { resources = [] } = (await res.json()) as { resources?: Resource[] };

  const found = resources.flatMap((r) => {
    const input = r.extensions?.bazaar?.info?.input;
    const onNetwork = r.accepts?.some((a) => a.network === NETWORK || a.network === "base-sepolia");
    if (!onNetwork || !URL.canParse(r.resource) || (input?.method ?? "GET") !== "GET") return [];
    const example = new URL(r.resource);
    if (/[:{]/.test(decodeURIComponent(example.pathname))) return [];
    for (const [k, v] of Object.entries(input?.queryParams ?? {})) example.searchParams.set(k, String(v));
    const described = r.extensions?.bazaar?.schema?.properties?.input?.properties?.queryParams?.properties ?? {};
    const params = Object.fromEntries(
      Object.entries(described).map(([k, v]) => [k, clean(v.description ?? "").slice(0, 100)]),
    );
    return [{ url: example.href, description: clean(r.description ?? "").slice(0, 300), params }];
  });
  if (config.allowLocal) {
    const words = query.toLowerCase().split(/\W+/).filter((w) => w.length > 3);
    for (const [local, description] of TEST_SELLERS) {
      const text = description.toLowerCase();
      if (words.some((w) => text.includes(w.replace(/s$/, "")))) {
        found.unshift({ url: local, description: `${description} (Leash's own test seller, sample data)`, params: {} });
      }
    }
  }

  const priced = await Promise.all(
    found.map(async (s) => {
      const q = await quote(s.url, config.allowLocal);
      return q ? [{ ...s, priceUsd: Number(q.amount) / 1e6, inSignedPlan: signedOrigins.has(q.origin) }] : [];
    }),
  );
  return priced
    .flat()
    .sort((a, b) => Number(b.inSignedPlan) - Number(a.inSignedPlan))
    .slice(0, MAX_RESULTS);
}
