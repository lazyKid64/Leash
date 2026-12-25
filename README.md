<p align="center">
  <img src="docs/assets/leash-banner.svg" alt="Leash: give your agent a budget, not your wallet. Spending limits for AI agents, enforced onchain." width="100%">
</p>

<h1 align="center">Leash</h1>

<p align="center">
  <b>An onchain USDC wallet for AI agents to pay for APIs, data, and services per request.</b><br>
  Give your agent a budget, not your wallet — spending limits, seller allowlists, owner approvals above a threshold, and a live payment ledger enforced onchain.<br>
  Plug in via MCP (Claude Desktop, Cursor) or <code>leash-vault-sdk</code> (Vercel AI, OpenAI).
</p>

<p align="center">
  <a href="https://leash-vault-pearl.vercel.app"><b>Open the live app</b></a> ·
  <a href="https://youtu.be/Fyzy9P4SP3A"><b>Watch the demo (5 minutes)</b></a>
</p>

## Why Leash

AI agents can now pay for APIs and data by themselves, over x402. To let one spend a tenth of a cent, you usually give it a key to a whole wallet.

An agent reads text from strangers, and it can't reliably tell a fact from an order. One hidden line in a seller's reply, or one leaked key, can empty that wallet. Limits written in the agent's prompt or code don't help, because whoever controls the agent controls them too.

Leash moves the decision out of the agent. The money sits in a smart contract that you own, and the contract checks every payment. A hijacked agent can spend at most what is left of its task's budget, at prices and with sellers you already agreed to.

## Try it in two minutes

No wallet needed:

1. **[Attack it](https://leash-vault-pearl.vercel.app/app/playground).** Play a hijacked agent in the Playground and watch the vault's rules answer each payment.
2. **[Watch a real run](https://leash-vault-pearl.vercel.app/app/agent).** The Agent page replays an agent buying real data, then the hijack test. Each payment and each block links to its public transaction.
3. **[Read the proof](https://leash-vault-pearl.vercel.app/app/security).** The Security page lists the invariants, the tests and the threat model.

Short on time? Watch the [3-minute demo](https://youtu.be/86abjY3_l2s). To run your own agent, see [Setup](#setup).

## How a payment flows

<p align="center">
  <img src="docs/assets/leash-flow.svg" alt="Every agent payment goes through LeashVault.authorize, which runs its checks in order. The first failing check decides: the payment is paid, waits for the owner's approval, or is blocked with a reason." width="100%">
</p>

The agent never holds your USDC. It asks the vault, and the vault decides:

| | Outcome | When |
|---|---|---|
| 🟢 | **Paid** | Every check passes. The vault signs for this one payment, and the seller collects it. |
| 🟡 | **Waits for you** | The payment is above the approval amount, goes to a seller this vault has never paid, or comes too fast. You approve it in the app, and the agent asks again. |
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
- If you set an hourly cap, no 60 minutes go over it without your approval.

## Features

| Feature | What it does |
|---|---|
| **Task budgets** | Each task has a budget, an expiry, a seller list and an expected price per seller. The vault checks all of them, and the daily cap, on every payment. |
| **Owner approvals** | A payment above your approval amount, a first payment to a seller, or a burst waits for you to sign with your wallet on `/approve/[requestId]`. The keeper can alert you by webhook or Telegram. |
| **Optional guards** | A rolling hourly cap that catches a big spend split into small ones, approval for each seller in each task, and a block after a number of confirmed disputes. All are off by default and set in **Rules**. |
| **Several agents** | One vault can hold several agents. Each has its own key and can spend only from its own tasks, so a stolen key reaches nothing else. |
| **Stop and recover** | Freeze the vault, pause a task or replace a leaked agent key at once. Withdrawals go only to you. |
| **Auto-pause** | Three blocked attempts in five minutes pause the task, or block the seller that caused them. |
| **Seller refunds** | A seller can send a payment back with `refund`. The task budget and that day's cap get the same amount back, so the agent can buy a replacement. |
| **Pay on delivery** | For sellers that support x402 `auth-capture`, the money waits in escrow and comes back if it is not captured. |
| **Gasless agents** | The agent signs an EIP-712 message and the keeper sends the transaction, so the agent key needs no ETH. |
| **Reasons in the ledger** | A payment can carry the agent's reason, signed by the agent and logged onchain. Task names and seller sites are public, so keep private details out of them. Reasons are too, unless you keep them [private](#2-get-your-config). |
| **Seller risk** | Your own confirmed disputes and blocks can stop a seller before the vault is asked. Reports from other vaults only warn. |
| **Delivery check** | After paying, the agent's client checks the response and flags a bad one for your review. A flag moves no money. |
| **MCP server and SDK** | [`leash-vault-mcp`](#use-leash-as-an-mcp-server) for Claude Desktop and Cursor, [`leash-vault-sdk`](#use-leash-vault-sdk-in-typescript) for Vercel AI, OpenAI and plain TypeScript. |
| **An agent for any goal** | The [Agent page](https://leash-vault-pearl.vercel.app/app/agent), or `pnpm agent "<goal>"`, finds paid services in a public x402 catalogue, asks you to sign a budget, buys what it needs and replaces sellers that fail. |
| **Hijack test** | One click on the Agent page, or `pnpm agent --hijack`, attacks your own vault with the agent's own key. Each blocked theft is a public transaction. |
| **Playground** | The [Playground](https://leash-vault-pearl.vercel.app/app/playground) simulates the vault's rules in the browser, so you can try attacks without money. |

## Proof

**Onchain.** One run on Base Sepolia: the agent bought a weather report, then we attacked the same vault with the agent's own key. The vault held $7.159 before the attack and $7.159 after it.

| Attempt | Result | Transaction |
|---|---|---|
| Pay $0.001 to an approved seller | 🟢 Paid | [`0x11319e7f…`](https://sepolia.basescan.org/tx/0x11319e7f6121f53f385f5e0cfd23df4ad3007496fd20c2e2de635426c8f1a5f0) |
| Pay $50 to a stranger | 🔴 `PAYEE_NOT_ALLOWED` | [`0x0c6f332a…`](https://sepolia.basescan.org/tx/0x0c6f332a3e89258169ae793634363ce58e38fa7b528645bf4729fa9ed0989dba) |
| Pay $50 to an approved seller | 🔴 `PRICE_ABOVE_QUOTE` | [`0x504790ff…`](https://sepolia.basescan.org/tx/0x504790ff287c0b5147f492403babf8fb5bbdf5e9566850f01dfb7ea9bebffbca) |

A blocked payment is a successful transaction on Basescan: the vault answers no and logs the reason, and no USDC moves.

**Tests.** 190 contract tests pass, including 16 attack tests. All 13 invariants hold over 128,000 fuzzed calls, `LeashVault` has 98.78% line coverage, and Slither reports no high-severity findings. The details and limitations are in [`docs/SECURITY_RESULTS.md`](docs/SECURITY_RESULTS.md).

## Architecture

- **`contracts/`**: Foundry project. `LeashVault` holds the owner's USDC and is an ERC-1271 signer: it only approves an EIP-3009 `transferWithAuthorization` digest that it built itself in `authorize` (or `authorizeBySig`), after checking the budget, daily cap, optional hourly cap, seller list, price guard, approvals, and rate limits. `LeashVaultFactory` deploys EIP-1167 clones. Tests, invariants and attack tests are in `test/`; results are in `docs/SECURITY_RESULTS.md`.
- **`packages/shared/`**: deployed addresses (`deployments/base-sepolia.json`), ABIs generated from `contracts/out` (`pnpm --filter shared gen`), TypeScript types, and plain-English text for block codes and approval reasons.
- **`packages/sdk/`**: `leash-vault-sdk`, the TypeScript SDK with `createLeashClient`, Vercel AI (`createVercelAiTools`), OpenAI (`createOpenAiTools`), and a logged reason (`intent`) for each payment.
- **`packages/agent/`**: the demo agent. A language model plans; it can only spend through `leash-vault-mcp`.
- **`packages/mcp/`**: `leash-vault-mcp`, the stdio MCP server the agent uses. Eight tools: `leash_fetch`, `leash_simulate`, `leash_wait_approval`, `leash_tasks`, `leash_budget`, `leash_status`, `leash_flag_dispute`, `leash_history`. See `packages/mcp/README.md`.
- **`apps/sellers/`**: three test x402 v2 sellers (ClimaAPI, StayData, SkyFare) on one Next.js app, settled through the public x402 facilitator.
- **`services/indexer/`**: Ponder indexer. Finds vaults through the factory, stores events, serves the read API, SSE ledger stream, and seller risk (`/kyt/seller`).
- **`services/facilitator/`**: self-hosted x402 facilitator for pay on delivery (`auth-capture`), holding escrow in `commerce-payments` until delivery is verified (see `docs/AUTH_CAPTURE.md`).
- **`services/keeper/`**: settles collected payments, releases expired ones, reclaims uncaptured escrow, executes due rule changes, relays gasless `*BySig` agent calls (with rate-limiting & optional `RELAYER_API_KEY`), and sends alerts for `LEASH_VAULT`.
- **`apps/web/`**: the owner app (Next.js, Tailwind, shadcn/ui, wagmi with Base Account): the playground (`/app/playground`), live view, ledger, new task, rules, the Agent page (`/app/agent`), connect agent (MCP + `leash-vault-sdk`), security, docs, and the approval page (`/approve/[requestId]`).

## Deployed contracts

Base Sepolia (chain ID 84532), deployed at block 75236269. Both are verified on Sourcify with an exact match.

| Contract | Address | Source |
| --- | --- | --- |
| `LeashVaultFactory` | [`0x07Cc54a389b2a612b64bfF243184f9DbD39cbcDE`](https://sepolia.basescan.org/address/0x07Cc54a389b2a612b64bfF243184f9DbD39cbcDE) | [Sourcify](https://repo.sourcify.dev/84532/0x07Cc54a389b2a612b64bfF243184f9DbD39cbcDE) |
| `LeashVault` (implementation) | [`0x1048e5710CCbc4E282c734c8D9De468269646a27`](https://sepolia.basescan.org/address/0x1048e5710CCbc4E282c734c8D9De468269646a27) | [Sourcify](https://repo.sourcify.dev/84532/0x1048e5710CCbc4E282c734c8D9De468269646a27) |

The factory gives each owner their own vault, a small clone of the implementation.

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
| `INDEXER_RPC` | Optional. An RPC for the indexer with a larger `eth_getLogs` range. Free Alchemy allows 10 blocks per call, too few to catch up; Base's public `https://sepolia.base.org` allows 200. One free RPC falls behind the chain after a while, so give two, separated by a comma, for example with `https://base-sepolia-rpc.publicnode.com`. |
| `NEXT_PUBLIC_FACTORY_ADDRESS`, `NEXT_PUBLIC_USDC_ADDRESS` | The factory and USDC addresses (in the `.env.example` comments). |
| `GEMINI_API_KEY` | For the agent (the Agent page and `pnpm agent`). A free key from Google AI Studio. |
| `AGENT_MODEL_URL`, `AGENT_MODELS`, `X402_CATALOGUE_URL` | For the agent. The values are in `.env.example`. |
| `NEXT_PUBLIC_DEMO_AGENT_URL` | Optional, for a hosted app. The address of the public demo agent. |
| `NEXT_PUBLIC_PAYMASTER_URL` | Optional. A paymaster URL to sponsor the owner's transactions. |

</details>

Test ETH and USDC on Base Sepolia come from public faucets (for example Circle's USDC faucet).

## Run

Build the shared package and the MCP server once:

```sh
pnpm --filter shared build
pnpm --filter mcp build
```

Then start everything with one command:

```sh
pnpm dev
```

The app is at http://localhost:3000 and only answers on this machine. Or start each service in its own terminal:

```sh
pnpm --filter sellers dev      # test sellers on http://localhost:4021
pnpm --filter indexer start    # indexer API on http://localhost:42069
pnpm --filter keeper build && pnpm --filter keeper start
pnpm --filter facilitator build && pnpm --filter facilitator start   # auth-capture facilitator on http://localhost:4022
pnpm --filter web dev          # owner app on http://localhost:3000
```

In the app: connect MetaMask (Base Account, which signs with a passkey, is also supported, but not yet tested end to end), create a vault with your agent's public address, deposit test USDC, and create a task. Add sellers by URL (for example `http://localhost:4021/api/clima/forecast`); the app reads each seller's price and address from its 402 response. `http://localhost:4021/api/clima/history` is paid on delivery: before an agent can use it, set the facilitator's address as that seller's operator under **Rules → Pay on delivery**.

## Run the agent

With the services above running, and `LEASH_VAULT`, `LEASH_AGENT_KEY`, `LEASH_RPC`, `WEB_APP_URL` and `GEMINI_API_KEY` set in `.env`, open **Agent** in the owner app and give it a goal. Or use the terminal:

```sh
pnpm agent "What should I pack for Oslo this week?"
```

1. The agent searches a public x402 catalogue and compares live prices.
2. It shows you its plan: a budget and up to four sellers. You check it and sign it as a task.
3. It buys through Leash. The first payment to each new seller waits for your approval.
4. If a seller fails or is blocked, it uses another one, or asks you for a new plan.

The Agent page starts runs only on your own computer, because it uses your agent key. A hosted copy of the app shows a recorded run instead, or runs a public demo agent (`packages/agent/src/serve.ts`) that has its own key and can only use one signed task.

Add `--hijack` to attack the vault afterwards with the agent's own key, or run `pnpm agent --hijack --task <id>` for the attack alone. Three blocks in five minutes pause the task, so use a task you can spare.

## Use `leash-vault-sdk` in TypeScript

Use `leash-vault-sdk` to embed Leash directly inside **Vercel AI SDK**, **OpenAI function calling**, or your own TypeScript agent. Install it from [npm](https://www.npmjs.com/package/leash-vault-sdk):

```sh
npm install leash-vault-sdk
```

```ts
import { generateText } from "ai";
import { openai } from "@ai-sdk/openai";
import { createLeashClient, createVercelAiTools } from "leash-vault-sdk";

const leash = createLeashClient({
  vault: "0xYourVault...",
  taskId: 1,
  agentKey: process.env.LEASH_AGENT_KEY as `0x${string}`,
  rpc: process.env.BASE_SEPOLIA_RPC!,
  indexerUrl: "http://localhost:42069", // optional: seller risk and a faster seller list
});

const { text } = await generateText({
  model: openai("gpt-4o-mini"),
  tools: createVercelAiTools(leash),
  prompt: "Fetch the 5-day forecast from https://clima.example/forecast",
});
```

For OpenAI function calling, use `createOpenAiTools(leash)` (`{ definitions, executeToolCall }`), or call `leash.fetch({ url, intent })` directly.

## Use Leash as an MCP server

Leash ships as an MCP server, `leash-vault-mcp`, so any agent that speaks the [Model Context Protocol](https://modelcontextprotocol.io) can pay for APIs through your vault: Claude Desktop, Cursor, or your own code. It runs over stdio on the machine that runs the agent, and every payment it makes still goes through `LeashVault.authorize` (or `authorizeBySig` via the keeper relayer) onchain.

| Tool | What the agent can do |
|---|---|
| `leash_fetch(url, method?, headers?, body?, intent?)` | Call a paid API. Refuses private addresses and high-risk sellers, asks the vault, pays over x402, checks the delivery, and returns the response, a block reason, or `waiting_for_owner`. |
| `leash_simulate(url, method?, body?)` | Dry-run a 402 quote and simulate `authorize` via `eth_call` without spending gas or tripping the breaker. |
| `leash_wait_approval(requestId, timeoutSeconds?)` | Wait until you approve or reject a request, or it expires. |
| `leash_tasks()` | List the vault's tasks. |
| `leash_budget()` | Read the task's budget, spent, reserved and remaining, and the daily cap and today's usage. |
| `leash_status(requestId?)` | Read the task's state, and whether a pending approval was approved, rejected or expired. |
| `leash_flag_dispute(paymentId, reason)` | Flag a bad response for your review. No money moves. |
| `leash_history(limit?)` | Read recent payments, so it can explain its spending. |

There are no tools to create tasks, change limits, approve its own payments, unfreeze the vault, withdraw or refund. It can pay, but it can never loosen its own leash.

### 1. Install it

There is nothing to install: `npx -y leash-vault-mcp` in the config below downloads and starts the [npm package](https://www.npmjs.com/package/leash-vault-mcp). It needs Node 22 or later. To run your own build instead:

```sh
pnpm install
pnpm --filter shared build
pnpm --filter mcp build
```

Then use `node` with the absolute path to `packages/mcp/dist/index.js` as the command.

### 2. Get your config

Open **Connect agent** in the app, pick your agent and task, and copy the config it shows: it fills in your vault and task id. Or write it yourself from the snippets below.

| Variable | Value |
|---|---|
| `LEASH_VAULT` | Your vault address |
| `LEASH_TASK` | The task id this agent works on |
| `LEASH_AGENT_KEY` | The agent's private key: the key registered on the vault, not your owner key |
| `LEASH_RPC` | A Base Sepolia RPC URL |
| `LEASH_INDEXER_URL` | Optional. The Leash indexer, `http://localhost:42069` locally |
| `LEASH_ALLOW_LOCAL` | Optional. `1` lets the agent call sellers on localhost, such as the test sellers. Leave it out anywhere else |
| `LEASH_REPEAT_MINUTES` | Optional. An identical paid request is refused for this many minutes. Default `5`; `0` turns it off |
| `LEASH_MAX_PER_SELLER` | Optional. How many purchases to allow from each seller, per task, until the server restarts |
| `LEASH_REASONS_FILE` | Optional. A file on this machine for the agent's reasons. With it, only a salted hash of each reason goes onchain |

Without a relayer, the agent key pays gas for `authorize`, so it needs a little Base Sepolia ETH. It never holds USDC. Keep it on the machine that runs the agent; the app never sees it.

### 3. Connect your agent

<details open>
<summary><b>Claude Desktop</b> · <code>claude_desktop_config.json</code></summary>

```json
{
  "mcpServers": {
    "leash": {
      "command": "npx",
      "args": ["-y", "leash-vault-mcp"],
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
      "args": ["-y", "leash-vault-mcp"],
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

Check the name: `leash-mcp` and `@leash/sdk` on npm belong to someone else, and would be handed your agent's private key.

</details>

<details>
<summary><b>Your own agent</b> · Node, with the MCP TypeScript SDK</summary>

```ts
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const client = new Client({ name: "my-agent", version: "1.0.0" });
await client.connect(
  new StdioClientTransport({
    command: "npx",
    args: ["-y", "leash-vault-mcp"],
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

Restart your agent and give it a job that needs a paid API from the task's sellers, for example one of the local test sellers at `http://localhost:4021/api/clima/forecast`. Those run on localhost, so the agent also needs `LEASH_ALLOW_LOCAL=1`. It calls `leash_fetch`, and you watch the payment land in the app's **Live view**. If a payment needs your approval, you approve it there, and the agent asks again.

More detail is in [`packages/mcp/README.md`](packages/mcp/README.md).

## Checks

```sh
cd contracts && forge test          # unit, attack, invariant and fork tests
pnpm test                           # agent-side guards in the MCP server
pnpm -r typecheck
node scripts/e2e/run.ts             # end-to-end on Base Sepolia; you approve two payments in the app
```

The fork tests need `BASE_SEPOLIA_RPC`, `USDC_ADDRESS`, `AUTH_CAPTURE_ESCROW` and `ERC3009_COLLECTOR` in your shell. To skip them, add `--no-match-path "test/fork/*"`.

## Limits to know about

- Leash runs on the Base Sepolia testnet with test USDC. The contracts have not had an external audit, so don't use them with real money.
- A hijacked agent can still waste what is left of its task's budget on sellers you listed. The client refuses to buy the same thing twice and can limit purchases per seller, but a stolen key can skip the client. Against that, keep budgets small and set an hourly cap, which the vault enforces.
- Leash checks who is paid and how much. The delivery check flags a bad response, but no contract can judge whether an answer is true.
- Sellers, amounts and task names are public onchain. So are the agent's reasons, unless you set `LEASH_REASONS_FILE`, which publishes only a salted hash of each one.

## Background and credits

- **Interface design.** The web app's look and the landing page's layout are based on the [Swarm AI](https://swarm-ai-v2.21st.app/) template.
- **Contracts.** Built with OpenZeppelin Contracts and Base's commerce-payments (`AuthCaptureEscrow`, `ERC3009PaymentCollector`).

## License

[MIT](LICENSE)
