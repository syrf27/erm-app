import { NextRequest, NextResponse } from "next/server";
import { getAuthUserContext } from "@/lib/access-control";
import { configuredGroqKeys, fetchGroq } from "@/lib/groq-client";
import { MAX_TUTOR_AUDIO_BYTES, normalizeTutorTranscript, validateTutorAudio } from "@/lib/tutor-voice";

export const runtime = "nodejs";
export const maxDuration = 60;

const GROQ_BASE_URL = (process.env.GROQ_API_BASE_URL || "https://api.groq.com/openai/v1").replace(/\/+$/, "");

export async function POST(request: NextRequest) {
  if (!await getAuthUserContext()) {
    return NextResponse.json({ error: "Silakan login kembali untuk menggunakan mikrofon." }, { status: 401 });
  }

  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_TUTOR_AUDIO_BYTES + 16_384) {
    return NextResponse.json({ error: "Rekaman terlalu besar. Coba rekam pertanyaan yang lebih singkat." }, { status: 413 });
  }
  if (!request.headers.get("content-type")?.startsWith("multipart/form-data")) {
    return NextResponse.json({ error: "Kirim rekaman sebagai formulir audio." }, { status: 415 });
  }

  if (!configuredGroqKeys().length) return NextResponse.json({ error: "Transkripsi suara belum dikonfigurasi." }, { status: 503 });

  try {
    const form = await request.formData();
    const audio = form.get("audio");
    if (!(audio instanceof File)) {
      return NextResponse.json({ error: "Rekaman tidak ditemukan." }, { status: 400 });
    }
    const validationError = validateTutorAudio(audio);
    if (validationError) {
      return NextResponse.json({ error: validationError }, { status: audio.size > MAX_TUTOR_AUDIO_BYTES ? 413 : 400 });
    }

    const upstream = new FormData();
    upstream.set("file", audio, audio.name);
    upstream.set("model", "whisper-large-v3-turbo");
    upstream.set("language", "id");
    upstream.set("response_format", "json");
    upstream.set("prompt", "Manajemen risiko BPS. MR, UMR, RTP, Pusdiklat, risiko residual, selera risiko.");

    const response = await fetchGroq(`${GROQ_BASE_URL}/audio/transcriptions`, {
      method: "POST",
      body: upstream,
      signal: AbortSignal.timeout(35_000),
      cache: "no-store",
    });
    if (response.status === 429) {
      const retryAfter = response.headers.get("retry-after");
      return NextResponse.json(
        { error: "Batas transkripsi suara sedang tercapai. Coba lagi beberapa saat." },
        { status: 429, headers: retryAfter ? { "Retry-After": retryAfter } : undefined }
      );
    }
    if (!response.ok) {
      console.warn("Tutor voice transcription provider status:", response.status);
      return NextResponse.json({ error: "Transkripsi belum tersedia. Ketik pertanyaan Anda untuk melanjutkan." }, { status: 502 });
    }

    const payload = await response.json();
    const transcript = normalizeTutorTranscript(payload?.text);
    if (!transcript) {
      return NextResponse.json({ error: "Ucapan belum terbaca atau terlalu panjang. Coba rekam lebih singkat." }, { status: 422 });
    }
    return NextResponse.json({ transcript }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.warn("Tutor voice transcription failed:", error instanceof Error ? error.name : "unknown");
    return NextResponse.json({ error: "Transkripsi gagal. Ketik pertanyaan Anda atau coba lagi." }, { status: 502 });
  }
}
