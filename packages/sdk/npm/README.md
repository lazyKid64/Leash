# leash-vault-sdk

Pay [x402](https://www.x402.org) sellers from a TypeScript agent through a Leash vault. The vault is a smart contract its owner controls. It checks every payment against the owner's rules before any money can move.

Leash runs on the **Base Sepolia testnet**. It uses test USDC only.

```sh
npm install leash-vault-sdk
```

```ts
import { createLeashClient, createVercelAiTools } from "leash-vault-sdk";

const leash = createLeashClient({
  vault: "0xYourVault",
  taskId: 1,
  agentKey: process.env.LEASH_AGENT_KEY as `0x${string}`,
  rpc: process.env.BASE_SEPOLIA_RPC!,
});

// One paid request
const res = await leash.fetch({ url: "https://seller.example/forecast", intent: "Check the weekend weather" });

// Or as tools for the Vercel AI SDK. For OpenAI, use createOpenAiTools(leash).
const tools = createVercelAiTools(leash);
```

`agentKey` is the agent's own key, never your owner key. It can only ask the vault to pay.

The vault, the owner app and the full documentation are in the [Leash repository](https://github.com/lazyKid64/Leash).
