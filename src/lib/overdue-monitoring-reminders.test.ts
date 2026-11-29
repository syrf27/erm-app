import assert from "node:assert/strict";
import test from "node:test";
import { getRtpDeadlineTiming, isMonitoringHandled, jakartaDateParts, parseRtpTargetDate, responsibilityMatchesTeam } from "./overdue-monitoring-reminders";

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

test("starts deadline reminders at H-7 and continues after the deadline", () => {
  const due = { year: 2026, month: 12, day: 8 };
  assert.equal(getRtpDeadlineTiming(due, { year: 2026, month: 11, day: 30 }), null);
  assert.deepEqual(getRtpDeadlineTiming(due, { year: 2026, month: 12, day: 1 }), {
    deadlineStatus: "upcoming", daysUntilDue: 7, daysOverdue: 0,
  });
  assert.deepEqual(getRtpDeadlineTiming(due, { year: 2026, month: 12, day: 8 }), {
    deadlineStatus: "due-today", daysUntilDue: 0, daysOverdue: 0,
  });
  assert.deepEqual(getRtpDeadlineTiming(due, { year: 2026, month: 12, day: 10 }), {
    deadlineStatus: "overdue", daysUntilDue: 0, daysOverdue: 2,
  });
});

test("considers realization or a final monitoring as handled", () => {
  assert.equal(isMonitoringHandled({}), false);
  assert.equal(isMonitoringHandled({ planRealisasiOutput: "Laporan selesai" }), true);
  assert.equal(isMonitoringHandled({ monitoring: { status: "DRAFT", realisasiOutput: "Output terlaksana", realisasiWaktu: "2026-11-30" } }), false);
  assert.equal(isMonitoringHandled({ monitoring: { status: "RETURNED", realisasiOutput: "Output terlaksana", realisasiWaktu: "2026-11-30" } }), false);
  assert.equal(isMonitoringHandled({ monitoring: { status: "SUBMITTED", realisasiOutput: null, realisasiWaktu: null } }), true);
  assert.equal(isMonitoringHandled({ monitoring: { status: "FINAL", realisasiOutput: null, realisasiWaktu: null } }), true);
});

test("maps the PTIP alias to the technology and learning team", () => {
  assert.equal(responsibilityMatchesTeam("Rumah Tangga dan PTIP", {
    nama: "Teknologi Informasi dan Pembelajaran Digital",
    kode: "TIM_TEKNOLOGI_INFORMASI_PEMBELAJARAN_DIGITAL",
  }), true);
  assert.equal(responsibilityMatchesTeam("Rumah Tangga", {
    nama: "Teknologi Informasi dan Pembelajaran Digital",
    kode: "TIM_TEKNOLOGI_INFORMASI_PEMBELAJARAN_DIGITAL",
  }), false);
});
