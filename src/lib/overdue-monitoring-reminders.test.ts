import assert from "node:assert/strict";
import test from "node:test";
import { isMonitoringHandled, jakartaDateParts, parseRtpTargetDate } from "./overdue-monitoring-reminders";

test("parses exact, Indonesian month, quarter, and year-only RTP target dates", () => {
  assert.deepEqual(parseRtpTargetDate("2026-11-29"), { year: 2026, month: 11, day: 29 });
  assert.deepEqual(parseRtpTargetDate("30/06/2026"), { year: 2026, month: 6, day: 30 });
  assert.deepEqual(parseRtpTargetDate("Februari 2026"), { year: 2026, month: 2, day: 28 });
  assert.deepEqual(parseRtpTargetDate("Triwulan IV 2026"), { year: 2026, month: 12, day: 31 });
  assert.deepEqual(parseRtpTargetDate("2026"), { year: 2026, month: 12, day: 31 });
  assert.equal(parseRtpTargetDate("akhir tahun"), null);
});

test("uses the Jakarta calendar day", () => {
  assert.deepEqual(jakartaDateParts(new Date("2026-11-29T18:30:00.000Z")), { year: 2026, month: 11, day: 30 });
});

test("considers realization or a final monitoring as handled", () => {
  assert.equal(isMonitoringHandled({}), false);
  assert.equal(isMonitoringHandled({ planRealisasiOutput: "Laporan selesai" }), true);
  assert.equal(isMonitoringHandled({ monitoring: { status: "DRAFT", realisasiOutput: "", realisasiWaktu: "" } }), false);
  assert.equal(isMonitoringHandled({ monitoring: { status: "SUBMITTED", realisasiOutput: "Output terlaksana", realisasiWaktu: null } }), true);
  assert.equal(isMonitoringHandled({ monitoring: { status: "FINAL", realisasiOutput: null, realisasiWaktu: null } }), true);
});
