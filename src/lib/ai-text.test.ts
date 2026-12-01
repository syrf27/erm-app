import assert from "node:assert/strict";
import { test } from "node:test";
import { safeAiResponseText } from "./ai-text";

test("mempertahankan struktur Markdown dan menormalkan entity dari respons AI", () => {
  const output = safeAiResponseText("**Fakta:**\n\n1\\. Laporan &amp; bukti\n\n• Periksa &lt;dokumen&gt;", 5000);
  assert.equal(output, "**Fakta:**\n\n1. Laporan & bukti\n\n• Periksa <dokumen>");
});

test("menghapus markup yang tidak aman tanpa menghapus baris baru", () => {
  const output = safeAiResponseText("**Kesimpulan**\n<script>alert(1)</script>\n• Telaah selesai", 5000);
  assert.equal(output, "**Kesimpulan**\n\n• Telaah selesai");
});
