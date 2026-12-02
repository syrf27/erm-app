import assert from "node:assert/strict";
import test from "node:test";
import { evidenceContainsQuote, qualifyAutoDecision } from "./monitoring-auto-decision";

const dates = { targetWaktu: "31/07/2026", realisasiWaktu: "30/06/2026" };
const approval = { verdict: "approve" as const, confidence: 0.99, reason: "Isi laporan membuktikan target output dan realisasi." };

test("only a complete, on-time high-confidence result may be approved", () => {
  assert.equal(qualifyAutoDecision(approval, dates).verdict, "approve");
  assert.equal(qualifyAutoDecision({ ...approval, confidence: 0.9 }, dates).verdict, "approve");
  assert.equal(qualifyAutoDecision({ ...approval, confidence: 0.89 }, dates).verdict, "review");
  assert.equal(qualifyAutoDecision(approval, { ...dates, targetWaktu: "Juli 2026" }).verdict, "approve");
  assert.equal(qualifyAutoDecision(approval, { ...dates, targetWaktu: "Suatu bulan 2026" }).verdict, "review");
  assert.equal(qualifyAutoDecision(approval, { ...dates, realisasiWaktu: "2026" }).verdict, "review");
  assert.equal(qualifyAutoDecision(approval, { ...dates, realisasiWaktu: "01/08/2026" }).verdict, "review");
  assert.equal(qualifyAutoDecision(approval, { ...dates, realisasiWaktu: "31/02/2026" }).verdict, "review");
});

test("explicit contradiction requires the same confidence threshold", () => {
  const rejection = { verdict: "return" as const, confidence: 0.99, reason: "Dokumen adalah daftar risiko, bukan laporan pengecekan." };
  assert.equal(qualifyAutoDecision(rejection, dates).verdict, "return");
  assert.equal(qualifyAutoDecision({ ...rejection, confidence: 0.8 }, dates).verdict, "review");
  assert.equal(qualifyAutoDecision({ ...rejection, reason: "Tidak cocok" }, dates).verdict, "review");
});

test("a decision must cite text present in the submitted evidence", () => {
  const evidence = ["Laporan pengecekan BMN Semester I 2026 memuat temuan dan tindak lanjut."];
  assert.equal(evidenceContainsQuote("Laporan pengecekan BMN Semester I 2026", evidence), true);
  assert.equal(evidenceContainsQuote("Laporan pencapaian kinerja Semester I 2026", evidence), false);
  assert.equal(evidenceContainsQuote("Laporan", evidence), false);
});
