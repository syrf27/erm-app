import assert from "node:assert/strict";
import { test } from "node:test";
import { buildLeadershipBriefing, type BriefingRisk } from "./leadership-briefing";

const base: BriefingRisk = {
  id: 1, risiko: "Pelatihan tertunda", sasaran: "Kompetensi aparatur", dampak: "Jadwal bergeser",
  residual: 15, rtp: null, monitoring: null,
};

test("briefing tersedia sebelum RTP dan pemantauan dibuat", () => {
  const result = buildLeadershipBriefing([base], 11, new Date("2026-07-01T00:00:00Z"));
  assert.equal(result.coverage.withoutPlan, 1);
  assert.equal(result.decisions[0].priority, "segera");
  assert.match(result.decisions[0].proposedAction, /rencana tindak penanganan/i);
});

test("selera lebih rendah dipakai dan toleransi 11 tetap dihormati", () => {
  const atAppetite = { ...base, residual: 10 };
  assert.equal(buildLeadershipBriefing([atAppetite], 9).coverage.aboveAppetite, 1);
  assert.equal(buildLeadershipBriefing([atAppetite], 11).coverage.aboveTolerance, 0);
  assert.equal(buildLeadershipBriefing([base], 15).coverage.withoutPlan, 1);
});

test("hasil final terbaru menentukan kondisi saat ini; penurunan tidak diklaim tanpa pembanding", () => {
  const withPlan = { ...base, rtp: { targetOutput: "Laporan", targetWaktu: "2026-07-30", penanggungJawab: "Tim" } };
  const improved: BriefingRisk = { ...withPlan, monitoring: { status: "FINAL", realisasiOutput: "Laporan", evidenceCount: 1, evidenceReviewed: false, besaran: 8, residualAcuan: 15 } };
  const result = buildLeadershipBriefing([improved], 11);
  assert.equal(result.coverage.aboveTolerance, 0);
  assert.equal(result.coverage.reviewedOutcomes, 1);
  assert.equal(result.decisions.length, 0);
  const withoutComparison: BriefingRisk = { ...improved, monitoring: { ...improved.monitoring!, residualAcuan: null } };
  assert.equal(buildLeadershipBriefing([withoutComparison], 11).coverage.reviewedOutcomes, 0);
});

test("hasil final yang tidak turun mendapat prioritas dan input yang sama deterministik", () => {
  const risk: BriefingRisk = { ...base, rtp: { targetOutput: "Laporan", targetWaktu: "2026-07-30", penanggungJawab: "Tim" }, monitoring: { status: "FINAL", realisasiOutput: "Ada", evidenceCount: 1, evidenceReviewed: true, besaran: 15, residualAcuan: 15 } };
  const now = new Date("2026-07-01T00:00:00Z");
  const first = buildLeadershipBriefing([risk], 11, now);
  assert.deepEqual(first, buildLeadershipBriefing([risk], 11, now));
  assert.match(first.decisions[0].reason, /tetap/);
  assert.equal(first.decisions[0].latestScore, 15);
});

test("tanpa sinyal tetap mengembalikan briefing dan cakupan", () => {
  const result = buildLeadershipBriefing([{ ...base, residual: 4 }], 11);
  assert.equal(result.coverage.total, 1);
  assert.deepEqual(result.decisions, []);
});

test("tanggal target bebas format ditandai sebagai celah data", () => {
  const risk: BriefingRisk = { ...base, rtp: { targetOutput: "Laporan", targetWaktu: "Juli 2026", penanggungJawab: "Tim" } };
  assert.equal(buildLeadershipBriefing([risk], 11).coverage.unreadableDates, 1);
});
