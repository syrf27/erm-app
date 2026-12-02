type EvidenceReviewInput = {
  targetOutput: string | null | undefined;
  targetWaktu: string | null | undefined;
  realisasiOutput: string | null | undefined;
  dokumens: { title: string; url: string }[];
};

export const AUTOMATED_REVIEW_ACTOR = { email: "system:ai-review", name: "Otomasi telaah AI" } as const;

export function wasAutomatedMonitoringDecision(monitoring: {
  status: string;
  finalizedBy?: string | null;
  returnedBy?: string | null;
} | null | undefined): boolean {
  return (monitoring?.status === "FINAL" && monitoring.finalizedBy === AUTOMATED_REVIEW_ACTOR.name) ||
    (monitoring?.status === "RETURNED" && monitoring.returnedBy === AUTOMATED_REVIEW_ACTOR.name);
}

// Keep the review tied to exactly the target, realization and evidence it assessed.
export function evidenceReviewBasis(input: EvidenceReviewInput): string {
  return JSON.stringify({
    targetOutput: input.targetOutput?.trim() ?? "",
    targetWaktu: input.targetWaktu?.trim() ?? "",
    realisasiOutput: input.realisasiOutput?.trim() ?? "",
    dokumens: input.dokumens
      .map(({ title, url }) => ({ title: title.trim(), url: url.trim() }))
      .sort((a, b) => a.url.localeCompare(b.url) || a.title.localeCompare(b.title)),
  });
}
