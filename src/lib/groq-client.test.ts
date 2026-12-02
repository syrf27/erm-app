import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { configuredGroqKeys, fetchGroq } from "./groq-client";

const originalFetch = globalThis.fetch;
const keyNames = ["GROQ_API_KEY", "GROQ_API_KEY_2", "GROQ_API_KEY_3"] as const;
const originalKeys = keyNames.map((name) => process.env[name]);

afterEach(() => {
  globalThis.fetch = originalFetch;
  keyNames.forEach((name, index) => {
    if (originalKeys[index] === undefined) delete process.env[name];
    else process.env[name] = originalKeys[index];
  });
});

test("only distinct configured keys are used", () => {
  process.env.GROQ_API_KEY = "first";
  process.env.GROQ_API_KEY_2 = " first ";
  process.env.GROQ_API_KEY_3 = "third";
  assert.deepEqual(configuredGroqKeys(), ["first", "third"]);
});

test("falls back after an unauthorized key", async () => {
  process.env.GROQ_API_KEY = "first";
  process.env.GROQ_API_KEY_2 = "second";
  const used: string[] = [];
  globalThis.fetch = async (_url, init) => {
    const key = new Headers(init?.headers).get("Authorization") ?? "";
    used.push(key);
    return new Response(null, { status: key === "Bearer first" ? 401 : 200 });
  };
  assert.equal((await fetchGroq("https://example.test", { method: "POST" })).status, 200);
  assert.deepEqual(used, ["Bearer first", "Bearer second"]);
});

test("returns organization rate limit without trying another key", async () => {
  process.env.GROQ_API_KEY = "first";
  process.env.GROQ_API_KEY_2 = "second";
  let calls = 0;
  globalThis.fetch = async () => { calls++; return new Response(null, { status: 429, headers: { "retry-after": "5" } }); };
  assert.equal((await fetchGroq("https://example.test", { method: "POST" })).status, 429);
  assert.equal(calls, 1);
});

test("retries a transient provider failure once", async () => {
  process.env.GROQ_API_KEY = "first";
  let calls = 0;
  globalThis.fetch = async () => new Response(null, { status: ++calls === 1 ? 503 : 200 });
  assert.equal((await fetchGroq("https://example.test", { method: "POST" })).status, 200);
  assert.equal(calls, 2);
});
