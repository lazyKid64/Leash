<p align="center">
  <img src="docs/assets/leash-banner.svg" alt="Leash: give your agent a budget, not your wallet. Spending limits for AI agents, enforced onchain." width="100%">
</p>

<h1 align="center">Leash</h1>

<p align="center">
  <b>An onchain USDC wallet for AI agents to pay for APIs, data, and services per request.</b><br>
  Give your agent a budget, not your wallet — spending limits, seller allowlists, threshold passkey approvals, and a live payment ledger enforced onchain.<br>
  Plug in via <a href="#use-leash-as-an-mcp-server">MCP</a> (Claude Desktop, Cursor) or <a href="#use-leashsdk-in-typescript"><code>@leash/sdk</code></a> (Vercel AI, OpenAI).
</p>

<p align="center">
  <a href="#how-a-payment-flows">How it works</a> ·
  <a href="#features">Features</a> ·
  <a href="#what-the-vault-guarantees">Guarantees</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#use-leashsdk-in-typescript">SDK</a> ·
  <a href="#use-leash-as-an-mcp-server">MCP server</a> ·
  <a href="#setup">Setup</a>
</p>

## How a payment flows

<p align="center">
  <img src="docs/assets/leash-flow.svg" alt="Every agent payment goes through LeashVault.authorize, which runs its checks in order. The first failing check decides: the payment is paid, waits for the owner's approval, or is blocked with a reason." width="100%">
</p>

The agent never holds your USDC. It asks the vault, and the vault decides:

| | Outcome | When |
|---|---|---|
| 🟢 | **Paid** | Every check passes. The vault signs for this one payment, and the seller collects it. |
| 🟡 | **Waits for you** | The payment is above the approval amount, goes to a seller this vault has never paid, or comes too fast. You approve it from your phone, and the agent asks again. |
| 🔴 | **Blocked** | The vault is frozen or the task is paused, the task has ended, the seller is not on the list, the price is above what you expect, or it would break the budget or the daily cap. The reason is logged, and nothing is paid. |

## What the vault guarantees

These hold no matter what the agent does. They are fuzzed as invariants in `contracts/test`, and the results are in [`docs/SECURITY_RESULTS.md`](docs/SECURITY_RESULTS.md).

- A task never spends more than its budget, and a day never spends more than the daily cap.
- No payment goes to a seller that is not on the task's list or that you blocked.
- No payment is above the seller's expected price plus its tolerance.
- While the vault is frozen or a task is paused, nothing new is paid.
- Only you change the rules. Loosening a rule waits 10 minutes, so you can cancel it.
- An approval is used at most once, and never after it expires.
- USDC leaves the vault only through a payment it approved, or a withdrawal to you.

## Features

| Feature | What it does |
|---|---|
| **Zero-ETH Gasless Agents (`*BySig`)** | Agents sign EIP-712 `Authorize`, `AuthorizeEscrow`, and `FlagDispute` messages offchain while the keeper relays them onchain—**no ETH needed on agent keys**. Includes instant `bumpAgentNonce` cancellation. |
| **Sub-Second `LeashSession` Vouchers** | Open a capped sub-vault clone once and sign offchain ERC-1271 `SessionVoucher` micro-payments in milliseconds; unused USDC sweeps back to the parent vault on close. |
| **AP2 Intent Binding (`intentHash`)** | Every payment can bind a hashed user intent (`intentHash`) onchain and tag human-readable **agent profiles/labels** across the ledger and live view. |
| **Drop-In `@leash/sdk`** | TypeScript SDK (`packages/sdk`) with one-line adapters for **Vercel AI SDK** (`createVercelAiTools`), **OpenAI function calling** (`createOpenAiTools`), `intent` binding, and `LeashSession` vouchers. |
| **Dry-Run Policy Simulator (`leash_simulate`)** | Probes 402 quotes, checks global KYT risk, and runs `eth_call` against the vault so agents can plan budgets without spending gas or tripping the circuit breaker. |
| **Anti-Smurfing & Task Isolation** | Rolling 1-hour spend cap (`setHourlyApprovalCap`) catches split payments below `approvalThreshold`, while `setPerTaskSellerIsolation` scopes first-payment seller escalation per task. |
| **Cross-Vault KYT Risk Score** | Indexer aggregates confirmed disputes, auto-blocks, and vault blocks across all vaults (`/kyt/seller`) and blocks `high`-risk sellers before USDC moves. |
| **Proof-Gated Receipts & SSRF Guard** | `leash_fetch` and `/api/probe` block 3xx redirects and private/metadata IPs, bind `POST` bodies into `resourceHash`, verify HTTP 2xx + JSON delivery, and auto-flag bad responses. |
| **Attack vs Defend Playground (`/app/playground`)** | Interactive exploit lab inside the web app where owners and judges can trigger simulated attacks (prompt injection, overspend, smurfing, price inflation) and watch the vault block them live. |
| **Hardware Passkey I-HITL & Alerts** | Escalated payments wait for a mobile passkey signature on `/approve/[requestId]` with instant keeper webhook / Telegram notifications. |

## About

The owner creates a vault and gives each job a task with a budget, an expiry, a list of sellers and an expected price per seller. The agent pays x402 sellers through the Leash MCP server, but every payment goes through `LeashVault.authorize`, which checks the task's rules onchain. Small payments to listed sellers go through. Anything that breaks a rule is blocked, with the reason logged. Payments over the approval amount, first payments to a seller, and bursts wait for the owner to approve them from their phone. Runs on Base Sepolia with test USDC.

## Architecture

- **`contracts/`**: Foundry project. `LeashVault` holds the owner's USDC and is an ERC-1271 signer: it only approves an EIP-3009 `transferWithAuthorization` digest that it built itself in `authorize` (or `authorizeBySig`), after checking the budget, daily cap, hourly smurfing cap, seller list, price guard, approvals, and rate limits. `LeashSession` supports sub-second offchain ERC-1271 `SessionVoucher` micro-payments from a capped sub-vault clone (swept back on close). `LeashVaultFactory` deploys EIP-1167 clones. Tests, invariants and attack tests are in `test/`; results are in `docs/SECURITY_RESULTS.md`.
- **`packages/shared/`**: deployed addresses (`deployments/base-sepolia.json`), ABIs generated from `contracts/out` (`pnpm --filter shared gen`), TypeScript types, and plain-English text for block codes and approval reasons.
- **`packages/sdk/`**: `@leash/sdk`, the TypeScript SDK with `createLeashClient`, Vercel AI (`createVercelAiTools`), OpenAI (`createOpenAiTools`), `intent` binding, `LeashSession` voucher signing, and KYT helpers.
- **`packages/mcp/`**: `leash-mcp`, the stdio MCP server the agent uses. Six tools: `leash_fetch`, `leash_simulate`, `leash_budget`, `leash_status`, `leash_flag_dispute`, `leash_history`. See `packages/mcp/README.md`.
- **`apps/sellers/`**: three test x402 v2 sellers (ClimaAPI, StayData, SkyFare) on one Next.js app, settled through the public x402 facilitator.
- **`services/indexer/`**: Ponder indexer. Finds vaults through the factory, stores events, serves the read API, SSE ledger stream, and global cross-vault `/kyt/seller` risk scores.
- **`services/facilitator/`**: self-hosted x402 facilitator for pay on delivery (`auth-capture`), holding escrow in `commerce-payments` until delivery is verified (see `docs/AUTH_CAPTURE.md`).
- **`services/keeper/`**: settles collected payments, releases expired ones, reclaims uncaptured escrow, executes due rule changes, relays gasless `*BySig` agent calls (with rate-limiting & optional `RELAYER_API_KEY`), and pushes approval alerts.
- **`apps/web/`**: the owner app (Next.js, Tailwind, shadcn/ui, wagmi with Base Account): interactive command hero, **Attack vs Defend Playground** (`/app/playground`), live view, ledger (with `intentHash` & agent labels), new task, rules, connect agent (MCP + `@leash/sdk`), security, docs, and mobile passkey approval (`/approve/[requestId]`).

## Setup

Requirements: Node 22 or later, pnpm, and Foundry (for the contracts).

```sh
pnpm install
cp .env.example .env
```

Fill in `.env`:

<details>
<summary><b>Every <code>.env</code> key and where it comes from</b></summary>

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

</details>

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
pnpm --filter facilitator build && pnpm --filter facilitator start   # auth-capture facilitator on http://localhost:4022
pnpm --filter web dev          # owner app on http://localhost:3000
```

In the app: connect your Base Account (or MetaMask, for testing: a plain key instead of a passkey, and one prompt per transaction), create a vault with your agent's public address, deposit test USDC, and create a task. Add sellers by URL (for example `http://localhost:4021/api/clima/forecast`); the app reads each seller's price and address from its 402 response. `http://localhost:4021/api/clima/history` is paid on delivery: before an agent can use it, set the facilitator's address as that seller's operator under **Rules → Pay on delivery**.

## Use `@leash/sdk` in TypeScript

Use `@leash/sdk` to embed Leash directly inside **Vercel AI SDK**, **OpenAI function calling**, or custom TypeScript agents—with AP2 `intent` binding and sub-second `LeashSession` vouchers:

```ts
import { generateText } from "ai";
import { openai } from "@ai-sdk/openai";
import { createLeashClient, createVercelAiTools } from "@leash/sdk";

const leash = createLeashClient({
  vault: "0xYourVault...",
  taskId: 1,
  agentKey: process.env.LEASH_AGENT_KEY as `0x${string}`,
  rpc: process.env.BASE_SEPOLIA_RPC!,
  indexerUrl: "http://localhost:42069", // optional: KYT & fast lookup
  sessionAddress: "0xYourSession...", // optional: sub-second vouchers
});

const { text } = await generateText({
  model: openai("gpt-4o-mini"),
  tools: createVercelAiTools(leash),
  prompt: "Fetch the 5-day forecast from https://clima.example/forecast",
});
```

For OpenAI function calling, use `createOpenAiTools(leash)` (`{ definitions, executeToolCall }`), or call `leash.fetch({ url, intent })` directly.

## Use Leash as an MCP server

Leash ships as an MCP server, `leash-mcp`, so any agent that speaks the [Model Context Protocol](https://modelcontextprotocol.io) can pay for APIs through your vault: Claude Desktop, Cursor, or your own code. It runs over stdio on the machine that runs the agent, and every payment it makes still goes through `LeashVault.authorize` (or `authorizeBySig` via the keeper relayer) onchain.

| Tool | What the agent can do |
|---|---|
| `leash_fetch(url, method?, headers?, body?, intent?)` | Call a paid API. Checks SSRF & KYT, enforces vault rules or signs a `LeashSession` voucher, pays over x402, verifies JSON delivery, and returns the response, a block reason, or `waiting_for_owner`. |
| `leash_simulate(url, method?, body?)` | Dry-run a 402 quote and simulate `authorize` via `eth_call` + KYT without spending gas or tripping the breaker. |
| `leash_budget()` | Read the task's budget, spent, reserved and remaining, and the daily cap and today's usage. |
| `leash_status(requestId?)` | Read the task's state, and whether a pending approval was approved, rejected or expired. |
| `leash_flag_dispute(paymentId, reason)` | Flag a bad response for your review. No money moves. |
| `leash_history(limit?)` | Read recent payments, so it can explain its spending. |

There are no tools to create tasks, change limits, approve its own payments, unfreeze the vault, withdraw or refund. It can pay, but it can never loosen its own leash.

### 1. Build it

```sh
pnpm install
pnpm --filter shared build
pnpm --filter mcp build
```

### 2. Get your config

Open **Connect agent** in the app, pick your agent and task, and copy the config it shows: it fills in your vault and task id. Or write it yourself from the snippets below.

| Variable | Value |
|---|---|
| `LEASH_VAULT` | Your vault address |
| `LEASH_TASK` | The task id this agent works on |
| `LEASH_AGENT_KEY` | The agent's private key: the key registered on the vault, not your owner key |
| `LEASH_RPC` | A Base Sepolia RPC URL |
| `LEASH_INDEXER_URL` | Optional. The Leash indexer, `http://localhost:42069` locally |

The agent key pays gas for `authorize`, so it needs a little Base Sepolia ETH. It never holds USDC. Keep it on the machine that runs the agent; the app never sees it.

### 3. Connect your agent

<details open>
<summary><b>Claude Desktop</b> · <code>claude_desktop_config.json</code></summary>

```json
{
  "mcpServers": {
    "leash": {
      "command": "node",
      "args": ["/absolute/path/to/Leash/packages/mcp/dist/index.js"],
      "env": {
        "LEASH_VAULT": "0x...",
        "LEASH_TASK": "1",
        "LEASH_AGENT_KEY": "<your agent key>",
        "LEASH_RPC": "<your Base Sepolia RPC URL>",
        "LEASH_INDEXER_URL": "http://localhost:42069"
      }
    }
  }
}
```

</details>

<details>
<summary><b>Cursor</b> · <code>.cursor/mcp.json</code></summary>

```json
{
  "mcpServers": {
    "leash": {
      "command": "npx",
      "args": ["leash-mcp"],
      "env": {
        "LEASH_VAULT": "0x...",
        "LEASH_TASK": "1",
        "LEASH_AGENT_KEY": "<your agent key>",
        "LEASH_RPC": "<your Base Sepolia RPC URL>",
        "LEASH_INDEXER_URL": "http://localhost:42069"
      }
    }
  }
}
```

`npx leash-mcp` works inside this repository after the build above, because the workspace links the `leash-mcp` bin.

</details>

<details>
<summary><b>Your own agent</b> · Node, with the MCP TypeScript SDK</summary>

```ts
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const client = new Client({ name: "my-agent", version: "1.0.0" });
await client.connect(
  new StdioClientTransport({
    command: "node",
    args: ["/absolute/path/to/Leash/packages/mcp/dist/index.js"],
    env: {
      LEASH_VAULT: "0x...",
      LEASH_TASK: "1",
      LEASH_AGENT_KEY: "<your agent key>",
      LEASH_RPC: "<your Base Sepolia RPC URL>",
      LEASH_INDEXER_URL: "http://localhost:42069",
    },
  }),
);

const result = await client.callTool({
  name: "leash_fetch",
  arguments: { url: "https://seller.example/api/paid-route" },
});
```

</details>

### 4. Ask it to pay for something

Restart your agent and give it a job that needs a paid API from the task's sellers, for example one of the local test sellers at `http://localhost:4021/api/clima/forecast`. It calls `leash_fetch`, and you watch the payment land in the app's **Live view**. If a payment needs your approval, you approve it there or from your phone, and the agent asks again.

More detail is in [`packages/mcp/README.md`](packages/mcp/README.md).

## Checks

```sh
cd contracts && forge test          # 190 unit, invariant, attack & (with BASE_SEPOLIA_RPC) fork tests
pnpm test                           # 10 offchain MCP security tests (SSRF, redirects, KYT, delivery receipts)
pnpm -r typecheck
node scripts/e2e/run.ts             # end-to-end on Base Sepolia; you approve two payments on your phone
```

## License

[MIT](LICENSE)
