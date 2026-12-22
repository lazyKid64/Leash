// Seller probe: fetches a seller URL unpaid and reads its x402 v2 requirements (payTo and price).
import { NextResponse, type NextRequest } from "next/server";
import { decodePaymentRequiredHeader } from "@x402/core/http";
import { deployments, isBlockedHost } from "shared";

const NETWORK = "eip155:84532";

export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get("url");
  let url: URL;
  try {
    url = new URL(raw ?? "");
    if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error();
  } catch {
    return NextResponse.json({ error: "Give a full http(s) URL." }, { status: 400 });
  }
  if (isBlockedHost(url.hostname, process.env.NODE_ENV !== "production")) {
    return NextResponse.json({ error: "Host is blocked by SSRF policy." }, { status: 403 });
  }

  let res: Response;
  try {
    res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(8_000), cache: "no-store" });
  } catch {
    return NextResponse.json({ error: `Could not reach ${url.origin}.` }, { status: 502 });
  }
  if (res.status !== 402) {
    return NextResponse.json({ error: `The seller answered ${res.status}, not 402, so there is no price to read.` }, { status: 422 });
  }
  const header = res.headers.get("PAYMENT-REQUIRED");
  if (!header) return NextResponse.json({ error: "402 without x402 v2 payment requirements." }, { status: 422 });

  try {
    const required = decodePaymentRequiredHeader(header);
    const usdc = deployments.baseSepolia.usdc.toLowerCase();
    const option = required.accepts.find(
      (a) => a.scheme === "exact" && a.network === NETWORK && a.asset.toLowerCase() === usdc,
    );
    if (!option) return NextResponse.json({ error: "No exact USDC payment on Base Sepolia offered." }, { status: 422 });
    let kyt: { confirmedDisputes: number; autoBlocks: number; vaultBlocks: number; riskScore: number; riskLevel: string } | null = null;
    const indexer = process.env.LEASH_INDEXER_URL || process.env.NEXT_PUBLIC_INDEXER_URL;
    if (indexer) {
      try {
        const kytUrl = new URL("/kyt/seller", indexer);
        kytUrl.searchParams.set("seller", option.payTo);
        const vault = req.nextUrl.searchParams.get("vault");
        if (vault) kytUrl.searchParams.set("vault", vault);
        const dRes = await fetch(kytUrl, {
          signal: AbortSignal.timeout(2_000),
          cache: "no-store",
        });
        if (dRes.ok) {
          kyt = (await dRes.json()) as {
            confirmedDisputes: number;
            autoBlocks: number;
            vaultBlocks: number;
            riskScore: number;
            riskLevel: string;
          };
        }
      } catch {
        // Indexer is optional during probing.
      }
    }
    return NextResponse.json({
      origin: url.origin,
      payTo: option.payTo,
      amount: option.amount,
      description: required.resource?.description ?? null,
      kyt,
    });
  } catch {
    return NextResponse.json({ error: "Could not parse the seller's x402 requirements." }, { status: 422 });
  }
}
