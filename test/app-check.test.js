import test from "node:test";
import assert from "node:assert/strict";
import { exchangeAppCheckDebugToken } from "../dist-test/app-check.js";

test("private judge App Check exchanges the supplied token without using Firebase debug logging", async () => {
  let request;
  const before = Date.now();
  const result = await exchangeAppCheckDebugToken(
    { apiKey: "api-key", appId: "1:123:web:abc", projectId: "project-id" },
    "private-token",
    async (url, init) => {
      request = { url, init };
      return { ok: true, status: 200, json: async () => ({ token: "app-check-token", ttl: "3600s" }) };
    }
  );
  assert.match(request.url, /projects\/project-id\/apps\/1:123:web:abc:exchangeDebugToken\?key=api-key$/);
  assert.deepEqual(JSON.parse(request.init.body), { debug_token: "private-token" });
  assert.equal(result.token, "app-check-token");
  assert.ok(result.expireTimeMillis >= before + 3_600_000);
});

test("private judge App Check rejects unsuccessful or malformed exchanges", async () => {
  const config = { apiKey: "api-key", appId: "app-id", projectId: "project-id" };
  await assert.rejects(
    exchangeAppCheckDebugToken(config, "private-token", async () => ({ ok: false, status: 403, json: async () => ({}) })),
    /failed \(403\)/
  );
  await assert.rejects(
    exchangeAppCheckDebugToken(config, "private-token", async () => ({ ok: true, status: 200, json: async () => ({ token: "x", ttl: "later" }) })),
    /invalid token response/
  );
});
