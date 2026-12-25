# leash-vault-mcp

An MCP server that lets an AI agent pay [x402](https://www.x402.org) sellers through a Leash vault. The vault is a smart contract its owner controls. It checks every payment against the owner's rules before any money can move, so a hijacked agent can't spend more than the task allows.

Leash runs on the **Base Sepolia testnet**. It uses test USDC only.

## Set it up

Add this to `claude_desktop_config.json` for Claude Desktop, or `.cursor/mcp.json` for Cursor:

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
        "LEASH_RPC": "https://..."
      }
    }
  }
}
```

| Variable | Required | Value |
|---|---|---|
| `LEASH_VAULT` | yes | Your vault address |
| `LEASH_TASK` | yes | The task id this agent works on |
| `LEASH_AGENT_KEY` | yes | The agent's private key, never your owner key |
| `LEASH_RPC` | yes | A Base Sepolia RPC URL |
| `LEASH_INDEXER_URL` | no | A Leash indexer, for the payment history and the seller list |
| `LEASH_RELAYER_URL` | no | A Leash relayer. With it, the agent key needs no ETH |
| `LEASH_ALLOW_LOCAL` | no | `1` allows sellers on localhost. Only for development |
| `LEASH_REPEAT_MINUTES` | no | An identical paid request is refused for this many minutes. Default `5`; `0` turns it off |
| `LEASH_MAX_PER_SELLER` | no | How many purchases to allow from each seller, per task, until the server restarts |
| `LEASH_REASONS_FILE` | no | A file on this machine for the agent's reasons. With it, only a salted hash of each reason goes onchain |

The purchase limits run in this client. They stop a confused or tricked agent, but not someone who has stolen the agent's key: the vault's own rules, such as the budget, the seller list and the optional hourly cap, stop those. To check a private reason, hash its `salt` followed by the `reason` with keccak256 and compare it with the ledger.

## What the agent can do

`leash_fetch`, `leash_simulate`, `leash_wait_approval`, `leash_tasks`, `leash_budget`, `leash_status`, `leash_flag_dispute` and `leash_history`.

It has no tool to create tasks, change limits, approve payments, unfreeze the vault or withdraw money.

The vault, the owner app and the full documentation are in the [Leash repository](https://github.com/lazyKid64/Leash).
