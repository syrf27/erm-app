import { createHash, randomUUID } from "node:crypto";

export type SavedInsight = {
  text: string | null;
  sourceHash: string | null;
  dataAsOf: Date | null;
  sourceCheckedAt: Date | null;
  generatedAt: Date | null;
  model: string | null;
};

export type InsightBasis = {
  sourceHash: string;
  dataAsOf: Date | null;
  sourceCheckedAt: Date;
};

export interface InsightStore {
  read(): Promise<SavedInsight | null>;
  claim(token: string, now: Date, until: Date): Promise<boolean>;
  save(token: string, insight: SavedInsight): Promise<boolean>;
  release(token: string): Promise<void>;
}

export function insightFingerprint(facts: unknown): string {
  return createHash("sha256").update(JSON.stringify(facts)).digest("hex");
}

export function presentInsight(saved: SavedInsight | null, sourceHash: string) {
  if (!saved?.text || !saved.generatedAt) return null;
  const { sourceHash: storedHash, ...insight } = saved;
  return { ...insight, stale: storedHash !== sourceHash };
}

export async function refreshInsight(
  store: InsightStore,
  basis: InsightBasis,
  model: string,
  generate: () => Promise<{ available: boolean; text: string }>,
) {
  const cached = await store.read();
  if (cached?.text && cached.sourceHash === basis.sourceHash) {
    return { insight: presentInsight(cached, basis.sourceHash), reused: true };
  }
  const token = randomUUID();
  const now = new Date();
  if (!await store.claim(token, now, new Date(now.getTime() + 120_000))) {
    return { error: "Insight sedang diperbarui oleh pengguna lain. Coba lagi sebentar lagi.", status: 409 };
  }
  try {
    // Another request may have finished between the initial read and acquiring the lease.
    const latest = await store.read();
    if (latest?.text && latest.sourceHash === basis.sourceHash) {
      return { insight: presentInsight(latest, basis.sourceHash), reused: true };
    }
    const result = await generate();
    if (!result.available || !result.text.trim()) {
      return { error: result.text || "AI belum menghasilkan insight. Silakan coba lagi.", status: 503 };
    }
    const saved: SavedInsight = { sourceHash: basis.sourceHash, dataAsOf: basis.dataAsOf,
      sourceCheckedAt: basis.sourceCheckedAt, text: result.text, generatedAt: new Date(), model };
    if (!await store.save(token, saved)) {
      return { error: "Pembaruan sudah digantikan proses lain. Muat ulang insight.", status: 409 };
    }
    return { insight: presentInsight(saved, basis.sourceHash), reused: false };
  } finally {
    await store.release(token);
  }
}
