type EvidenceReviewInput = {
  targetOutput: string | null | undefined;
  targetWaktu: string | null | undefined;
  realisasiOutput: string | null | undefined;
  dokumens: { title: string; url: string }[];
};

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
