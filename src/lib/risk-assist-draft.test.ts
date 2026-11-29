import test from "node:test";
import assert from "node:assert/strict";
import { assistSelectOptions, normalizeRiskAssistDraft } from "./risk-assist-draft";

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
  assert.equal(result.prosesBisnis, "7");
  assert.equal(result.kegiatan, "5");
  assert.equal(result.sasaran, "1");
  assert.equal(result.unitKerja, "Pusdiklat");
  assert.equal(result.levelKemungkinan, "3");
  assert.equal(result.levelDampak, "");
  assert.equal(result.kategori, "");
  assert.equal(result.responRisiko, "menerima");
});

test("dropdown keeps duplicate names as distinct labels with unique IDs", () => {
  assert.deepEqual(assistSelectOptions([
    { id: 210, nama: "Proses AKP" },
    { id: 211, nama: "Proses AKP" },
    { id: 210, nama: "Proses AKP" },
  ]), [{ value: "210", label: "Proses AKP" }, { value: "211", label: "Proses AKP" }]);
});

test("an exact process name in the narrative fills linked context when AI omits it", () => {
  const lists = {
    sasaran: [{ id: 1, nama: "Peningkatan kompetensi" }],
    kegiatan: [{ id: 5, nama: "Penyelenggaraan pelatihan", sasaranId: 1 }],
    prosesBisnis: [{ id: 7, nama: "Analisis Kebutuhan Pelatihan (AKP)", kegiatanId: 5 }],
    jenisRisiko: [], sumberRisiko: [], kategori: [], areaDampak: [], levelKemungkinan: [{ id: 2, nama: "Jarang Terjadi" }], levelDampak: [], unitKerja: [],
  };
  const result = normalizeRiskAssistDraft({ risiko: "Perumusan masalah bias" }, lists, "Perumusan masalah dipengaruhi persepsi dalam Analisis Kebutuhan Pelatihan (AKP). Ini jarang terjadi.");
  assert.equal(result.prosesBisnis, "7");
  assert.equal(result.kegiatan, "5");
  assert.equal(result.sasaran, "1");
  assert.equal(result.levelKemungkinan, "2");
});

test("numeric API references stay selected and retain their parent relationships", () => {
  const lists = {
    sasaran: [{ id: 2, nama: "Sasaran AKP" }],
    kegiatan: [{ id: 210, nama: "Kegiatan AKP", sasaranId: 2, unitKerjaId: 8 }],
    prosesBisnis: [{ id: 30, nama: "Proses 1: Perumusan masalah dalam Analisis Kebutuhan Pelatihan (AKP)", kegiatanId: 210 }],
    jenisRisiko: [{ id: 1, nama: "Negatif" }], sumberRisiko: [{ id: 1, nama: "Internal" }],
    kategori: [{ id: 6, nama: "Operasional" }], areaDampak: [{ id: 6, nama: "Layanan" }],
    levelKemungkinan: [{ id: 3, nama: "Kadang Terjadi" }], levelDampak: [{ id: 3, nama: "Moderat" }],
    unitKerja: [{ id: 8, nama: "Pusdiklat" }],
  };
  const result = normalizeRiskAssistDraft({ sasaran: "2", kegiatan: "210", prosesBisnis: lists.prosesBisnis[0].nama, jenisRisiko: "Negatif", sumberRisiko: "Internal", kategori: "6", areaDampak: "6", levelKemungkinan: "3", levelDampak: "3", responRisiko: "mengurangi" }, lists, "Risiko pada AKP");
  assert.equal(result.sasaran, "2");
  assert.equal(result.kegiatan, "210");
  assert.equal(result.prosesBisnis, "30");
  assert.equal(result.kategori, "6");
  assert.equal(result.areaDampak, "6");
  assert.equal(result.levelKemungkinan, "3");
  assert.equal(result.levelDampak, "3");
});
