import { spawn } from "node:child_process";

const services = [
  { name: "sellers", args: ["--filter", "sellers", "dev"] },
  { name: "indexer", args: ["--filter", "indexer", "start"] },
  { name: "keeper", args: ["--filter", "keeper", "start"] },
  { name: "facilitator", args: ["--filter", "facilitator", "start"] },
  { name: "web", args: ["--filter", "web", "dev"] },
];

const children = services.map((svc) => {
  const child = spawn("pnpm", svc.args, {
    stdio: ["ignore", "pipe", "pipe"],
    shell: process.platform === "win32",
  });
  const prefix = `[${svc.name}] `;
  child.stdout.on("data", (d) => process.stdout.write(prefix + String(d).replace(/\n(?!$)/g, `\n${prefix}`)));
  child.stderr.on("data", (d) => process.stderr.write(prefix + String(d).replace(/\n(?!$)/g, `\n${prefix}`)));
  child.on("exit", (code) => {
    if (code !== 0 && code !== null) console.error(`${prefix}exited with code ${code}`);
  });
  return child;
});

function shutdown() {
  for (const c of children) c.kill("SIGINT");
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
