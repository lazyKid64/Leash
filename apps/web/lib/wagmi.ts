import { createConfig, http } from "wagmi";
import { baseSepolia } from "wagmi/chains";
import { baseAccount } from "wagmi/connectors/baseAccount";
import { injected } from "wagmi/connectors/injected";

export const config = createConfig({
  chains: [baseSepolia],
  // MetaMask first: it is the one tested end to end. Base Account signs with a passkey.
  connectors: [injected({ target: "metaMask" }), baseAccount({ appName: "Leash", appLogoUrl: null })],
  multiInjectedProviderDiscovery: false,
  transports: { [baseSepolia.id]: http() },
  ssr: true,
});

declare module "wagmi" {
  interface Register {
    config: typeof config;
  }
}
