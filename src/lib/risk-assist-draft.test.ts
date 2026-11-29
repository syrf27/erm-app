import test from "node:test";
import assert from "node:assert/strict";
import { normalizeRiskAssistDraft } from "./risk-assist-draft";

test("assistant resolves process parents and explicit response without inventing other choices", () => {
  const lists = {
    sasaran: [{ id: 1, nama: "Kompetensi peserta meningkat" }, { id: 2, nama: "Sasaran lain" }],
    kegiatan: [{ id: 5, nama: "Pelatihan", sasaranId: 1, unitKerjaId: 9 }],
    prosesBisnis: [{ id: 7, nama: "Analisis Kebutuhan Pelatihan (AKP)", kegiatanId: 5 }],
    jenisRisiko: [{ id: 1, nama: "Negatif" }], sumberRisiko: [], kategori: [], areaDampak: [],
    levelKemungkinan: [{ id: 3, nama: "Jarang Terjadi" }], levelDampak: [{ id: 2, nama: "Minor" }],
    unitKerja: [{ id: 9, nama: "Pusdiklat" }],
  };
  const result = normalizeRiskAssistDraft({ prosesBisnis: "7: Analisis Kebutuhan Pelatihan (AKP)", sasaran: "Sasaran lain", levelKemungkinan: "jarang terjadi", levelDampak: "Tidak diketahui", jenisRisiko: "Negatif", kategori: "Reputasi", responRisiko: "mengurangi" }, lists, "Tujuannya adalah menerima risiko karena jarang terjadi");
  assert.equal(result.prosesBisnis, "Analisis Kebutuhan Pelatihan (AKP)");
  assert.equal(result.kegiatan, "Pelatihan");
  assert.equal(result.sasaran, "Kompetensi peserta meningkat");
  assert.equal(result.unitKerja, "Pusdiklat");
  assert.equal(result.levelKemungkinan, "Jarang Terjadi");
  assert.equal(result.levelDampak, "");
  assert.equal(result.kategori, "");
  assert.equal(result.responRisiko, "menerima");
});

test("an exact process name in the narrative fills linked context when AI omits it", () => {
  const lists = {
    sasaran: [{ id: 1, nama: "Peningkatan kompetensi" }],
    kegiatan: [{ id: 5, nama: "Penyelenggaraan pelatihan", sasaranId: 1 }],
    prosesBisnis: [{ id: 7, nama: "Analisis Kebutuhan Pelatihan (AKP)", kegiatanId: 5 }],
    jenisRisiko: [], sumberRisiko: [], kategori: [], areaDampak: [], levelKemungkinan: [{ id: 2, nama: "Jarang Terjadi" }], levelDampak: [], unitKerja: [],
  };
  const result = normalizeRiskAssistDraft({ risiko: "Perumusan masalah bias" }, lists, "Perumusan masalah dipengaruhi persepsi dalam Analisis Kebutuhan Pelatihan (AKP). Ini jarang terjadi.");
  assert.equal(result.prosesBisnis, "Analisis Kebutuhan Pelatihan (AKP)");
  assert.equal(result.kegiatan, "Penyelenggaraan pelatihan");
  assert.equal(result.sasaran, "Peningkatan kompetensi");
  assert.equal(result.levelKemungkinan, "Jarang Terjadi");
});
