import test from "node:test";
import assert from "node:assert/strict";
import { detectRiskSignals, parseTargetDate } from "./risk-intelligence";

test("early warning distinguishes overdue, missing evidence, and a final result that did not fall", () => {
  const signals = detectRiskSignals([
    { riskId: 1, risk: "A", targetOutput: "Materi diperbarui", targetWaktu: "2026-11-20", monitoring: { status: "SUBMITTED", realisasiOutput: "Rapat terlaksana", besaran: null, residualAcuan: null, evidenceCount: 0 } },
    { riskId: 2, risk: "B", targetOutput: "Pengajar tersedia", targetWaktu: "2026-11-25", monitoring: { status: "FINAL", realisasiOutput: "Pengajar cadangan ditunjuk", besaran: 14, residualAcuan: 14, evidenceCount: 1 } },
  ], new Date("2026-11-29T00:00:00Z"));
  assert.deepEqual(signals.filter((s) => s.riskId === 1).map((s) => s.kind).sort(), ["awaiting-review", "missing-evidence", "overdue"]);
  assert.deepEqual(signals.filter((s) => s.riskId === 2).map((s) => s.kind), ["residual-not-down"]);
  assert.equal(parseTargetDate("Desember 2026"), null);
  assert.equal(parseTargetDate("31/02/2026"), null);
});
