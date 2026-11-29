export type SignalInput = {
  riskId: number;
  risk: string;
  targetOutput: string | null;
  targetWaktu: string | null;
  monitoring: { status: string; realisasiOutput: string | null; besaran: number | null; residualAcuan: number | null; evidenceCount: number } | null;
};

export type RiskSignal = { riskId: number; risk: string; kind: "overdue" | "due-soon" | "missing-evidence" | "residual-not-down" | "awaiting-review"; severity: "high" | "medium"; reason: string };

// Only explicit day/month/year dates are used. Free-form dates are left for human review.
export function parseTargetDate(value: string | null): Date | null {
  if (!value) return null;
  const normalized = value.trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(normalized);
  const local = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(normalized);
  const parts = iso ? [Number(iso[1]), Number(iso[2]), Number(iso[3])] : local ? [Number(local[3]), Number(local[2]), Number(local[1])] : null;
  if (!parts) return null;
  const [year, month, day] = parts;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? date : null;
}

export function detectRiskSignals(rows: SignalInput[], now = new Date()): RiskSignal[] {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const signals: RiskSignal[] = [];
  for (const row of rows) {
    const add = (kind: RiskSignal["kind"], severity: RiskSignal["severity"], reason: string) => signals.push({ riskId: row.riskId, risk: row.risk, kind, severity, reason });
    const m = row.monitoring;
    const final = m?.status === "FINAL";
    const due = parseTargetDate(row.targetWaktu);
    const days = due ? Math.round((due.getTime() - today) / 86400000) : null;
    if (!final && days !== null && days < 0) add("overdue", "high", `Target waktu RTP terlewati ${Math.abs(days)} hari; belum ada hasil pemantauan final.`);
    else if (!final && days !== null && days <= 14) add("due-soon", "medium", `Target waktu RTP dalam ${days} hari; hasilnya belum final.`);
    if (m?.status === "SUBMITTED") add("awaiting-review", "medium", "Pemantauan diajukan dan menunggu verifikasi.");
    if (m?.realisasiOutput?.trim() && m.evidenceCount === 0) add("missing-evidence", "medium", "Realisasi output telah diisi, tetapi belum ada bukti pendukung.");
    if (final && m.besaran != null && m.residualAcuan != null && m.besaran >= m.residualAcuan) add("residual-not-down", "high", `Besaran residual ${m.besaran} belum lebih rendah dari acuan ${m.residualAcuan}.`);
  }
  return signals.sort((a, b) => (a.severity === "high" ? -1 : 1) - (b.severity === "high" ? -1 : 1));
}
