import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { sanitizeHtml } from "@/lib/server-sanitize";
import {
  createConversationalHelpAnswer,
  getHelpSuggestions,
  isHelpRelatedQuery,
  searchHelpFaqs,
} from "@/lib/help-search";

export const dynamic = "force-dynamic";

const RAG_TUTOR_URL = (process.env.RAG_TUTOR_URL || "https://rag-gojags-risk.vercel.app").replace(/\/+$/, "");
const RAG_TUTOR_SECRET = process.env.RAG_TUTOR_SECRET || "";

async function getAuthenticatedUserEmail() {
  const cookieStore = await cookies();
  const auth = cookieStore.get("auth");
  if (!auth?.value) return null;

  try {
    const parsed = JSON.parse(auth.value);
    return typeof parsed.email === "string" ? parsed.email : null;
  } catch {
    return null;
  }
}

async function getFaqs() {
  return prisma.faq.findMany({
    orderBy: [{ order: "asc" }, { id: "asc" }],
    select: {
      id: true,
      question: true,
      answer: true,
      order: true,
    },
  });
}

async function askRagTutor(question: string) {
  if (!RAG_TUTOR_SECRET) return null;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30_000);

  try {
    const response = await fetch(`${RAG_TUTOR_URL}/v1/tutor/respond`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RAG_TUTOR_SECRET}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ mode: "explain", question, access_scopes: ["public"] }),
      cache: "no-store",
      signal: controller.signal,
    });
    if (!response.ok) return null;
    const data = await response.json();
    if (typeof data?.answer !== "string" || !data.answer.trim()) return null;
    return {
      answer: data.answer.trim(),
      citations: Array.isArray(data.citations) ? data.citations : [],
      sourceSufficiency: data.source_sufficiency ?? null,
      indexVersion: data.index_version ?? null,
    };
  } catch (error) {
    console.warn("RAG tutor unavailable:", error instanceof Error ? error.message : error);
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function GET(request: NextRequest) {
  try {
    const email = await getAuthenticatedUserEmail();
    if (!email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const pathname = searchParams.get("path") ?? undefined;
    const faqs = await getFaqs();

    return NextResponse.json({
      suggestions: getHelpSuggestions(faqs, pathname),
    });
  } catch (error) {
    console.error("help-chat GET error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const email = await getAuthenticatedUserEmail();
    if (!email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const message = typeof body.message === "string" ? body.message.trim() : "";
    const pathname = typeof body.path === "string" ? body.path : undefined;

    if (!message) {
      return NextResponse.json(
        { error: "Pertanyaan belum diisi." },
        { status: 400 }
      );
    }

    if (message.length > 500) {
      return NextResponse.json(
        { error: "Pertanyaan terlalu panjang. Ringkas menjadi maksimal 500 karakter." },
        { status: 400 }
      );
    }

    if (!isHelpRelatedQuery(message)) {
      return NextResponse.json({
        answer:
          "Saya hanya dapat membantu pertanyaan tentang penggunaan gojags risk dan proses manajemen risiko. Silakan tanyakan tentang menu, pengisian risiko, rencana penanganan, pemantauan, pelaporan, dokumen, atau hak akses aplikasi.",
        confidence: "none",
        suggestions: [],
      });
    }

    const rag = await askRagTutor(message);
    if (rag) {
      return NextResponse.json({
        answer: rag.answer,
        confidence: rag.sourceSufficiency === "sufficient" ? "high" : "medium",
        citations: rag.citations,
        source: "rag-tutor",
        indexVersion: rag.indexVersion,
        suggestions: [],
      });
    }

    const faqs = await getFaqs();
    if (faqs.length === 0) {
      return NextResponse.json({
        answer:
          "FAQ aplikasi belum tersedia, jadi saya belum punya panduan yang bisa dijadikan acuan. Admin bisa menambahkan panduan dari menu FAQ.",
        confidence: "none",
        suggestions: [],
      });
    }

    const results = searchHelpFaqs(faqs, message, pathname);
    const best = results[0];
    const suggestions = getHelpSuggestions(faqs, pathname);

    if (!best || best.score < 4) {
      return NextResponse.json({
        answer:
          "Saya belum menemukan panduan yang benar-benar cocok dari FAQ. Mungkin yang kamu maksud salah satu topik di bawah ini?",
        confidence: "low",
        suggestions,
      });
    }

    return NextResponse.json({
      answer: createConversationalHelpAnswer(best),
      confidence: best.score >= 12 ? "high" : "medium",
      matchedFaq: {
        id: best.faq.id,
        question: best.faq.question,
      },
      suggestions: results
        .slice(1, 4)
        .map((result) => sanitizeHtml(result.faq.question).trim())
        .filter(Boolean),
    });
  } catch (error) {
    console.error("help-chat POST error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
