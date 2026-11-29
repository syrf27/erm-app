import { prisma } from "@/lib/prisma";

const MONTHS: Record<string, number> = {
  januari: 1,
  februari: 2,
  maret: 3,
  april: 4,
  mei: 5,
  juni: 6,
  juli: 7,
  agustus: 8,
  september: 9,
  oktober: 10,
  november: 11,
  desember: 12,
};

export type DateParts = { year: number; month: number; day: number };
export type RtpDeadlineStatus = "upcoming" | "due-today" | "overdue";

const REMINDER_WINDOW_DAYS = 7;

export type OverdueReminderCandidate = {
  planId: number;
  riskId: number;
  risk: string;
  targetWaktu: string;
  dueDate: string;
  deadlineStatus: RtpDeadlineStatus;
  daysUntilDue: number;
  daysOverdue: number;
  recipientIds: number[];
};

function daysInMonth(year: number, month: number) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function validDate(parts: DateParts | null): DateParts | null {
  if (!parts || parts.month < 1 || parts.month > 12 || parts.day < 1 || parts.day > daysInMonth(parts.year, parts.month)) return null;
  return parts;
}

export function parseRtpTargetDate(value: string | null | undefined): DateParts | null {
  const text = value?.trim().toLowerCase();
  if (!text) return null;

  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text);
  if (iso) return validDate({ year: Number(iso[1]), month: Number(iso[2]), day: Number(iso[3]) });

  const local = /^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/.exec(text);
  if (local) return validDate({ year: Number(local[3]), month: Number(local[2]), day: Number(local[1]) });

  const monthYear = /^([a-z]+)\s+(\d{4})$/.exec(text);
  if (monthYear && MONTHS[monthYear[1]]) {
    const month = MONTHS[monthYear[1]];
    const year = Number(monthYear[2]);
    return { year, month, day: daysInMonth(year, month) };
  }

  const quarter = /^(?:tw|triwulan)\s*([1-4]|i{1,3}|iv)\s+(\d{4})$/.exec(text);
  if (quarter) {
    const quarterValue = ({ i: 1, ii: 2, iii: 3, iv: 4 } as Record<string, number>)[quarter[1]] ?? Number(quarter[1]);
    const month = quarterValue * 3;
    const year = Number(quarter[2]);
    return { year, month, day: daysInMonth(year, month) };
  }

  if (/^\d{4}$/.test(text)) return { year: Number(text), month: 12, day: 31 };
  return null;
}

function asUtcDay(parts: DateParts) {
  return Date.UTC(parts.year, parts.month - 1, parts.day);
}

export function getRtpDeadlineTiming(due: DateParts, today: DateParts, reminderWindowDays = REMINDER_WINDOW_DAYS) {
  const daysUntilDue = Math.round((asUtcDay(due) - asUtcDay(today)) / 86_400_000);
  if (daysUntilDue > reminderWindowDays) return null;
  if (daysUntilDue < 0) {
    return { deadlineStatus: "overdue" as const, daysUntilDue: 0, daysOverdue: Math.abs(daysUntilDue) };
  }
  if (daysUntilDue === 0) {
    return { deadlineStatus: "due-today" as const, daysUntilDue: 0, daysOverdue: 0 };
  }
  return { deadlineStatus: "upcoming" as const, daysUntilDue, daysOverdue: 0 };
}

export function jakartaDateParts(now = new Date()): DateParts {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return { year: Number(value.year), month: Number(value.month), day: Number(value.day) };
}

export function isMonitoringHandled(input: {
  planRealisasiOutput?: string | null;
  planRealisasiWaktu?: string | null;
  monitoring?: { status: string; realisasiOutput: string | null; realisasiWaktu: string | null } | null;
}) {
  const monitoring = input.monitoring;
  if (monitoring && monitoring.status !== "SUPERSEDED") {
    // A draft or returned submission is not complete even when realization
    // fields were filled previously. It still requires action from the sender.
    return monitoring.status === "SUBMITTED" || monitoring.status === "FINAL";
  }
  return Boolean(input.planRealisasiOutput?.trim() || input.planRealisasiWaktu?.trim());
}

function normalizeResponsibility(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

export function responsibilityMatchesTeam(responsibility: string | null | undefined, team: { nama: string; kode: string }) {
  if (!responsibility?.trim()) return false;
  const responsible = normalizeResponsibility(responsibility);
  const name = normalizeResponsibility(team.nama);
  const code = normalizeResponsibility(team.kode);
  if (responsible.includes(name) || responsible.includes(code)) return true;

  // PTIP is the commonly used alias for the technology/information and
  // learning team, while its master-data name may be written in full.
  if (/(^| )ptip( |$)/.test(responsible)) {
    const combined = `${name} ${code}`;
    return combined.includes("teknologi informasi") && combined.includes("pembelajaran");
  }
  return false;
}

export async function findOverdueReminderCandidates(now = new Date()): Promise<{ candidates: OverdueReminderCandidate[]; skippedInvalidDates: number }> {
  const today = jakartaDateParts(now);
  const plans = await prisma.rencanaPenanganan.findMany({
    where: {
      targetWaktu: { not: null },
      identifikasiRisiko: { archivedAt: null, statusSiklus: "ACTIVE" },
    },
    select: {
      id: true,
      targetWaktu: true,
      penanggungJawab: true,
      realisasiOutput: true,
      realisasiWaktu: true,
      identifikasiRisiko: {
        select: {
          id: true,
          risiko: true,
          team: { select: { users: { select: { userId: true } } } },
          pemantauans: {
            where: { status: { not: "SUPERSEDED" } },
            orderBy: [{ tahun: "desc" }, { triwulan: "desc" }, { revision: "desc" }],
            take: 1,
            select: { status: true, realisasiOutput: true, realisasiWaktu: true, createdBy: true, submittedBy: true },
          },
        },
      },
    },
    take: 2000,
  });

  const responsibleIdentities = Array.from(new Set(plans.flatMap((plan) => [
    plan.penanggungJawab,
    plan.identifikasiRisiko.pemantauans[0]?.createdBy,
    plan.identifikasiRisiko.pemantauans[0]?.submittedBy,
  ]).filter((value): value is string => Boolean(value?.trim()))));
  const recipientUsers = await prisma.user.findMany({
    where: {
      OR: [
        { role: { name: { equals: "Admin", mode: "insensitive" } } },
        ...(responsibleIdentities.length ? [
          { email: { in: responsibleIdentities } },
          { name: { in: responsibleIdentities } },
        ] : []),
      ],
    },
    select: { id: true, email: true, name: true, role: { select: { name: true } } },
  });
  const teams = await prisma.team.findMany({
    select: { id: true, nama: true, kode: true, users: { select: { userId: true } } },
  });
  const adminIds = recipientUsers.filter((user) => user.role.name.trim().toLowerCase() === "admin").map((user) => user.id);

  let skippedInvalidDates = 0;
  const candidates = plans.flatMap((plan): OverdueReminderCandidate[] => {
    const due = parseRtpTargetDate(plan.targetWaktu);
    if (!due) {
      skippedInvalidDates += 1;
      return [];
    }
    const timing = getRtpDeadlineTiming(due, today);
    if (!timing) return [];
    if (isMonitoringHandled({
      planRealisasiOutput: plan.realisasiOutput,
      planRealisasiWaktu: plan.realisasiWaktu,
      monitoring: plan.identifikasiRisiko.pemantauans[0] ?? null,
    })) return [];

    const identities = [
      plan.penanggungJawab,
      plan.identifikasiRisiko.pemantauans[0]?.createdBy,
      plan.identifikasiRisiko.pemantauans[0]?.submittedBy,
    ].filter((value): value is string => Boolean(value?.trim())).map((value) => value.trim().toLowerCase());
    const directRecipientIds = recipientUsers
      .filter((user) => identities.includes(user.email.trim().toLowerCase()) || identities.includes(user.name.trim().toLowerCase()))
      .map((user) => user.id);
    const responsibleTeamRecipientIds = teams
      .filter((team) => responsibilityMatchesTeam(plan.penanggungJawab, team))
      .flatMap((team) => team.users.map((membership) => membership.userId));
    const recipientIds = Array.from(new Set([
      ...plan.identifikasiRisiko.team?.users.map((membership) => membership.userId) ?? [],
      ...responsibleTeamRecipientIds,
      ...directRecipientIds,
      ...adminIds,
    ]));
    if (!recipientIds.length) return [];

    return [{
      planId: plan.id,
      riskId: plan.identifikasiRisiko.id,
      risk: plan.identifikasiRisiko.risiko,
      targetWaktu: plan.targetWaktu!,
      dueDate: `${due.year}-${String(due.month).padStart(2, "0")}-${String(due.day).padStart(2, "0")}`,
      ...timing,
      recipientIds,
    }];
  });

  return { candidates, skippedInvalidDates };
}

export async function runOverdueMonitoringReminderJob(options: { now?: Date; dryRun?: boolean } = {}) {
  const now = options.now ?? new Date();
  const today = jakartaDateParts(now);
  const dayBucket = `${today.year}${String(today.month).padStart(2, "0")}${String(today.day).padStart(2, "0")}`;
  const { candidates, skippedInvalidDates } = await findOverdueReminderCandidates(now);
  const notifications = candidates.flatMap((candidate) => candidate.recipientIds.map((userId) => {
    const title = candidate.deadlineStatus === "overdue"
      ? "RTP melewati target waktu"
      : candidate.deadlineStatus === "due-today"
        ? "RTP jatuh tempo hari ini"
        : "RTP mendekati target waktu";
    const timingText = candidate.deadlineStatus === "overdue"
      ? `telah melewati target ${candidate.targetWaktu} (${candidate.daysOverdue} hari)`
      : candidate.deadlineStatus === "due-today"
        ? `mencapai target waktu ${candidate.targetWaktu} hari ini`
        : `akan mencapai target ${candidate.targetWaktu} dalam ${candidate.daysUntilDue} hari (H-${candidate.daysUntilDue})`;
    return {
      userId,
      title,
      body: `Rencana penanganan risiko “${candidate.risk}” ${timingText} dan belum memiliki hasil pemantauan yang selesai atau disetujui.`,
      url: "/pemantauan-risiko",
      dedupeKey: `rtp-deadline:${candidate.planId}:${userId}:${dayBucket}`,
    };
  }));

  let notificationsCreated = 0;
  if (!options.dryRun && notifications.length) {
    const result = await prisma.notification.createMany({ data: notifications, skipDuplicates: true });
    notificationsCreated = result.count;
  }

  return {
    checkedAt: now.toISOString(),
    dueSoonPlans: candidates.filter((candidate) => candidate.deadlineStatus !== "overdue").length,
    overduePlans: candidates.filter((candidate) => candidate.deadlineStatus === "overdue").length,
    notificationAttempts: notifications.length,
    notificationsCreated,
    skippedInvalidDates,
    dryRun: Boolean(options.dryRun),
  };
}
