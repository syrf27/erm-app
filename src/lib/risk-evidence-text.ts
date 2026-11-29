import { getStorageExtension, isManagedUploadUrl, readFileFromStorage } from "@/lib/storage";

export async function extractManagedEvidence(url: string): Promise<{ status: string; text: string }> {
  if (!isManagedUploadUrl(url)) return { status: "Tautan eksternal: isi belum dapat diverifikasi", text: "" };
  const ext = getStorageExtension(url);
  if (ext !== ".pdf" && ext !== ".txt") return { status: "Format belum didukung untuk ekstraksi teks", text: "" };
  try {
    const buffer = await readFileFromStorage(url);
    if (buffer.length > 5 * 1024 * 1024) return { status: "Berkas lebih dari 5 MB; telaah manual", text: "" };
    if (ext === ".txt") return { status: "Teks terbaca", text: buffer.toString("utf8").slice(0, 6000) };
    const pdf = await import("pdf-parse");
    const parser = new pdf.PDFParse({ data: new Uint8Array(buffer), useSystemFonts: true, disableFontFace: true });
    try {
      const content = await parser.getText();
      const text = (content.text || "").trim().slice(0, 6000);
      return text ? { status: "Teks PDF terbaca", text } : { status: "PDF tanpa lapisan teks; perlu pemeriksaan manual", text: "" };
    } finally { await parser.destroy(); }
  } catch {
    return { status: "Berkas tidak dapat dibaca; perlu pemeriksaan manual", text: "" };
  }
}
