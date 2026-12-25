import assert from "node:assert/strict";
import http from "node:http";
import { describe, it } from "node:test";
import { encodePaymentRequiredHeader } from "@x402/core/http";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { concat, keccak256, toBytes, toHex } from "viem";
import { deployments, fetchSeller, isBlockedHost, Outcome, sellerRisk } from "shared";
import { leashFetch, leashSimulate, verifyDelivery } from "../dist/fetch.js";
import { createGuards } from "../dist/guards.js";

const SELLER = "0x1111111111111111111111111111111111111111";
const VAULT = "0x2222222222222222222222222222222222222222";
const NETWORK = "eip155:84532";

function make402Header(origin, payTo = SELLER, amount = "100000") {
  return encodePaymentRequiredHeader({
    x402Version: 2,
    resource: { url: `${origin}/paid`, description: "Paid test route" },
    accepts: [
      {
        scheme: "exact",
        network: NETWORK,
        asset: deployments.baseSepolia.usdc,
        amount,
        payTo,
        maxTimeoutSeconds: 300,
      },
    ],
  });
}

async function startServer(handler) {
  const server = http.createServer(handler);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address();
  const origin = `http://127.0.0.1:${addr.port}`;
  return {
    origin,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

function mockChain(origin, overrides = {}) {
  return {
    allowLocal: true, // the test sellers run on 127.0.0.1
    guards: createGuards({ taskId: 1n, repeatMinutes: 5 }),
    vault: { address: VAULT },
    deployment: deployments.baseSepolia,
    publicClient: {
      getBlock: async () => ({ timestamp: 1_700_000_000n }),
    },
    allowedSellers: async () => [{ origin, seller: SELLER }],
    sellerKyt: async () => null,
    authorize: async () => ({
      outcome: Outcome.Authorized,
      code: 0,
      paymentId: `0x${"ab".repeat(32)}`,
      requestId: `0x${"00".repeat(32)}`,
      txHash: `0x${"cd".repeat(32)}`,
    }),
    simulateAuthorize: async () => ({
      outcome: Outcome.Authorized,
      code: 0,
      paymentId: `0x${"00".repeat(32)}`,
      requestId: `0x${"00".repeat(32)}`,
    }),
    waitForApproval: async () => "Granted",
    flagDispute: async () => `0x${"ef".repeat(32)}`,
    escrowNonce: async () => ({ salt: `0x${"00".repeat(32)}`, nonce: `0x${"00".repeat(32)}` }),
    ...overrides,
  };
}

describe("MCP offchain security guards", () => {
  it("1. blocks IPv4 metadata & unspecified SSRF hosts while allowing public hosts", () => {
    assert.equal(isBlockedHost("metadata.google.internal"), true);
    assert.equal(isBlockedHost("169.254.169.254"), true);
    assert.equal(isBlockedHost("0.0.0.0"), true);
    assert.equal(isBlockedHost("api.example.com"), false);
  });

  it("2. blocks IPv6 loopback, link-local, and IPv4-mapped SSRF hosts", () => {
    assert.equal(isBlockedHost("[::1]"), true);
    assert.equal(isBlockedHost("::1"), true);
    assert.equal(isBlockedHost("[fe80::1]"), true);
    assert.equal(isBlockedHost("[::ffff:127.0.0.1]"), true);
  });

  it("3. blocks loopback and private ranges unless local sellers are allowed, and never by name prefix", () => {
    for (const host of ["localhost", "localhost.", "x.localhost", "127.0.0.2", "10.0.0.1", "192.168.1.5", "172.16.0.1", "100.64.0.1", "[fc00::1]", "[fd12::1]"]) {
      assert.equal(isBlockedHost(host), true, `expected ${host} to be blocked`);
      assert.equal(isBlockedHost(host, true), false, `expected ${host} to be allowed locally`);
    }
    for (const host of ["fcbarcelona.com", "fda.gov", "fd-data.example", "10.example.com", "127.example.com", "172.32.0.1"]) {
      assert.equal(isBlockedHost(host), false, `expected ${host} to be allowed`);
    }
    for (const host of ["169.254.169.254", "metadata.google.internal.", "[::ffff:7f00:1]", "0.0.0.0"]) {
      assert.equal(isBlockedHost(host, true), true, `expected ${host} to be blocked even locally`);
    }
  });

  it("4. leashFetch refuses HTTP 302 redirects on unpaid probe without following", async () => {
    let hitTarget = false;
    const srv = await startServer((req, res) => {
      if (req.url === "/redirect") {
        res.writeHead(302, { Location: "/secret" });
        res.end();
        return;
      }
      hitTarget = true;
      res.writeHead(200);
      res.end("secret");
    });
    try {
      const result = await leashFetch(mockChain(srv.origin), { url: `${srv.origin}/redirect` });
      assert.equal(result.status, "refused");
      assert.match(String(result.reason), /302 redirect/);
      assert.equal(hitTarget, false);
    } finally {
      await srv.close();
    }
  });

  it("5. leashSimulate blocks SSRF metadata host and HTTP 302 redirects", async () => {
    const ssrfRes = await leashSimulate(mockChain("http://169.254.169.254"), {
      url: "http://169.254.169.254/latest/meta-data",
    });
    assert.equal(ssrfRes.status, "refused");
    assert.match(String(ssrfRes.reason), /SSRF/);

    const srv = await startServer((_req, res) => {
      res.writeHead(302, { Location: "http://169.254.169.254/latest/meta-data" });
      res.end();
    });
    try {
      const redirRes = await leashSimulate(mockChain(srv.origin), { url: `${srv.origin}/hop` });
      assert.equal(redirRes.status, "would_refuse");
      assert.match(String(redirRes.reason), /302 redirect/);
    } finally {
      await srv.close();
    }
  });

  it("6. leashFetch refuses unlisted origins before making any HTTP request", async () => {
    let called = false;
    const srv = await startServer((_req, res) => {
      called = true;
      res.writeHead(200);
      res.end("nope");
    });
    try {
      const result = await leashFetch(mockChain("https://allowed.example"), { url: `${srv.origin}/data` });
      assert.equal(result.status, "refused");
      assert.equal(called, false);
    } finally {
      await srv.close();
    }
  });

  it("7. leashFetch blocks high-risk KYT sellers without calling authorize", async () => {
    let authorizeCalls = 0;
    const srv = await startServer((_req, res) => {
      res.writeHead(402, { "PAYMENT-REQUIRED": make402Header(srv.origin) });
      res.end();
    });
    try {
      const chain = mockChain(srv.origin, {
        sellerKyt: async () => ({
          confirmedDisputes: 2,
          autoBlocks: 1,
          vaultBlocks: 0,
          riskScore: 100,
          riskLevel: "high",
        }),
        authorize: async () => {
          authorizeCalls += 1;
          throw new Error("should not be called");
        },
      });
      const result = await leashFetch(chain, { url: `${srv.origin}/paid` });
      assert.equal(result.status, "kyt_blocked");
      assert.equal(authorizeCalls, 0);
    } finally {
      await srv.close();
    }
  });

  it("8. leashFetch preserves body-bound resourceHash and intent on post-approval retry", async () => {
    const body = JSON.stringify({ city: "Lisbon" });
    const intent = "Fetch 3-day Lisbon forecast";
    const authCalls = [];
    const srv = await startServer((req, res) => {
      if (!req.headers["payment-signature"]) {
        res.writeHead(402, { "PAYMENT-REQUIRED": make402Header(srv.origin) });
        res.end();
        return;
      }
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
    });
    try {
      const url = `${srv.origin}/paid`;
      const expectedHash = keccak256(toBytes(`POST ${url} ${body}`));
      const chain = mockChain(srv.origin, {
        authorize: async (args) => {
          authCalls.push(args);
          if (authCalls.length === 1) {
            return {
              outcome: Outcome.NeedsApproval,
              code: 1,
              paymentId: `0x${"00".repeat(32)}`,
              requestId: `0x${"11".repeat(32)}`,
              expiresAt: 1_700_000_600n,
            };
          }
          return {
            outcome: Outcome.Authorized,
            code: 0,
            paymentId: `0x${"22".repeat(32)}`,
            requestId: `0x${"00".repeat(32)}`,
            txHash: `0x${"33".repeat(32)}`,
          };
        },
      });
      const result = await leashFetch(chain, {
        url,
        method: "POST",
        body,
        intent,
        waitForApproval: true,
      });
      assert.equal(result.status, "ok");
      assert.equal(authCalls.length, 2);
      assert.equal(authCalls[0].resourceHash, expectedHash);
      assert.equal(authCalls[1].resourceHash, expectedHash);
      assert.equal(authCalls[0].intent, intent);
      assert.equal(authCalls[1].intent, intent);
    } finally {
      await srv.close();
    }
  });

  it("9. verifyDelivery rejects HTTP 500, empty body, and malformed JSON, and accepts valid JSON", () => {
    const jsonHdr = { "content-type": "application/json" };
    assert.ok(verifyDelivery(new Response('{"ok":true}', { status: 500, headers: jsonHdr }), '{"ok":true}'));
    assert.ok(verifyDelivery(new Response("   ", { status: 200, headers: jsonHdr }), "   "));
    assert.ok(verifyDelivery(new Response("{bad json", { status: 200, headers: jsonHdr }), "{bad json"));
    assert.equal(verifyDelivery(new Response('{"ok":true}', { status: 200, headers: jsonHdr }), '{"ok":true}'), null);
  });

  it("10. leashFetch auto-flags dispute and computes deliveryReceipt on malformed JSON after payment", async () => {
    let disputedWith = null;
    const srv = await startServer((req, res) => {
      if (!req.headers["payment-signature"]) {
        res.writeHead(402, { "PAYMENT-REQUIRED": make402Header(srv.origin) });
        res.end();
        return;
      }
      res.writeHead(200, { "content-type": "application/json" });
      res.end("{not-valid-json");
    });
    try {
      const chain = mockChain(srv.origin, {
        flagDispute: async (paymentId, reason) => {
          disputedWith = { paymentId, reason };
          return `0x${"44".repeat(32)}`;
        },
      });
      const result = await leashFetch(chain, { url: `${srv.origin}/paid` });
      assert.equal(result.deliveryVerified, false);
      assert.equal(result.autoDisputed, true);
      assert.equal(result.disputeTx, `0x${"44".repeat(32)}`);
      assert.match(String(result.deliveryReceipt), /^0x[0-9a-f]{64}$/);
      assert.equal(disputedWith?.paymentId, `0x${"ab".repeat(32)}`);
      assert.match(String(disputedWith?.reason), /malformed JSON/i);
    } finally {
      await srv.close();
    }
  });

  /** A seller that takes any payment and answers with `status` and `body`. */
  const paidServer = (status, body) =>
    startServer((req, res) => {
      if (!req.headers["payment-signature"]) {
        res.writeHead(402, { "PAYMENT-REQUIRED": make402Header(`http://${req.headers.host}`) });
        res.end();
        return;
      }
      res.writeHead(status, { "content-type": "application/json" });
      res.end(body);
    });

  it("11. a large valid JSON response is shortened for the agent but never disputed", async () => {
    const body = JSON.stringify({ rows: "x".repeat(150_000) });
    const srv = await paidServer(200, body);
    try {
      const chain = mockChain(srv.origin, {
        flagDispute: async () => assert.fail("must not dispute a valid response"),
      });
      const result = await leashFetch(chain, { url: `${srv.origin}/paid` });
      assert.equal(result.status, "ok");
      assert.equal(result.deliveryVerified, true);
      assert.equal(result.autoDisputed, undefined);
      assert.match(String(result.body), /truncated\]$/);
      assert.equal(result.responseHash, keccak256(toBytes(body)));
    } finally {
      await srv.close();
    }
  });

  it("12. a payment the seller never accepted (still 402) is not disputed", async () => {
    const srv = await paidServer(402, "{}");
    try {
      const chain = mockChain(srv.origin, { flagDispute: async () => assert.fail("must not dispute an unused payment") });
      const result = await leashFetch(chain, { url: `${srv.origin}/paid` });
      assert.equal(result.status, "seller_error");
      assert.equal(result.deliveryVerified, false);
    } finally {
      await srv.close();
    }
  });

  it("13. strangers' vaults can warn about a seller but never block it", () => {
    const none = { confirmedDisputes: 0, autoBlocks: 0, vaultBlocks: 0 };
    assert.equal(sellerRisk(none, none).riskLevel, "clean");
    assert.equal(sellerRisk(none, { confirmedDisputes: 50, autoBlocks: 50, vaultBlocks: 50 }).riskLevel, "caution");
    assert.equal(sellerRisk({ ...none, confirmedDisputes: 2 }, { ...none, confirmedDisputes: 2 }).riskLevel, "high");
  });

  it("14. a seller that never finishes is cut off by the time limit", async () => {
    const srv = await startServer((req, res) => {
      res.writeHead(200);
      const drip = setInterval(() => res.write("."), 50);
      res.on("close", () => clearInterval(drip));
    });
    try {
      await assert.rejects(fetchSeller(new URL(srv.origin), {}, 400), { name: "TimeoutError" });
    } finally {
      await srv.close();
    }
  });

  it("15. an oversized answer after payment is cut off, and the agent still gets the payment id", async () => {
    let sent = 0;
    const srv = await startServer((req, res) => {
      if (!req.headers["payment-signature"]) {
        res.writeHead(402, { "PAYMENT-REQUIRED": make402Header(`http://${req.headers.host}`) });
        res.end();
        return;
      }
      res.writeHead(200);
      const chunk = Buffer.alloc(1_000_000, "x");
      const more = () => {
        while (!res.destroyed && sent < 200) {
          sent++;
          if (!res.write(chunk)) return res.once("drain", more);
        }
        res.end();
      };
      more();
    });
    try {
      const result = await leashFetch(mockChain(srv.origin), { url: `${srv.origin}/paid` });
      assert.equal(result.status, "seller_error");
      assert.match(String(result.reason), /larger than 5 MB/);
      assert.equal(result.paymentId, `0x${"ab".repeat(32)}`);
      assert.equal(result.body, undefined);
      assert.ok(sent < 50, `read ${sent} MB before stopping`);
    } finally {
      await srv.close();
    }
  });

  /** A seller that wants payment, then delivers. Counts what it was paid for. */
  async function paidSeller() {
    const seen = { paid: 0 };
    const srv = await startServer((req, res) => {
      if (!req.headers["payment-signature"]) {
        res.writeHead(402, { "PAYMENT-REQUIRED": make402Header(srv.origin) });
        res.end();
        return;
      }
      seen.paid++;
      res.writeHead(200, { "content-type": "application/json" });
      res.end('{"ok":true}');
    });
    return { srv, seen };
  }

  it("16. refuses to pay twice for the same request, even at the same moment, until the time is over", async () => {
    const { srv, seen } = await paidSeller();
    try {
      let clock = 0;
      const chain = mockChain(srv.origin, { guards: createGuards({ taskId: 1n, repeatMinutes: 5 }, () => clock) });
      const buy = (path) => leashFetch(chain, { url: `${srv.origin}${path}` });
      const both = await Promise.all([buy("/a"), buy("/a")]);
      assert.deepEqual(both.map((r) => r.status).sort(), ["ok", "refused"]);
      assert.equal((await buy("/b")).status, "ok");
      clock = 5 * 60_000;
      assert.equal((await buy("/a")).status, "ok");
      assert.equal(seen.paid, 3);
    } finally {
      await srv.close();
    }
  });

  it("17. keeps to the owner's number of purchases per seller", async () => {
    const { srv, seen } = await paidSeller();
    try {
      const chain = mockChain(srv.origin, { guards: createGuards({ taskId: 1n, repeatMinutes: 5, maxPerSeller: 2 }) });
      const statuses = [];
      for (const path of ["/a", "/b", "/c"]) statuses.push((await leashFetch(chain, { url: `${srv.origin}${path}` })).status);
      assert.deepEqual(statuses, ["ok", "ok", "refused"]);
      assert.equal((await leashFetch(chain, { url: `${srv.origin}/d`, taskId: 2 })).status, "ok");
      assert.equal(seen.paid, 3);
    } finally {
      await srv.close();
    }
  });

  it("18. does not count a purchase that was never paid: approval needed, blocked, or a failed call", async () => {
    const { srv, seen } = await paidSeller();
    try {
      const zero = `0x${"00".repeat(32)}`;
      const answers = [
        { outcome: Outcome.NeedsApproval, code: 2, paymentId: zero, requestId: `0x${"11".repeat(32)}`, txHash: zero },
        { outcome: Outcome.Blocked, code: 4, paymentId: zero, requestId: zero, txHash: zero },
        new Error("network down"),
        { outcome: Outcome.Authorized, code: 0, paymentId: `0x${"ab".repeat(32)}`, requestId: zero, txHash: zero },
      ];
      const chain = mockChain(srv.origin, {
        guards: createGuards({ taskId: 1n, repeatMinutes: 5, maxPerSeller: 1 }),
        authorize: async () => {
          const next = answers.shift();
          if (next instanceof Error) throw next;
          return next;
        },
      });
      const buy = () => leashFetch(chain, { url: `${srv.origin}/a` });
      assert.equal((await buy()).status, "waiting_for_owner");
      assert.equal((await buy()).status, "blocked");
      await assert.rejects(buy(), /network down/);
      assert.equal((await buy()).status, "ok");
      assert.equal((await buy()).status, "refused");
      assert.equal(seen.paid, 1);
    } finally {
      await srv.close();
    }
  });

  it("19. publishes a private reason as a salted hash that the owner can check, and nothing if it can't be saved", async () => {
    const { srv } = await paidSeller();
    try {
      const reasonsFile = join(mkdtempSync(join(tmpdir(), "leash-")), "reasons.jsonl");
      const sent = [];
      const authorize = async (args) => {
        sent.push(args.intent);
        return mockChain(srv.origin).authorize();
      };
      const reason = "Weather for Asha's trip";
      const chain = mockChain(srv.origin, { authorize, guards: createGuards({ taskId: 1n, repeatMinutes: 0, reasonsFile }) });
      await leashFetch(chain, { url: `${srv.origin}/a`, intent: reason });
      await leashFetch(chain, { url: `${srv.origin}/a`, intent: reason });
      const saved = readFileSync(reasonsFile, "utf8").trim().split("\n").map((l) => JSON.parse(l));
      assert.match(sent[0], /^private:0x[0-9a-f]{64}$/);
      assert.notEqual(sent[0], sent[1]);
      assert.equal(sent[0], saved[0].onchain);
      assert.equal(saved[0].reason, reason);
      assert.equal(sent[0], `private:${keccak256(concat([saved[0].salt, toHex(toBytes(reason))]))}`);

      const broken = mockChain(srv.origin, { authorize, guards: createGuards({ taskId: 1n, repeatMinutes: 5, reasonsFile: join(reasonsFile, "no", "x") }) });
      await assert.rejects(leashFetch(broken, { url: `${srv.origin}/a`, intent: reason }));
      assert.equal(sent.length, 2);
    } finally {
      await srv.close();
    }
  });
});
