# Leash

An onchain-enforced wallet for AI agents. Plug in through the MCP server; budgets, allowlists and approvals run onchain.

```
contracts/            Foundry project: LeashVault, LeashVaultFactory, tests, scripts
packages/shared/      ABIs, deployment addresses, TS types, reason-code text
packages/mcp/         leash-mcp: MCP server (stdio), the agent's only wallet
apps/web/             Owner app (Next.js): landing + app screens
apps/sellers/         Test x402 sellers (Next.js API routes)
services/indexer/     Ponder indexer over factory + vaults
services/keeper/      Small script: settle/release payments, execute delayed changes
design/               HTML mockups (reference only, see CLAUDE.md)
docs/                 SPEC.md (build spec), SPIKE.md (spike result)
```
