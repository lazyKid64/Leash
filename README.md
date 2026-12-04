# Leash

Spending limits for AI agents, enforced onchain. Give your agent a budget, not your wallet.

The owner creates a vault and gives each job a task with a budget, an expiry, a list of sellers and an expected price per seller. The agent pays x402 sellers through the Leash MCP server, but every payment goes through `LeashVault.authorize`, which checks the task's rules onchain. Small payments to listed sellers go through. Anything that breaks a rule is blocked, with the reason logged. Payments over the approval amount, first payments to a seller, and bursts wait for the owner to approve them from their phone. Runs on Base Sepolia with test USDC.

## Architecture

- **`contracts/`**: Foundry project. `LeashVault` holds the owner's USDC and is an ERC-1271 signer: it only approves an EIP-3009 `transferWithAuthorization` digest that it built itself in `authorize`, after checking the budget, daily cap, seller list, price guard, approvals and rate limits. `LeashVaultFactory` deploys one EIP-1167 clone per owner. Tests, invariants and attack tests are in `test/`; results are in `docs/SECURITY_RESULTS.md`.
- **`packages/shared/`**: the deployed addresses (`deployments/base-sepolia.json`), the ABIs generated from `contracts/out` (`pnpm --filter shared gen`), TypeScript types, and the plain-English text for block codes and approval reasons.
- **`packages/mcp/`**: `leash-mcp`, the stdio MCP server the agent uses. Five tools: `leash_fetch`, `leash_budget`, `leash_status`, `leash_flag_dispute`, `leash_history`. See `packages/mcp/README.md`.
- **`apps/sellers/`**: three test x402 v2 sellers (ClimaAPI, StayData, SkyFare) on one Next.js app, settled through the public x402 facilitator.
- **`services/indexer/`**: Ponder indexer. Finds vaults through the factory, stores every event, and serves a small read API plus a server-sent-events ledger stream for the app.
- **`services/keeper/`**: every 30 seconds, settles payments the seller has collected, releases expired ones, and executes due rule changes. Anyone can make these calls; the keeper just saves you the clicks.
- **`apps/web/`**: the owner app (Next.js, Tailwind, shadcn/ui, wagmi with Base Account): onboarding, live view, ledger, new task, rules, connect agent, security, and the mobile approval page.

## Setup

Requirements: Node 22 or later, pnpm, and Foundry (for the contracts).

```sh
pnpm install
cp .env.example .env
```

Fill in `.env`:

| Key | Where it comes from |
|---|---|
| `BASE_SEPOLIA_RPC` | A Base Sepolia RPC URL from your provider (Alchemy, Infura, ...). |
| `USDC_ADDRESS` | Circle USDC on Base Sepolia (in the `.env.example` comment). |
| `FACILITATOR_URL` | The x402 facilitator (in the `.env.example` comment; see `docs/SPIKE.md`). |
| `DEPLOYER_PRIVATE_KEY` | Only to redeploy the contracts. Already deployed; see `packages/shared/deployments`. |
| `BASESCAN_API_KEY` | Only to verify the contracts on Basescan. |
| `SELLER_CLIMA_PAYTO`, `SELLER_STAY_PAYTO`, `SELLER_SKY_PAYTO` | Three different addresses you control, one per test seller. |
| `KEEPER_KEY` | A key with a little Base Sepolia ETH for gas. It never holds USDC. |
| `LEASH_VAULT`, `LEASH_TASK`, `LEASH_AGENT_KEY`, `LEASH_RPC` | For the MCP server and the e2e script: your vault, a task id, your agent's private key, and an RPC URL. |
| `LEASH_INDEXER_URL`, `NEXT_PUBLIC_INDEXER_URL` | The indexer, `http://localhost:42069` locally. |
| `INDEXER_RPC` | Optional. An RPC for the indexer with a larger `eth_getLogs` range. Free Alchemy allows 10 blocks per call, too few to catch up; Base's public `https://sepolia.base.org` allows 200. |
| `NEXT_PUBLIC_FACTORY_ADDRESS`, `NEXT_PUBLIC_USDC_ADDRESS` | The factory and USDC addresses (in the `.env.example` comments). |
| `NEXT_PUBLIC_PAYMASTER_URL` | Optional. A paymaster URL to sponsor the owner's transactions. |

Test ETH and USDC on Base Sepolia come from public faucets (for example Circle's USDC faucet).

## Run

Build the shared package and the MCP server once:

```sh
pnpm --filter shared build
pnpm --filter mcp build
```

Then start each service in its own terminal:

```sh
pnpm --filter sellers dev      # test sellers on http://localhost:4021
pnpm --filter indexer start    # indexer API on http://localhost:42069
pnpm --filter keeper build && pnpm --filter keeper start
pnpm --filter web dev          # owner app on http://localhost:3000
```

In the app: connect your Base Account (or MetaMask, for testing: a plain key instead of a passkey, and one prompt per transaction), create a vault with your agent's public address, deposit test USDC, and create a task. Add sellers by URL (for example `http://localhost:4021/api/clima/forecast`); the app reads each seller's price and address from its 402 response.

## Connect an agent

Open **Connect agent** in the app, pick your agent and task, and paste the config it shows (Claude Desktop, Cursor or Node). Replace `<your agent key>` with the agent's private key on the machine that runs the agent; the app never sees it. Details are in `packages/mcp/README.md`.

## Checks

```sh
cd contracts && forge test          # unit, invariant, attack and (with BASE_SEPOLIA_RPC) fork tests
pnpm -r typecheck
node scripts/e2e/run.ts             # end-to-end on Base Sepolia; you approve two payments on your phone
```
