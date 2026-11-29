import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { ZodError } from "zod";
import { checkPermission, getAuthUserContext } from "@/lib/access-control";
import { invalidateResourceCache } from "@/lib/cache";
import { logAudit } from "@/lib/audit-log";
import { submitMonitoring } from "@/lib/pemantauan-service";
import { DomainError } from "@/lib/risk-register-service";
import { isSafeAppUrl } from "@/lib/safe-url";
import { submitPemantauanSchema } from "@/lib/validators";

export async function POST(request: NextRequest) {
  try {
    const allowed =
      (await checkPermission("pemantauan-risiko", "update")) ||
      (await checkPermission("rencana-penanganan", "update"));
    const ctx = await getAuthUserContext();
    const auth = (await cookies()).get("auth")?.value;
    let actor: { email: string; name: string } | null = null;
    try {
      const parsed = JSON.parse(auth ?? "null");
      if (parsed?.email) actor = { email: String(parsed.email), name: String(parsed.name ?? parsed.email) };
    } catch { /* Invalid auth cookie. */ }
    if (!allowed || !ctx || !actor) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const input = submitPemantauanSchema.parse(await request.json());
    if (input.monitoringId != null && input.version == null) {
      return NextResponse.json({ error: "Versi data wajib dikirim." }, { status: 400 });
    }
    if ((input.dokumens ?? []).some((doc) => !isSafeAppUrl(doc.url))) {
      return NextResponse.json({ error: "Tautan dokumen tidak aman." }, { status: 400 });
    }

    const { monitoringId, riskId, tahun, triwulan, version, ...data } = input;
    const { monitoring } = await submitMonitoring({
      monitoringId, riskId, tahun, triwulan, expectedVersion: version,
      actor, data,
    });
    await logAudit({
      userId: actor.email,
      userName: actor.name,
      action: "UPDATE",
      resource: "PemantauanRisiko",
      resourceId: monitoring.id,
      details: {
        aksi: "submit",
        snapshot: {
          targetWaktu: monitoring.targetWaktu,
          targetOutput: monitoring.targetOutput,
          penanggungJawab: monitoring.penanggungJawab,
          keterjadianRisiko: monitoring.keterjadianRisiko,
          realisasiWaktu: monitoring.realisasiWaktu,
          realisasiOutput: monitoring.realisasiOutput,
          kemungkinanLabel: monitoring.kemungkinanLabel,
          dampakLabel: monitoring.dampakLabel,
          besaran: monitoring.besaran,
          dokumens: monitoring.dokumens.map((doc) => ({ title: doc.title, url: doc.url })),
        },
      },
    });
    await invalidateResourceCache("pemantauan-risiko");
    return NextResponse.json(monitoring);
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: "Validation failed", details: error.flatten().fieldErrors }, { status: 400 });
    }
    if (error instanceof DomainError) {
      return NextResponse.json({ error: error.message, details: error.details }, { status: error.status });
    }
    console.error("pemantauan submit error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
