import assert from "node:assert/strict";
import test from "node:test";
import { evidenceReviewBasis } from "./pemantauan-ai-review";

const input = {
  targetOutput: "Laporan pengecekan",
  targetWaktu: "Juli 2026",
  realisasiOutput: "Laporan pengecekan disusun",
  dokumens: [
    { title: "Bukti A", url: "/api/files/a.pdf" },
    { title: "Bukti B", url: "/api/files/b.pdf" },
  ],
};

test("telaah tetap berlaku jika urutan bukti berubah", () => {
  assert.equal(evidenceReviewBasis(input), evidenceReviewBasis({ ...input, dokumens: [...input.dokumens].reverse() }));
});

test("telaah lama gugur saat realisasi, target, atau bukti berubah", () => {
  const basis = evidenceReviewBasis(input);
  assert.notEqual(basis, evidenceReviewBasis({ ...input, realisasiOutput: "Realisasi berbeda" }));
  assert.notEqual(basis, evidenceReviewBasis({ ...input, targetOutput: "Target berbeda" }));
  assert.notEqual(basis, evidenceReviewBasis({ ...input, dokumens: input.dokumens.slice(0, 1) }));
});
