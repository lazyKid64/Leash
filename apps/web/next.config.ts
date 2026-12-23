import type { NextConfig } from "next";
import { createMDX } from "fumadocs-mdx/next";

// Public addresses and URLs live in the repo-root .env.
try {
  process.loadEnvFile("../../.env");
} catch {
  // Use the process environment (for example on a host).
}

const nextConfig: NextConfig = {
  agentRules: false,
  // The "N" badge covers the bottom-left corner while developing.
  devIndicators: false,
  experimental: { agentUpgrade: false },
  // No other site may show ours in a frame, so nobody can trick the owner into clicking Approve.
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      ],
    },
  ],
  transpilePackages: ["shared"],
  // The Base Account SDK's Node entry pulls optional server-only packages; keep it out of the server bundle.
  serverExternalPackages: ["@base-org/account"],
};

export default createMDX()(nextConfig);
