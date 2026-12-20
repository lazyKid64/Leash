import type { NextConfig } from "next";

// Secrets and addresses live in the repo-root .env when present.
try {
  process.loadEnvFile("../../.env");
} catch {
  // Optional during local builds or CI where env vars are injected directly.
}

const nextConfig: NextConfig = {
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;
