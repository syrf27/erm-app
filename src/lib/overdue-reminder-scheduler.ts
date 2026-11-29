import { runOverdueMonitoringReminderJob } from "@/lib/overdue-monitoring-reminders";

const DEFAULT_INTERVAL_MINUTES = 60;
const MINIMUM_INTERVAL_MINUTES = 5;
const INITIAL_DELAY_MS = 10_000;

type SchedulerGlobal = typeof globalThis & {
  __overdueMonitoringReminderScheduler?: ReturnType<typeof setInterval>;
};

async function executeJob() {
  try {
    const result = await runOverdueMonitoringReminderJob();
    console.info("[overdue-monitoring-reminder] job completed", result);
  } catch (error) {
    console.error("[overdue-monitoring-reminder] job failed", error);
  }
}

export function startOverdueMonitoringReminderScheduler() {
  // Vercel Functions do not remain alive between requests. Production on
  // Vercel is driven by the Cron Job declared in vercel.json instead.
  if (process.env.VERCEL === "1") return;
  if (process.env.OVERDUE_REMINDER_ENABLED === "false") return;
  const schedulerGlobal = globalThis as SchedulerGlobal;
  if (schedulerGlobal.__overdueMonitoringReminderScheduler) return;

  const configured = Number(process.env.OVERDUE_REMINDER_INTERVAL_MINUTES ?? DEFAULT_INTERVAL_MINUTES);
  const intervalMinutes = Number.isFinite(configured) ? Math.max(MINIMUM_INTERVAL_MINUTES, configured) : DEFAULT_INTERVAL_MINUTES;
  const initialTimer = setTimeout(executeJob, INITIAL_DELAY_MS);
  initialTimer.unref?.();

  const interval = setInterval(executeJob, intervalMinutes * 60_000);
  interval.unref?.();
  schedulerGlobal.__overdueMonitoringReminderScheduler = interval;
}
