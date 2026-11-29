export type AssistReference = {
  id: number;
  nama: string;
  sasaranId?: number | null;
  kegiatanId?: number | null;
  unitKerjaId?: number | null;
};

type AssistLists = Record<"sasaran" | "kegiatan" | "prosesBisnis" | "jenisRisiko" | "sumberRisiko" | "kategori" | "areaDampak" | "levelKemungkinan" | "levelDampak" | "unitKerja", AssistReference[]>;

export function findAssistReference(value: unknown, items: AssistReference[]): AssistReference | undefined {
  const raw = String(value ?? "").trim();
  if (!raw) return undefined;
  const id = /^(\d+)(?:\s*:.*)?$/.exec(raw)?.[1];
  if (id) return items.find((item) => item && item.id === Number(id) && typeof item.nama === "string");
  return items.find((item) => item && typeof item.nama === "string" && item.nama.trim().toLocaleLowerCase("id-ID") === raw.toLocaleLowerCase("id-ID"));
}

export function assistSelectOptions(items: AssistReference[]): { value: string; label: string }[] {
  const seen = new Set<number>();
  return items.flatMap((item) => {
    if (!item || !Number.isInteger(item.id) || typeof item.nama !== "string" || !item.nama.trim() || seen.has(item.id)) return [];
    seen.add(item.id);
    return [{ value: String(item.id), label: item.nama }];
  });
}

function mentionedReference(description: string, items: AssistReference[]) {
  const text = description.toLocaleLowerCase("id-ID");
  const matches = items.filter((item) => typeof item?.nama === "string" && item.nama.length >= 8 && text.includes(item.nama.toLocaleLowerCase("id-ID")));
  return matches.length === 1 ? matches[0] : undefined;
}

export function normalizeRiskAssistDraft(suggestion: Record<string, unknown>, lists: AssistLists, description: string) {
  const proses = findAssistReference(suggestion.prosesBisnis, lists.prosesBisnis) ?? mentionedReference(description, lists.prosesBisnis);
  const suggestedKegiatan = findAssistReference(suggestion.kegiatan, lists.kegiatan) ?? mentionedReference(description, lists.kegiatan);
  const kegiatan = proses?.kegiatanId
    ? lists.kegiatan.find((item) => item?.id === proses.kegiatanId)
    : suggestedKegiatan;
  const suggestedSasaran = findAssistReference(suggestion.sasaran, lists.sasaran) ?? mentionedReference(description, lists.sasaran);
  const sasaran = kegiatan?.sasaranId
    ? lists.sasaran.find((item) => item?.id === kegiatan.sasaranId)
    : suggestedSasaran;
  const unitId = kegiatan?.unitKerjaId ?? sasaran?.unitKerjaId;
  const unit = unitId ? lists.unitKerja.find((item) => item?.id === unitId) : undefined;
  const referenceId = (field: keyof AssistLists, value: unknown) => String(findAssistReference(value, lists[field])?.id ?? "");
  const statedResponse = /\bmenerima\s+risiko\b/i.test(description) ? "menerima"
    : /\bmenghindari\s+risiko\b/i.test(description) ? "menghindari"
    : /\b(mengurangi|mitigasi)\s+risiko\b/i.test(description) ? "mengurangi"
    : /\b(mengalihkan|mentransfer)\s+risiko\b/i.test(description) ? "mentransfer" : null;
  const response = String(suggestion.responRisiko ?? "").toLowerCase();
  return {
    ...suggestion,
    unitKerja: unit?.nama ?? "",
    sasaran: String(sasaran?.id ?? ""),
    kegiatan: String(kegiatan?.id ?? ""),
    prosesBisnis: String(proses?.id ?? ""),
    jenisRisiko: referenceId("jenisRisiko", suggestion.jenisRisiko),
    sumberRisiko: referenceId("sumberRisiko", suggestion.sumberRisiko),
    kategori: referenceId("kategori", suggestion.kategori),
    areaDampak: referenceId("areaDampak", suggestion.areaDampak),
    levelKemungkinan: referenceId("levelKemungkinan", suggestion.levelKemungkinan) || String(mentionedReference(description, lists.levelKemungkinan)?.id ?? ""),
    levelDampak: referenceId("levelDampak", suggestion.levelDampak) || String(mentionedReference(description, lists.levelDampak)?.id ?? ""),
    responRisiko: statedResponse ?? (["menerima", "menghindari", "mengurangi", "mentransfer"].includes(response) ? response : ""),
  };
}
