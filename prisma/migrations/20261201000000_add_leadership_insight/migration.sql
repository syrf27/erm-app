CREATE TABLE "LeadershipInsight" (
    "id" SERIAL NOT NULL,
    "scopeKey" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "text" TEXT,
    "sourceHash" TEXT,
    "dataAsOf" TIMESTAMP(3),
    "sourceCheckedAt" TIMESTAMP(3),
    "generatedAt" TIMESTAMP(3),
    "model" TEXT,
    "leaseToken" TEXT,
    "leaseUntil" TIMESTAMP(3),
    CONSTRAINT "LeadershipInsight_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "LeadershipInsight_scopeKey_year_key" ON "LeadershipInsight"("scopeKey", "year");
ALTER TABLE "LeadershipInsight" ENABLE ROW LEVEL SECURITY;
