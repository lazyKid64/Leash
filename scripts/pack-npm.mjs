// Builds the two public npm packages into release/, each on its own, with the internal `shared` code inside.
// The workspace packages stay private, so only what is in release/ can ever be published. Run: pnpm pack:npm
import { execSync } from "node:child_process";
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { build } from "esbuild";

const VERSION = "0.1.1";
const common = {
  version: VERSION,
  license: "MIT",
  type: "module",
  engines: { node: ">=22" },
  repository: { type: "git", url: "git+https://github.com/lazyKid64/Leash.git" },
  files: ["dist"],
};
const PACKAGES = [
  {
    dir: "mcp",
    name: "leash-vault-mcp",
    description: "MCP server that lets an AI agent pay x402 sellers through a Leash vault, inside limits its owner sets onchain.",
    keywords: ["mcp", "x402", "ai-agent", "payments", "usdc", "base"],
    extra: { bin: { "leash-vault-mcp": "dist/index.js" } },
  },
  {
    dir: "sdk",
    name: "leash-vault-sdk",
    description: "Pay x402 sellers from a TypeScript agent through a Leash vault. Tools for the Vercel AI SDK and OpenAI.",
    keywords: ["x402", "ai-agent", "payments", "usdc", "base", "ai-sdk"],
    extra: {
      main: "./dist/index.js",
      types: "./dist/index.d.ts",
      exports: { ".": { types: "./dist/index.d.ts", default: "./dist/index.js" } },
    },
  },
];

execSync("pnpm --filter shared build && pnpm --filter mcp build && pnpm --filter leash-vault-sdk build", { stdio: "inherit" });
for (const { dir, name, description, keywords, extra } of PACKAGES) {
  const out = `release/${name}`;
  rmSync(out, { recursive: true, force: true });
  mkdirSync(`${out}/dist`, { recursive: true });
  await build({
    entryPoints: [`packages/${dir}/src/index.ts`],
    outfile: `${out}/dist/index.js`,
    bundle: true,
    platform: "node",
    format: "esm",
    target: "node22",
    packages: "external",
    alias: { shared: "./packages/shared/src/index.ts" },
  });
  if (dir === "sdk") cpSync("packages/sdk/dist/index.d.ts", `${out}/dist/index.d.ts`);
  cpSync("LICENSE", `${out}/LICENSE`);
  cpSync(`packages/${dir}/npm/README.md`, `${out}/README.md`);
  const { shared: _, ...dependencies } = JSON.parse(readFileSync(`packages/${dir}/package.json`, "utf8")).dependencies;
  writeFileSync(`${out}/package.json`, `${JSON.stringify({ name, description, ...common, keywords, ...extra, dependencies }, null, 2)}\n`);
}
console.log(`\nReady in release/. Publish with: npm publish ./release/<name>`);
