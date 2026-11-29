export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { startOverdueMonitoringReminderScheduler } = await import("@/lib/overdue-reminder-scheduler");
  startOverdueMonitoringReminderScheduler();
}
