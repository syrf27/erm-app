import { NextRequest, NextResponse } from "next/server";
import { checkPermission } from "@/lib/access-control";
import { safePlainText } from "@/lib/ai-text";
import { configuredGroqKeys, fetchGroq } from "@/lib/groq-client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const GROQ_BASE_URL = (process.env.GROQ_API_BASE_URL || "https://api.groq.com/openai/v1").replace(/\/+$/, "");
const GROQ_MODEL = process.env.GROQ_RISK_ASSIST_MODEL || process.env.GROQ_MODEL || "openai/gpt-oss-20b";

type Candidate = { id: number; nama: string; sasaranId?: number | null; kegiatanId?: number | null };

function candidateText(items: Candidate[], parent?: "sasaranId" | "kegiatanId") {
  return items.slice(0, 1000).filter((item) => item && typeof item.nama === "string").map((item) => `${item.id}: ${item.nama}${parent && item[parent] ? ` (${parent} ${item[parent]})` : ""}`).join("\n");
}

function parseJsonObject(value: string) {
  const fenced = value.match(/```(?:json)?\s*([\s\S]*?)\s*```/i)?.[1] ?? value;
  const start = fenced.indexOf("{");
  const end = fenced.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("AI returned an invalid suggestion");
  return JSON.parse(fenced.slice(start, end + 1));
}

export async function POST(request: NextRequest) {
  try {
    const ipAddress = request.headers.get("x-forwarded-for") || "unknown";
    const userAgent = request.headers.get("user-agent") || "unknown";
    if (!(await checkPermission("identifikasi-risiko", "read", { ipAddress, userAgent }))) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const body = await request.json();
    const description = safePlainText(body?.description, 4000);
    if (!description) return NextResponse.json({ error: "Jelaskan risiko yang ingin dibantu" }, { status: 400 });
    if (!configuredGroqKeys().length) return NextResponse.json({ error: "GROQ_API_KEY belum dikonfigurasi" }, { status: 503 });

    const lists = body?.lists ?? {};
    const system = `Anda adalah asisten manajemen risiko BPS. Buat DRAFT berdasarkan deskripsi pengguna, bukan fakta atau keputusan resmi. Pisahkan pernyataan risiko, penyebab, dan dampak; jangan menyebut preferensi respons sebagai dampak. Semua pilihan referensi harus persis dari daftar yang tersedia. Jika pengguna menyebut proses bisnis, pilih kegiatan/sasaran hanya bila hubungan induknya tersedia dan konsisten. Jika konteks, sumber, area dampak, atau level tidak cukup jelas, kembalikan string kosong; jangan mengarang. Hormati respons risiko yang secara eksplisit diminta pengguna. Kemungkinan dan dampak adalah saran awal berdasar kriteria, bukan hasil penetapan resmi. Kembalikan JSON valid saja tanpa markdown dengan bentuk:
{"risiko":"...","penyebab":"...","dampak":"...","sasaran":"nama atau kosong","kegiatan":"nama atau kosong","prosesBisnis":"nama atau kosong","jenisRisiko":"nama pilihan","sumberRisiko":"nama pilihan","kategori":"nama pilihan","areaDampak":"nama pilihan","levelKemungkinan":"nama pilihan","levelDampak":"nama pilihan","responRisiko":"menerima|menghindari|mengurangi|mentransfer","alasan":"...","catatan":"..."}
Jika konteks tidak jelas, biarkan sasaran/kegiatan/prosesBisnis kosong. Gunakan kalimat singkat dan mudah ditinjau manusia.`;
    const user = `Deskripsi pengguna:\n${description}\n\nDaftar pilihan konteks dan klasifikasi:\nSasaran:\n${candidateText(lists.sasaran ?? [])}\nKegiatan:\n${candidateText(lists.kegiatan ?? [], "sasaranId")}\nProses Bisnis:\n${candidateText(lists.prosesBisnis ?? [], "kegiatanId")}\nJenis Risiko:\n${candidateText(lists.jenisRisiko ?? [])}\nSumber Risiko:\n${candidateText(lists.sumberRisiko ?? [])}\nKategori Risiko:\n${candidateText(lists.kategori ?? [])}\nArea Dampak:\n${candidateText(lists.areaDampak ?? [])}\nLevel Kemungkinan:\n${candidateText(lists.levelKemungkinan ?? [])}\nLevel Dampak:\n${candidateText(lists.levelDampak ?? [])}\n\nPilih hanya hal yang didukung uraian. Jika frasa seperti 'jarang terjadi' sama dengan pilihan level, boleh sarankan level itu sebagai draf. Jika dampak hanya disebut 'tidak terlalu besar' tanpa kriteria yang cukup, jelaskan ketidakpastiannya pada catatan. Respons yang dinyatakan secara eksplisit, misalnya 'menerima risiko', harus diikuti. Pengguna akan memeriksa dan mengubah semua draf.`;

    const response = await fetchGroq(`${GROQ_BASE_URL}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: GROQ_MODEL,
        temperature: 0.2,
        max_completion_tokens: 1200,
        messages: [{ role: "system", content: system }, { role: "user", content: user }],
        ...(GROQ_MODEL.startsWith("openai/gpt-oss-") ? { reasoning_effort: "low" } : {}),
      }),
    });
    if (response.status === 429) {
      const retryAfter = response.headers.get("retry-after");
      return NextResponse.json(
        { error: "Batas penggunaan AI Groq sedang tercapai. Coba lagi beberapa saat." },
        { status: 429, headers: retryAfter ? { "Retry-After": retryAfter } : undefined }
      );
    }
    if (!response.ok) {
      console.error("Risk assistant provider error:", (await response.text()).slice(0, 1000));
      return NextResponse.json({ error: "Layanan AI tidak dapat digunakan saat ini" }, { status: 502 });
    }
    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== "string") throw new Error("Empty AI response");
    return NextResponse.json({ suggestion: parseJsonObject(content), model: GROQ_MODEL });
  } catch (error: any) {
    console.error("Risk assistant error:", error?.message || error);
    return NextResponse.json({ error: "Gagal membuat saran pengisian risiko" }, { status: 500 });
  }
}
