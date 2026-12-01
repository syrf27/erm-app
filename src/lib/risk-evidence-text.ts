import { getStorageExtension, isManagedUploadUrl, readFileFromStorage } from "@/lib/storage";

const MAX_EVIDENCE_BYTES = 5 * 1024 * 1024;
const MAX_EXTRACTED_TEXT = 6000;

function decodeXmlEntities(value: string) {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function textFromWordXml(xml: string) {
  return decodeXmlEntities(xml
    .replace(/<w:tab\b[^>]*\/>/g, "\t")
    .replace(/<w:br\b[^>]*\/?>(?:<\/w:br>)?/g, "\n")
    .replace(/<\/w:p>/g, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/\r/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim());
}

export async function extractDocxText(buffer: Buffer): Promise<string> {
  // A DOCX is a ZIP archive. Inspect only Word XML parts, never execute embedded content.
  if (buffer.subarray(0, 2).toString("ascii") !== "PK") return "";
  const JSZip = (await import("jszip")).default;
  const zip = await JSZip.loadAsync(buffer, { createFolders: false, checkCRC32: false });
  const entries = Object.values(zip.files)
    .filter((entry) => !entry.dir && /^word\/(document|header\d+|footer\d+)\.xml$/i.test(entry.name))
    .sort((a, b) => a.name.localeCompare(b.name));
  let text = "";
  for (const entry of entries) {
    if (text.length >= MAX_EXTRACTED_TEXT) break;
    const part = textFromWordXml(await entry.async("string"));
    if (part) text += `${text ? "\n\n" : ""}${part}`;
  }
  return text.slice(0, MAX_EXTRACTED_TEXT).trim();
}

export async function extractManagedEvidence(url: string): Promise<{ status: string; text: string }> {
  if (!isManagedUploadUrl(url)) return { status: "Tautan eksternal: isi belum dapat diverifikasi", text: "" };
  const ext = getStorageExtension(url);
  if (ext !== ".pdf" && ext !== ".txt" && ext !== ".docx") return { status: "Format belum didukung untuk ekstraksi teks", text: "" };
  try {
    const buffer = await readFileFromStorage(url);
    if (buffer.length > MAX_EVIDENCE_BYTES) return { status: "Berkas lebih dari 5 MB; telaah manual", text: "" };
    if (ext === ".txt") return { status: "Teks terbaca", text: buffer.toString("utf8").slice(0, MAX_EXTRACTED_TEXT) };
    if (ext === ".docx") {
      const text = await extractDocxText(buffer);
      return text ? { status: "Teks DOCX terbaca", text } : { status: "DOCX tanpa teks yang dapat dibaca; perlu pemeriksaan manual", text: "" };
    }
    const pdf = await import("pdf-parse");
    const parser = new pdf.PDFParse({ data: new Uint8Array(buffer), useSystemFonts: true, disableFontFace: true });
    try {
      const content = await parser.getText();
      const text = (content.text || "").trim().slice(0, MAX_EXTRACTED_TEXT);
      return text ? { status: "Teks PDF terbaca", text } : { status: "PDF tanpa lapisan teks; perlu pemeriksaan manual", text: "" };
    } finally { await parser.destroy(); }
  } catch {
    return { status: "Berkas tidak dapat dibaca; perlu pemeriksaan manual", text: "" };
  }
}
