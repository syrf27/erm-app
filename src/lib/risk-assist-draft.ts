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

function mentionedReference(description: string, items: AssistReference[]) {
  const text = description.toLocaleLowerCase("id-ID");
  const matches = items.filter((item) => typeof item?.nama === "string" && item.nama.length >= 8 && text.includes(item.nama.toLocaleLowerCase("id-ID")));
  return matches.length === 1 ? matches[0] : undefined;
}

export function normalizeRiskAssistDraft(suggestion: Record<string, unknown>, lists: AssistLists, description: string) {
  const proses = findAssistReference(suggestion.prosesBisnis, lists.prosesBisnis) ?? mentionedReference(description, lists.prosesBisnis);
  const suggestedKegiatan = findAssistReference(suggestion.kegiatan, lists.kegiatan) ?? mentionedReference(description, lists.kegiatan);
  const kegiatan = proses?.kegiatanId
    ? lists.kegiatan.find((item) => item.id === proses.kegiatanId)
    : suggestedKegiatan;
  const suggestedSasaran = findAssistReference(suggestion.sasaran, lists.sasaran) ?? mentionedReference(description, lists.sasaran);
  const sasaran = kegiatan?.sasaranId
    ? lists.sasaran.find((item) => item.id === kegiatan.sasaranId)
    : suggestedSasaran;
  const unitId = kegiatan?.unitKerjaId ?? sasaran?.unitKerjaId;
  const unit = unitId ? lists.unitKerja.find((item) => item.id === unitId) : undefined;
  const name = (field: keyof AssistLists, value: unknown) => findAssistReference(value, lists[field])?.nama ?? "";
  const statedResponse = /\bmenerima\s+risiko\b/i.test(description) ? "menerima"
    : /\bmenghindari\s+risiko\b/i.test(description) ? "menghindari"
    : /\b(mengurangi|mitigasi)\s+risiko\b/i.test(description) ? "mengurangi"
    : /\b(mengalihkan|mentransfer)\s+risiko\b/i.test(description) ? "mentransfer" : null;
  const response = String(suggestion.responRisiko ?? "").toLowerCase();
  return {
    ...suggestion,
    unitKerja: unit?.nama ?? "",
    sasaran: sasaran?.nama ?? "",
    kegiatan: kegiatan?.nama ?? "",
    prosesBisnis: proses?.nama ?? "",
    jenisRisiko: name("jenisRisiko", suggestion.jenisRisiko),
    sumberRisiko: name("sumberRisiko", suggestion.sumberRisiko),
    kategori: name("kategori", suggestion.kategori),
    areaDampak: name("areaDampak", suggestion.areaDampak),
    levelKemungkinan: name("levelKemungkinan", suggestion.levelKemungkinan) || mentionedReference(description, lists.levelKemungkinan)?.nama || "",
    levelDampak: name("levelDampak", suggestion.levelDampak) || mentionedReference(description, lists.levelDampak)?.nama || "",
    responRisiko: statedResponse ?? (["menerima", "menghindari", "mengurangi", "mentransfer"].includes(response) ? response : ""),
  };
}
