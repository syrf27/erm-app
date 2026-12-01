import { prisma } from "@/lib/prisma";
import type { InsightStore } from "./leadership-insight";

export function leadershipInsightStore(scopeKey: string, year: number): InsightStore {
  const where = { scopeKey_year: { scopeKey, year } };
  return {
    read: () => prisma.leadershipInsight.findUnique({ where }),
    async claim(token, now, until) {
      await prisma.leadershipInsight.upsert({ where, create: { scopeKey, year }, update: {} });
      const result = await prisma.leadershipInsight.updateMany({
        where: { scopeKey, year, OR: [{ leaseUntil: null }, { leaseUntil: { lte: now } }] },
        data: { leaseToken: token, leaseUntil: until },
      });
      return result.count === 1;
    },
    async save(token, insight) {
      const result = await prisma.leadershipInsight.updateMany({
        where: { scopeKey, year, leaseToken: token, leaseUntil: { gt: new Date() } },
        data: insight,
      });
      return result.count === 1;
    },
    async release(token) {
      await prisma.leadershipInsight.updateMany({
        where: { scopeKey, year, leaseToken: token }, data: { leaseToken: null, leaseUntil: null },
      });
    },
  };
}
