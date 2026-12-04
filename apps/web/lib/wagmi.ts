import { createConfig, http } from "wagmi";
import { baseSepolia } from "wagmi/chains";
import { baseAccount } from "wagmi/connectors/baseAccount";

export const config = createConfig({
  chains: [baseSepolia],
  connectors: [baseAccount({ appName: "Leash", appLogoUrl: null })],
  transports: { [baseSepolia.id]: http() },
  ssr: true,
});

declare module "wagmi" {
  interface Register {
    config: typeof config;
  }
}
