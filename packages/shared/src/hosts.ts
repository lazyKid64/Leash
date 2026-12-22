// Which hosts a paid request may never go to (SSRF). Checks the host as written: it does not resolve DNS, so a
// public name that points at a private address is stopped only by the task's seller list.

/** Never allowed: cloud metadata, link-local, unspecified and IPv4-mapped addresses. */
function isForbidden(host: string, v4: number[] | null): boolean {
  if (v4) return v4[0] === 0 || (v4[0] === 169 && v4[1] === 254);
  if (host.includes(":")) return host === "::" || /^fe[89ab]/.test(host) || host.startsWith("::ffff:");
  return host === "metadata.google.internal";
}

/** Loopback and private ranges: only for local development. */
function isLocal(host: string, v4: number[] | null): boolean {
  if (v4) {
    const [a, b] = v4 as [number, number];
    return (
      a === 127 ||
      a === 10 ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    );
  }
  if (host.includes(":")) return host === "::1" || /^f[cd]/.test(host);
  return host === "localhost" || host.endsWith(".localhost");
}

/** `hostname` as given by `new URL().hostname`. Local hosts are blocked unless `allowLocal` is set. */
export function isBlockedHost(hostname: string, allowLocal = false): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
  const v4 = /^\d+\.\d+\.\d+\.\d+$/.test(host) ? host.split(".").map(Number) : null;
  return isForbidden(host, v4) || (!allowLocal && isLocal(host, v4));
}
