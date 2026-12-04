-- Assistant usage per account and UTC day, in budget units (input-token
-- equivalents, see ai/TokenUsage), plus the raw token counts behind them.
-- Rows go with the account; the monthly ceiling below does not depend on them.
CREATE TABLE "ai_usage_daily" (
    "userId" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "units" BIGINT NOT NULL DEFAULT 0,
    "requests" INTEGER NOT NULL DEFAULT 0,
    "inputTokens" BIGINT NOT NULL DEFAULT 0,
    "cacheWriteTokens" BIGINT NOT NULL DEFAULT 0,
    "cacheReadTokens" BIGINT NOT NULL DEFAULT 0,
    "outputTokens" BIGINT NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ai_usage_daily_pkey" PRIMARY KEY ("userId", "day")
);

ALTER TABLE "ai_usage_daily" ADD CONSTRAINT "ai_usage_daily_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- The app-wide total per UTC month, keyed by the month's first day. No user
-- reference, so deleting an account never gives its spend back.
CREATE TABLE "ai_usage_monthly" (
    "month" DATE NOT NULL,
    "units" BIGINT NOT NULL DEFAULT 0,
    "requests" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ai_usage_monthly_pkey" PRIMARY KEY ("month")
);
