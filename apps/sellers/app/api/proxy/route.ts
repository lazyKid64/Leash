import { NextResponse } from "next/server";
import { paidAsync } from "../../../lib/paid";

const DEFAULT_UPSTREAM =
  "https://api.open-meteo.com/v1/forecast?latitude=38.72&longitude=-9.14&current_weather=true";

/**
 * Drop-in x402 paywall proxy: wraps any standard Web2 REST API behind a $0.05 USDC
 * per-request payment on Base Sepolia so Leash agents can pay without holding API keys.
 */
export const GET = paidAsync(
  "$0.05",
  "SELLER_CLIMA_PAYTO",
  "x402 Web2 API Proxy (per-request metered access)",
  async () => {
    const upstream = process.env.PROXY_UPSTREAM_URL || DEFAULT_UPSTREAM;
    const headers: Record<string, string> = { accept: "application/json" };
    if (process.env.PROXY_UPSTREAM_API_KEY) {
      headers.authorization = `Bearer ${process.env.PROXY_UPSTREAM_API_KEY}`;
    }
    try {
      const res = await fetch(upstream, {
        headers,
        redirect: "manual",
        signal: AbortSignal.timeout(6_000),
        cache: "no-store",
      });
      if (res.status >= 300 && res.status < 400) {
        return NextResponse.json({ error: "Upstream redirect blocked" }, { status: 502 });
      }
      if (!res.ok) {
        return NextResponse.json({ error: `Upstream returned HTTP ${res.status}` }, { status: 502 });
      }
      const data = await res.json();
      return NextResponse.json({
        proxied: true,
        upstream: new URL(upstream).origin,
        data,
      });
    } catch {
      return NextResponse.json({ error: "Upstream Web2 API unreachable" }, { status: 502 });
    }
  },
);
