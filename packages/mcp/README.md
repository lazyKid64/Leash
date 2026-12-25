# leash-vault-mcp

A stdio MCP server that lets an AI agent pay x402 sellers through a Leash vault. Every payment is checked onchain against the task's rules before any money can move.

## Tools

| Tool | What it does |
|---|---|
| `leash_fetch(url, method?, headers?, body?, intent?)` | Fetches a URL on one of the task's sellers. On a 402, asks the vault to authorize the payment, then pays and retries. Returns the seller's response (untrusted data), a block reason, or `waiting_for_owner`. |
| `leash_simulate(url, method?, body?)` | Reads the price and simulates the vault's checks. Sends nothing. |
| `leash_wait_approval(requestId, timeoutSeconds?)` | Waits until the owner approves or rejects a request, or it expires. |
| `leash_tasks()` | Lists the vault's tasks this agent works on. |
| `leash_budget()` | Task budget, spent, reserved and remaining; daily cap and today's usage. |
| `leash_status(requestId?)` | Task state, plus the status of one approval request. |
| `leash_flag_dispute(paymentId, reason)` | Records a dispute flag onchain. No money moves. |
| `leash_history(limit?)` | Recent ledger rows for this task from the indexer. |

There are no tools to create tasks, change limits, approve, unfreeze, withdraw or refund.

## Environment

| Variable | Required | Value |
|---|---|---|
| `LEASH_VAULT` | yes | Your vault address |
| `LEASH_TASK` | yes | The task id this agent works on |
| `LEASH_AGENT_KEY` | yes | The agent's private key (the key registered on the vault, not your owner key) |
| `LEASH_RPC` | yes | A Base Sepolia RPC URL |
| `LEASH_INDEXER_URL` | no | The Leash indexer URL, for `leash_history` and to list the task's sellers (each is still checked onchain). Set it when your RPC limits `eth_getLogs` to a few blocks, as free Alchemy does. |
| `LEASH_RELAYER_URL` | no | The keeper's relayer. With it, the agent key needs no ETH. |
| `LEASH_ALLOW_LOCAL` | no | `1` lets the agent call sellers on localhost and private addresses. Only for local development. |
| `LEASH_REPEAT_MINUTES` | no | An identical paid request is refused for this many minutes. Default `5`; `0` turns it off. |
| `LEASH_MAX_PER_SELLER` | no | How many purchases to allow from each seller, per task, until the server restarts. |
| `LEASH_REASONS_FILE` | no | A file on this machine for the agent's reasons. With it, only a salted hash of each reason goes onchain. |

The purchase limits run in this client. They stop a confused or tricked agent, but not someone who has stolen the agent's key: the vault's own rules, such as the budget, the seller list and the optional hourly cap, stop those. To check a private reason, hash its `salt` followed by the `reason` with keccak256 and compare it with the ledger.

Without a relayer the agent key pays gas for `authorize`, so it needs a little Base Sepolia ETH. It never holds USDC.

## Build

The configs below use the [npm package](https://www.npmjs.com/package/leash-vault-mcp), so you only need this to run your own build. From the repository root:

```sh
pnpm install
pnpm --filter shared build
pnpm --filter mcp build
```

## Claude Desktop

In `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "leash": {
      "command": "npx",
      "args": ["-y", "leash-vault-mcp"],
      "env": {
        "LEASH_VAULT": "0x...",
        "LEASH_TASK": "1",
        "LEASH_AGENT_KEY": "0x...",
        "LEASH_RPC": "https://...",
        "LEASH_INDEXER_URL": "http://localhost:42069"
      }
    }
  }
}
```

## Cursor

In `.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "leash": {
      "command": "npx",
      "args": ["-y", "leash-vault-mcp"],
      "env": {
        "LEASH_VAULT": "0x...",
        "LEASH_TASK": "1",
        "LEASH_AGENT_KEY": "0x...",
        "LEASH_RPC": "https://...",
        "LEASH_INDEXER_URL": "http://localhost:42069"
      }
    }
  }
}
```

Check the name: `leash-mcp` and `@leash/sdk` on npm belong to someone else, and would be handed your agent's private key.
