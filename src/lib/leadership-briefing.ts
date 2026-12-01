import { parseTargetDate } from "@/lib/risk-intelligence";

export type BriefingRisk = {
  id: number;
  risiko: string;
  sasaran: string | null;
  dampak: string | null;
  residual: number | null;
  rtp: { targetOutput: string | null; targetWaktu: string | null; penanggungJawab: string | null } | null;
  monitoring: {
    status: string;
    realisasiOutput: string | null;
    evidenceCount: number;
    evidenceReviewed: boolean;
    evidenceReview?: string | null;
    besaran: number | null;
    residualAcuan: number | null;
  } | null;
};

export type DecisionItem = {
  riskId: number;
  risk: string;
  objective: string | null;
  impact: string | null;
  residual: number | null;
  latestScore: number | null;
  hasPlan: boolean;
  priority: "segera" | "perlu-perhatian";
  reason: string;
  proposedAction: string;
  owner: string | null;
  targetOutput: string | null;
  targetDate: string | null;
  evidence: "belum-ada" | "perlu-verifikasi" | "ditelaah-ai" | "tidak-relevan";
  evidenceReview: string | null;
  monitoringStatus: string | null;
  sourceHref: string;
};

export function buildLeadershipBriefing(risks: BriefingRisk[], appetite: number | null, now = new Date()) {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const tolerance = 11;
  const decisionThreshold = Math.min(appetite ?? tolerance, tolerance);
  const currentScore = (risk: BriefingRisk) => risk.monitoring?.status === "FINAL" && risk.monitoring.besaran != null
    ? risk.monitoring.besaran : risk.residual;
  const aboveAppetite = appetite == null ? null : risks.filter((risk) => { const score = currentScore(risk); return score != null && score > appetite; }).length;
  const aboveTolerance = risks.filter((risk) => { const score = currentScore(risk); return score != null && score > tolerance; }).length;
  const noAssessment = risks.filter((risk) => risk.residual == null).length;
  const unreadableDates = risks.filter((risk) => risk.rtp?.targetWaktu?.trim() && !parseTargetDate(risk.rtp.targetWaktu)).length;
  const noPlan = risks.filter((risk) => { const score = currentScore(risk); return score != null && score > decisionThreshold && !risk.rtp; }).length;
  const reviewedOutcomes = risks.filter((risk) => risk.rtp && risk.monitoring?.status === "FINAL" && risk.monitoring.besaran != null && risk.monitoring.residualAcuan != null).length;

  const ranked = risks.flatMap((risk) => {
    const score = currentScore(risk);
    const m = risk.monitoring;
    const due = parseTargetDate(risk.rtp?.targetWaktu ?? null);
    const days = due ? Math.round((due.getTime() - today) / 86400000) : null;
    const aboveThreshold = score != null && score > decisionThreshold;
    const finalComparable = m?.status === "FINAL" && m.besaran != null && m.residualAcuan != null;
    const notImproved = finalComparable && m.besaran! >= m.residualAcuan!;
    const noEvidence = Boolean(m?.realisasiOutput?.trim() && !m.evidenceCount);
    let weight = 0;
    let reason = "";
    let proposedAction = "";

    if (aboveThreshold && !risk.rtp) {
      weight = 100 + (score ?? 0);
      reason = `Residual ${score} di atas ${appetite != null && appetite < tolerance ? `selera risiko ${appetite}` : "toleransi BPS 11"}; RTP belum tercatat.`;
      proposedAction = "Tetapkan penanggung jawab dan minta rencana tindak penanganan.";
    } else if (notImproved) {
      weight = 95 + (m.besaran ?? 0);
      reason = `Pemantauan final menunjukkan residual ${m.besaran} ${m.besaran === m.residualAcuan ? "tetap" : "naik"} dari acuan ${m.residualAcuan}.`;
      proposedAction = "Tinjau efektivitas tindakan dan putuskan apakah perlu penanganan lanjutan.";
    } else if (risk.rtp && m?.status !== "FINAL" && days !== null && days < 0) {
      weight = 90 + (score ?? 0);
      reason = `Target RTP terlewati ${Math.abs(days)} hari tanpa hasil pemantauan final.`;
      proposedAction = days < -14 && score != null && score > tolerance
        ? "Eskalasi keterlambatan dan minta keputusan penanganan kepada pimpinan."
        : "Minta pembaruan pelaksanaan dan bukti kepada penanggung jawab.";
    } else if (m?.status === "SUBMITTED") {
      weight = 75 + (score ?? 0);
      reason = "Hasil pemantauan sudah diajukan dan menunggu verifikasi.";
      proposedAction = "Tugaskan pemeriksa menilai realisasi, evidence, dan residual.";
    } else if (noEvidence) {
      weight = 70 + (score ?? 0);
      reason = "Realisasi dilaporkan, tetapi belum ada berkas bukti pada pemantauan terbaru.";
      proposedAction = "Minta bukti yang sesuai dengan target output sebelum menyimpulkan hasil.";
    } else if (risk.rtp && m?.status !== "FINAL" && days !== null && days <= 14) {
      weight = 60 + (score ?? 0);
      reason = `Target RTP dalam ${days} hari; hasilnya belum final.`;
      proposedAction = "Pastikan kesiapan realisasi dan bukti sebelum tenggat.";
    } else if (score != null && score > tolerance) {
      weight = 50 + score;
      reason = `Residual ${score} masih di atas toleransi BPS 11.`;
      proposedAction = "Tinjau kecukupan RTP dan jadwal pemantauan.";
    } else if (aboveThreshold) {
      weight = 40 + (score ?? 0);
      reason = `Residual ${score} di atas selera risiko ${appetite}; masih perlu dipantau.`;
      proposedAction = "Pastikan RTP dan pemantauan sejalan dengan prioritas unit.";
    }
    if (!weight) return [];
    const evidence: DecisionItem["evidence"] = !m ? "tidak-relevan" : !m.evidenceCount ? "belum-ada" : m.evidenceReviewed ? "ditelaah-ai" : "perlu-verifikasi";
    const item: DecisionItem = {
      riskId: risk.id, risk: risk.risiko, objective: risk.sasaran, impact: risk.dampak,
      residual: risk.residual, latestScore: m?.status === "FINAL" ? m.besaran : null, hasPlan: Boolean(risk.rtp),
      priority: weight >= 90 ? "segera" : "perlu-perhatian", reason, proposedAction,
      owner: risk.rtp?.penanggungJawab ?? null, targetOutput: risk.rtp?.targetOutput ?? null, targetDate: risk.rtp?.targetWaktu ?? null,
      evidence, evidenceReview: m?.evidenceReviewed ? m.evidenceReview?.slice(0, 4000) ?? null : null,
      monitoringStatus: m?.status ?? null,
      sourceHref: `/manajemen-risiko/risk-register?riskId=${risk.id}`,
    };
    return [{ weight, item }];
  }).sort((a, b) => b.weight - a.weight || a.item.riskId - b.item.riskId);

  return {
    appetite,
    tolerance,
    coverage: { total: risks.length, assessed: risks.length - noAssessment, unassessed: noAssessment, unreadableDates, aboveAppetite, aboveTolerance, withoutPlan: noPlan, reviewedOutcomes },
    decisions: ranked.map(({ item }) => item),
  };
}
