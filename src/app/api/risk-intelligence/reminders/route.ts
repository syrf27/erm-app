import { NextRequest, NextResponse } from "next/server";
import { getAuthUserContext, isAdminRole } from "@/lib/access-control";
import { prisma } from "@/lib/prisma";
import { parseTargetDate } from "@/lib/risk-intelligence";
import { sendRtpWhatsAppReminder } from "@/lib/whatsapp-notification";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const INTERVAL_DAYS = 7;
const MAX_SENDS = 20;

async function authorized(request: NextRequest) {
  const secret = process.env.REMINDER_JOB_SECRET;
  const provided = request.headers.get("x-reminder-secret");
  if (secret && provided && secret === provided) return true;
  const ctx = await getAuthUserContext();
  return Boolean(ctx && isAdminRole(ctx.roleName));
}

async function duePlans() {
  const today = Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate());
  const cutoff = new Date(Date.now() - INTERVAL_DAYS * 86400000);
  const year = new Date().getUTCFullYear();
  const plans = await prisma.rencanaPenanganan.findMany({
    where: { identifikasiRisiko: { tahun: year, archivedAt: null, statusSiklus: "ACTIVE" }, targetWaktu: { not: null } },
    select: { id: true, targetWaktu: true, identifikasiRisiko: { select: { id: true, risiko: true, pemantauans: { where: { tahun: year, status: { not: "SUPERSEDED" } }, orderBy: [{ triwulan: "desc" }, { revision: "desc" }], take: 1, select: { status: true } } } }, reminderLogs: { where: { channel: "whatsapp", status: "sent", sentBy: "risk-intelligence-job", createdAt: { gte: cutoff } }, select: { id: true }, take: 1 } },
    take: 1000,
  });
  return plans.flatMap((plan) => {
    const due = parseTargetDate(plan.targetWaktu);
    if (!due || plan.reminderLogs.length || plan.identifikasiRisiko.pemantauans[0]?.status === "FINAL") return [];
    const days = Math.round((due.getTime() - today) / 86400000);
    if (days > 14 || days < -30) return [];
    return [{ id: plan.id, riskId: plan.identifikasiRisiko.id, risk: plan.identifikasiRisiko.risiko, targetWaktu: plan.targetWaktu, days }];
  }).sort((a, b) => a.days - b.days).slice(0, MAX_SENDS);
}

export async function GET(request: NextRequest) {
  if (!await authorized(request)) return NextResponse.json({ error: "Access denied" }, { status: 403 });
  return NextResponse.json({ plans: await duePlans(), intervalDays: INTERVAL_DAYS, maxSends: MAX_SENDS });
}

export async function POST(request: NextRequest) {
  if (!await authorized(request)) return NextResponse.json({ error: "Access denied" }, { status: 403 });
  const plans = await duePlans();
  const results = [];
  for (const plan of plans) {
    try {
      const delivery = await sendRtpWhatsAppReminder(plan.id);
      const logs = delivery.deliveryLogs ?? [];
      if (logs.length) {
        await prisma.reminderLog.createMany({ data: logs.map((log) => ({
          rencanaPenangananId: plan.id, channel: "whatsapp", recipientName: log.recipientName,
          recipientPhone: log.recipientPhone, recipientSource: log.recipientSource,
          status: log.status, providerMessageId: log.providerMessageId, error: log.error,
          sentBy: "risk-intelligence-job",
        })) });
      }
      results.push({ riskId: plan.riskId, sent: delivery.sent, skipped: delivery.skipped, configured: delivery.configured, errors: delivery.errors });
    } catch (error) {
      results.push({ riskId: plan.riskId, sent: 0, error: error instanceof Error ? error.message : "Pengiriman gagal" });
    }
  }
  return NextResponse.json({ processed: plans.length, results });
}
