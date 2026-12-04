# leash-mcp

A stdio MCP server that lets an AI agent pay x402 sellers through a Leash vault. Every payment is checked onchain against the task's rules before any money can move.

## Tools

| Tool | What it does |
|---|---|
| `leash_fetch(url, method?, headers?, body?)` | Fetches a URL on one of the task's sellers. On a 402, asks the vault to authorize the payment, then pays and retries. Returns the seller's response (untrusted data), a block reason, or `waiting_for_owner`. |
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

The agent key pays gas for `authorize`, so it needs a little Base Sepolia ETH. It never holds USDC.

## Build

From the repository root:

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
      "command": "node",
      "args": ["/absolute/path/to/Leash/packages/mcp/dist/index.js"],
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
      "args": ["leash-mcp"],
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

`npx leash-mcp` works when run inside this repository after the build above (the workspace links the `leash-mcp` bin).
