import assert from "node:assert/strict";
import { test } from "node:test";
import { insightFingerprint, presentInsight, refreshInsight, type InsightStore, type SavedInsight } from "./leadership-insight";

const basis = { sourceHash: "new-data", dataAsOf: new Date("2026-12-01T01:00:00Z"), sourceCheckedAt: new Date("2026-12-01T02:00:00Z") };
const old: SavedInsight = { ...basis, sourceHash: "old-data", text: "Insight sebelumnya", generatedAt: new Date("2026-11-30T02:00:00Z"), model: "test" };

function memoryStore(initial: SavedInsight | null = null) {
  let saved = initial;
  let lease: string | null = null;
  const store: InsightStore = {
    read: async () => saved,
    claim: async (token) => { if (lease) return false; lease = token; return true; },
    save: async (token, value) => { if (token !== lease) return false; saved = value; return true; },
    release: async (token) => { if (lease === token) lease = null; },
  };
  return store;
}

test("hasil tersimpan tetap tersedia ketika dibaca ulang, tanpa generate", async () => {
  const store = memoryStore();
  let calls = 0;
  const generate = async () => { calls++; return { available: true, text: "Insight terbaru" }; };
  const first = await refreshInsight(store, basis, "model-test", generate);
  assert.equal(first.reused, false);
  const second = await refreshInsight(store, basis, "model-test", generate);
  assert.equal(second.reused, true);
  assert.equal(calls, 1);
  const restored = presentInsight(await store.read(), basis.sourceHash);
  assert.equal(restored?.text, "Insight terbaru");
  assert.equal(restored?.stale, false);
  assert.deepEqual(restored?.dataAsOf, basis.dataAsOf);
  assert.deepEqual(restored?.sourceCheckedAt, basis.sourceCheckedAt);
  assert.equal(restored?.model, "model-test");
});

test("perubahan sumber ditandai tanpa menghapus insight atau otomatis memanggil AI", () => {
  assert.equal(presentInsight(old, basis.sourceHash)?.stale, true);
  assert.equal(presentInsight(old, basis.sourceHash)?.text, old.text);
  assert.equal(presentInsight(null, basis.sourceHash), null);
  assert.notEqual(insightFingerprint({ score: 11 }), insightFingerprint({ score: 12 }));
  assert.equal(insightFingerprint({ score: 11 }), insightFingerprint({ score: 11 }));
});

test("gagal provider atau timeout tidak menimpa hasil lama, dan lease dilepas", async () => {
  const store = memoryStore(old);
  const failed = await refreshInsight(store, basis, "test", async () => ({ available: false, text: "Provider sibuk" }));
  assert.equal(failed.status, 503);
  assert.deepEqual(await store.read(), old);
  await assert.rejects(refreshInsight(store, basis, "test", async () => { throw new Error("timeout"); }), /timeout/);
  assert.deepEqual(await store.read(), old);
  const retry = await refreshInsight(store, basis, "test", async () => ({ available: true, text: "Berhasil" }));
  assert.equal(retry.reused, false);
});

test("permintaan bersamaan hanya memanggil satu generate", async () => {
  const store = memoryStore(old);
  let calls = 0;
  let complete!: (value: { available: boolean; text: string }) => void;
  let started!: () => void;
  const pending = new Promise<{ available: boolean; text: string }>((resolve) => { complete = resolve; });
  const generating = new Promise<void>((resolve) => { started = resolve; });
  const first = refreshInsight(store, basis, "test", () => { calls++; started(); return pending; });
  await generating;
  const second = await refreshInsight(store, basis, "test", async () => { calls++; return { available: true, text: "Duplikat" }; });
  assert.equal(second.status, 409);
  complete({ available: true, text: "Satu hasil" });
  await first;
  assert.equal(calls, 1);
});

test("hasil dari lease yang sudah kedaluwarsa tidak menggantikan snapshot terbaru", async () => {
  const store = memoryStore(old);
  store.save = async () => false;
  const result = await refreshInsight(store, basis, "test", async () => ({ available: true, text: "Terlambat" }));
  assert.equal(result.status, 409);
  assert.deepEqual(await store.read(), old);
});
