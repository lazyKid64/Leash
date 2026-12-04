// Shared x402 v2 setup for the test sellers: exact scheme, Base Sepolia, USDC, via the facilitator in .env.
import { NextResponse, type NextRequest } from "next/server";
import { withX402, x402ResourceServer } from "@x402/next";
import { HTTPFacilitatorClient } from "@x402/core/server";
import { ExactEvmScheme } from "@x402/evm/exact/server";
import { isAddress } from "viem";

const facilitatorUrl = process.env.FACILITATOR_URL;
if (!facilitatorUrl) throw new Error("Set FACILITATOR_URL in .env");

const server = new x402ResourceServer(new HTTPFacilitatorClient({ url: facilitatorUrl })).register(
  "eip155:84532",
  new ExactEvmScheme(),
);

/** A GET route that costs `price` (for example "$0.10"), paid to the address in env var `payToVar`. */
export function paid(price: string, payToVar: string, description: string, body: () => unknown) {
  const payTo = process.env[payToVar];
  if (!payTo || !isAddress(payTo)) throw new Error(`Set ${payToVar} in .env to the seller's 0x address`);
  return withX402(
    async (_: NextRequest) => NextResponse.json(body()),
    { accepts: [{ scheme: "exact", price, network: "eip155:84532", payTo }], description },
    server,
  );
}
