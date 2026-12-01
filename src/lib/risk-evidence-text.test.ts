import assert from "node:assert/strict";
import { test } from "node:test";
import JSZip from "jszip";
import { extractDocxText } from "./risk-evidence-text";

test("mengekstrak isi utama, tabel, header, dan entity dari DOCX", async () => {
  const zip = new JSZip();
  zip.file("word/document.xml", `<?xml version="1.0"?><w:document xmlns:w="urn:test"><w:body>
    <w:p><w:r><w:t>Laporan Pengecekan BMN</w:t></w:r></w:p>
    <w:tbl><w:tr><w:tc><w:p><w:r><w:t>Target output</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Laporan pengecekan</w:t></w:r></w:p></w:tc></w:tr></w:tbl>
    <w:p><w:r><w:t>Temuan &amp; tindak lanjut</w:t></w:r></w:p>
  </w:body></w:document>`);
  zip.file("word/header1.xml", `<w:hdr xmlns:w="urn:test"><w:p><w:r><w:t>Semester I 2026</w:t></w:r></w:p></w:hdr>`);
  const text = await extractDocxText(Buffer.from(await zip.generateAsync({ type: "nodebuffer" })));
  assert.match(text, /Laporan Pengecekan BMN/);
  assert.match(text, /Target output/);
  assert.match(text, /Laporan pengecekan/);
  assert.match(text, /Temuan & tindak lanjut/);
  assert.match(text, /Semester I 2026/);
});

test("menolak arsip non-DOCX tanpa melempar error", async () => {
  assert.equal(await extractDocxText(Buffer.from("bukan zip")), "");
});
