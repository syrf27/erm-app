import { NextRequest, NextResponse } from "next/server";
import { checkPermission, getAuthUserContext, mergeRiskTeamWhere } from "@/lib/access-control";
import { prisma } from "@/lib/prisma";
import { buildLeadershipBriefing } from "@/lib/leadership-briefing";
import { safePlainText } from "@/lib/ai-text";
import { extractManagedEvidence } from "@/lib/risk-evidence-text";
import { evidenceReviewBasis } from "@/lib/pemantauan-ai-review";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const model = process.env.GROQ_RISK_ASSIST_MODEL || process.env.GROQ_MODEL || "openai/gpt-oss-20b";

async function suggest(task: string, facts: unknown) {
  const key = process.env.GROQ_API_KEY;
  if (!key) return { available: false, text: "Penyedia AI belum dikonfigurasi." };
  const base = (process.env.GROQ_API_BASE_URL || "https://api.groq.com/openai/v1").replace(/\/+$/, "");
  const response = await fetch(`${base}/chat/completions`, {
    method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model, temperature: 0.1, max_completion_tokens: 900, messages: [
      { role: "system", content: "Anda asisten manajemen risiko BPS. Jawab bahasa Indonesia singkat. Bedakan fakta dari saran. Jangan mengarang isi dokumen, target, skor, atau ketentuan. Jika bukti hanya berupa judul/URL, nyatakan isi belum dapat diverifikasi. Semua penilaian adalah telaah awal yang harus diverifikasi manusia. Jangan menyatakan risiko turun tanpa hasil pemantauan final." },
      { role: "user", content: `${task}\nData yang tersedia: ${JSON.stringify(facts)}` },
    ] }),
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) return { available: false, text: "Layanan AI sementara tidak tersedia." };
  const payload = await response.json();
  return { available: true, text: safePlainText(payload?.choices?.[0]?.message?.content, 5000) || "AI belum menghasilkan telaah." };
}

async function loadBriefing(ctx: NonNullable<Awaited<ReturnType<typeof getAuthUserContext>>>, year: number) {
  const [risks, matrix, appetiteRow] = await Promise.all([
    prisma.identifikasiRisiko.findMany({
      where: mergeRiskTeamWhere("identifikasi-risiko", { tahun: year, archivedAt: null, statusSiklus: "ACTIVE" }, ctx),
      select: {
        id: true, risiko: true, dampak: true, sasaran: { select: { nama: true } },
        evaluasiRisiko: { select: { residualLevelKemungkinanId: true, residualLevelDampakId: true } },
        rencanaPenanganan: { select: { targetOutput: true, targetWaktu: true, penanggungJawab: true } },
        pemantauans: { where: { tahun: year, status: { not: "SUPERSEDED" } }, orderBy: [{ triwulan: "desc" }, { revision: "desc" }], take: 1,
          select: { status: true, targetOutput: true, targetWaktu: true, realisasiOutput: true, besaran: true, residualAcuan: true,
            aiReviewedAt: true, aiReviewBasis: true, aiEvidenceReview: true, dokumens: { select: { title: true, url: true } } } },
      },
    }),
    prisma.matriksAnalisisRisiko.findMany({ select: { levelKemungkinanId: true, levelDampakId: true, besaran: true } }),
    prisma.seleraRisikoGlobal.findFirst({ orderBy: { id: "desc" }, select: { nilai: true } }),
  ]);
  const scores = new Map(matrix.map((cell) => [`${cell.levelKemungkinanId}:${cell.levelDampakId}`, cell.besaran]));
  const briefing = buildLeadershipBriefing(risks.map((risk) => {
    const evaluation = risk.evaluasiRisiko;
    const monitoring = risk.pemantauans[0];
    const basis = monitoring ? evidenceReviewBasis(monitoring) : null;
    return {
      id: risk.id, risiko: risk.risiko, sasaran: risk.sasaran?.nama ?? null, dampak: risk.dampak,
      residual: evaluation?.residualLevelKemungkinanId != null && evaluation.residualLevelDampakId != null
        ? scores.get(`${evaluation.residualLevelKemungkinanId}:${evaluation.residualLevelDampakId}`) ?? null : null,
      rtp: risk.rencanaPenanganan,
      monitoring: monitoring ? {
        status: monitoring.status, realisasiOutput: monitoring.realisasiOutput,
        evidenceCount: monitoring.dokumens.length,
        evidenceReviewed: Boolean(monitoring.aiReviewedAt && monitoring.aiReviewBasis === basis),
        evidenceReview: monitoring.aiEvidenceReview,
        besaran: monitoring.besaran, residualAcuan: monitoring.residualAcuan,
      } : null,
    };
  }), appetiteRow?.nilai ?? null);
  return { year, generatedAt: new Date().toISOString(), ...briefing };
}

export async function GET(request: NextRequest) {
  if (!await checkPermission("identifikasi-risiko", "read") && !await checkPermission("pemantauan-risiko", "read") && !await checkPermission("rencana-penanganan", "read")) return NextResponse.json({ error: "Access denied" }, { status: 403 });
  const ctx = await getAuthUserContext();
  if (!ctx) return NextResponse.json({ error: "Access denied" }, { status: 403 });
  const year = Number(request.nextUrl.searchParams.get("tahun")) || new Date().getFullYear();
  if (year < 2000 || year > 2100) return NextResponse.json({ error: "Tahun tidak valid" }, { status: 400 });
  return NextResponse.json(await loadBriefing(ctx, year));
}

export async function POST(request: NextRequest) {
  const ctx = await getAuthUserContext();
  if (!ctx) return NextResponse.json({ error: "Access denied" }, { status: 403 });
  const body = await request.json().catch(() => ({}));
  const action = body.action;
  if (action === "summary") {
    if (!await checkPermission("identifikasi-risiko", "read") && !await checkPermission("pemantauan-risiko", "read") && !await checkPermission("rencana-penanganan", "read")) return NextResponse.json({ error: "Access denied" }, { status: 403 });
    const year = Number(body.year) || new Date().getFullYear();
    if (year < 2000 || year > 2100) return NextResponse.json({ error: "Tahun tidak valid" }, { status: 400 });
    const briefing = await loadBriefing(ctx, year);
    const facts = { year, appetite: briefing.appetite, tolerance: briefing.tolerance, coverage: briefing.coverage,
      decisions: briefing.decisions.slice(0, 8).map(({ evidenceReview: _evidenceReview, ...decision }) => decision) };
    return NextResponse.json(await suggest("Susun briefing singkat untuk pimpinan berdasarkan fakta berikut. Jelaskan paling banyak tiga keputusan yang perlu diambil, alasan dan keterkaitan sasaran, serta data yang belum cukup. Cantumkan ID risiko untuk tiap klaim. Jangan menyebut keberhasilan RTP jika belum ada pemantauan final yang dapat dibandingkan. Bila tidak ada keputusan mendesak, katakan demikian dan jelaskan cakupan data.", facts));
  }
  if (action === "rtp-draft") {
    if (!await checkPermission("rencana-penanganan", "read")) return NextResponse.json({ error: "Access denied" }, { status: 403 });
    const facts = { risiko: safePlainText(body.risiko, 1000), penyebab: safePlainText(body.penyebab, 1000), dampak: safePlainText(body.dampak, 1000), pengendalian: safePlainText(body.pengendalian, 1000) };
    if (!facts.risiko) return NextResponse.json({ error: "Isi risiko terlebih dahulu" }, { status: 400 });
    return NextResponse.json(await suggest("Berikan 2-3 alternatif RTP yang menyasar penyebab atau dampak, target output yang dapat dibuktikan dan bukti yang diperlukan. Ini draf untuk diperiksa; jangan tentukan skor atau tanggal tanpa kriteria/data.", facts));
  }
  if (action === "rtp") {
    if (!await checkPermission("rencana-penanganan", "read")) return NextResponse.json({ error: "Access denied" }, { status: 403 });
    const riskId = Number(body.riskId);
    if (!Number.isInteger(riskId) || riskId <= 0) return NextResponse.json({ error: "Risk ID tidak valid" }, { status: 400 });
    const risk = await prisma.identifikasiRisiko.findFirst({ where: mergeRiskTeamWhere("identifikasi-risiko", { id: riskId }, ctx), select: { risiko: true, penyebab: true, dampak: true, rencanaPenanganan: { select: { rencanaTidakPenanganan: true, targetOutput: true } } } });
    if (!risk) return NextResponse.json({ error: "Risiko tidak ditemukan" }, { status: 404 });
    return NextResponse.json(await suggest("Usulkan 2-3 RTP tambahan yang menyasar penyebab atau dampak. Jelaskan target output yang bisa dibuktikan, evidence yang diperlukan, dan batasan informasi. Jangan otomatis mengisi atau menyimpan RTP.", risk));
  }
  if (action === "evidence") {
    if (!await checkPermission("pemantauan-risiko", "read") && !await checkPermission("rencana-penanganan", "read")) return NextResponse.json({ error: "Access denied" }, { status: 403 });
    const riskId = Number(body.riskId);
    if (!Number.isInteger(riskId) || riskId <= 0) return NextResponse.json({ error: "Risk ID tidak valid" }, { status: 400 });
    const risk = await prisma.identifikasiRisiko.findFirst({ where: { id: riskId }, select: { risiko: true, rencanaPenanganan: { select: { targetOutput: true, targetWaktu: true } } } });
    if (!risk) return NextResponse.json({ error: "Risiko tidak ditemukan" }, { status: 404 });
    const monitoringId = Number(body.monitoringId);
    const stored = Number.isInteger(monitoringId) && monitoringId > 0 ? await prisma.pemantauanRisiko.findFirst({ where: { id: monitoringId, riskId }, select: { id: true, status: true, targetOutput: true, targetWaktu: true, realisasiOutput: true, dokumens: { select: { id: true, title: true, url: true } } } }) : null;
    if (Number.isInteger(monitoringId) && monitoringId > 0 && !stored) return NextResponse.json({ error: "Pemantauan tidak ditemukan" }, { status: 404 });
    const extracted = await Promise.all((stored?.dokumens ?? []).slice(0, 10).map(async (doc) => ({ id: doc.id, title: doc.title, ...(await extractManagedEvidence(doc.url)) })));
    const unsaved = !stored && Array.isArray(body.evidence) ? await Promise.all(body.evidence.slice(0, 10).map(async (d: { title?: unknown; url?: unknown }) => {
      const title = safePlainText(d?.title, 200);
      const url = typeof d?.url === "string" ? d.url : "";
      return { title, ...(url ? await extractManagedEvidence(url) : { status: "Belum diunggah; isi belum dapat ditelaah", text: "" }) };
    })) : [];
    const evidence = [...extracted, ...unsaved];
    const facts = { risk: risk.risiko, target: stored ? { targetOutput: stored.targetOutput, targetWaktu: stored.targetWaktu } : risk.rencanaPenanganan, realization: stored?.realisasiOutput ?? safePlainText(body.realisasiOutput, 3000), evidence };
    const result = await suggest("Telaah kesesuaian target output dan realisasi. Gunakan hanya teks bukti yang terbaca; metadata tidak membuktikan isi dokumen. Sebutkan kekurangan dan apa yang perlu diverifikasi sebelum pengajuan. Nyatakan secara eksplisit bila kesesuaian belum dapat dipastikan.", facts);
    const evidenceStatus = evidence.map(({ title, status }) => ({ title, status }));
    const statusText = evidenceStatus.map(({ title, status }) => `• ${title}: ${status}`).join("\n");
    const reviewText = `${result.text}${statusText ? `\n\nStatus pembacaan bukti:\n${statusText}` : ""}`;
    if (result.available && stored && ["DRAFT", "RETURNED", "SUBMITTED"].includes(stored.status) && await checkPermission("pemantauan-risiko", "update")) {
      const basis = evidenceReviewBasis({ targetOutput: stored.targetOutput, targetWaktu: stored.targetWaktu, realisasiOutput: stored.realisasiOutput, dokumens: stored.dokumens });
      const current = await prisma.pemantauanRisiko.findUnique({ where: { id: stored.id }, select: { targetOutput: true, targetWaktu: true, realisasiOutput: true, dokumens: { select: { title: true, url: true } } } });
      if (current && basis === evidenceReviewBasis(current)) {
        await prisma.pemantauanRisiko.updateMany({ where: { id: stored.id, status: { in: ["DRAFT", "RETURNED", "SUBMITTED"] } }, data: { aiEvidenceReview: reviewText, aiReviewBasis: basis, aiReviewedAt: new Date() } });
      }
    }
    return NextResponse.json({ ...result, reviewText, evidenceStatus });
  }
  return NextResponse.json({ error: "Aksi tidak dikenal" }, { status: 400 });
}
