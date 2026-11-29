import { NextRequest, NextResponse } from "next/server";
import { getAuthUserContext, isAdminRole } from "@/lib/access-control";
import { findOverdueReminderCandidates, runOverdueMonitoringReminderJob } from "@/lib/overdue-monitoring-reminders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function authorized(request: NextRequest) {
  const secret = process.env.REMINDER_JOB_SECRET;
  const provided = request.headers.get("x-reminder-secret");
  if (secret && provided && secret === provided) return true;
  const ctx = await getAuthUserContext();
  return Boolean(ctx && isAdminRole(ctx.roleName));
}

function isVercelCronRequest(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  return Boolean(secret && request.headers.get("authorization") === `Bearer ${secret}`);
}

export async function GET(request: NextRequest) {
  if (isVercelCronRequest(request)) {
    return NextResponse.json(await runOverdueMonitoringReminderJob());
  }
  if (!await authorized(request)) return NextResponse.json({ error: "Access denied" }, { status: 403 });
  const result = await findOverdueReminderCandidates();
  return NextResponse.json({
    plans: result.candidates.map(({ recipientIds, ...plan }) => ({ ...plan, recipientCount: recipientIds.length })),
    skippedInvalidDates: result.skippedInvalidDates,
    channel: "in-app",
    automatic: true,
  });
}

export async function POST(request: NextRequest) {
  if (!await authorized(request)) return NextResponse.json({ error: "Access denied" }, { status: 403 });
  return NextResponse.json(await runOverdueMonitoringReminderJob());
}
