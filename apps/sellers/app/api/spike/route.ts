// Throwaway spike route: $0.01 USDC on Base Sepolia, paid to the deployer address.
import { NextResponse, type NextRequest } from "next/server";
import { withX402, x402ResourceServer } from "@x402/next";
import { HTTPFacilitatorClient } from "@x402/core/server";
import { ExactEvmScheme } from "@x402/evm/exact/server";
import { privateKeyToAccount } from "viem/accounts";
import type { Hex } from "viem";

const facilitatorUrl = process.env.FACILITATOR_URL;
const deployerKey = process.env.DEPLOYER_PRIVATE_KEY as Hex | undefined;
if (!facilitatorUrl || !deployerKey) throw new Error("Set FACILITATOR_URL and DEPLOYER_PRIVATE_KEY in .env");

const server = new x402ResourceServer(new HTTPFacilitatorClient({ url: facilitatorUrl })).register(
  "eip155:84532",
  new ExactEvmScheme(),
);

const handler = async (_: NextRequest) => NextResponse.json({ ok: true, source: "spike" });

export const GET = withX402(
  handler,
  {
    accepts: [
      {
        scheme: "exact",
        price: "$0.01",
        network: "eip155:84532",
        payTo: privateKeyToAccount(deployerKey).address,
      },
    ],
    description: "Leash spike",
  },
  server,
);
