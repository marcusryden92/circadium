-- Every planner row carries a lifecycle state. The constant defaults make the
-- new columns a catalog-only change: existing rows read as ACTIVE, never
-- postponed, with nothing archived, paused or trashed, and no row is rewritten.
--
-- The two state columns are TEXT with a CHECK rather than Postgres enums: a
-- value added to an enum type cannot be used in the transaction that adds it,
-- and Flyway runs each migration in one transaction.
--
-- pausedRemindAt and trashedAt are ISO strings in TEXT, the convention the
-- table already uses for its domain dates and times (deadline,
-- completedStartTime).
ALTER TABLE "Planners"
    ADD COLUMN "lifecycleState" TEXT NOT NULL DEFAULT 'ACTIVE',
    ADD COLUMN "archivedReason" TEXT,
    ADD COLUMN "pausedRemindAt" TEXT,
    ADD COLUMN "postponeCount" INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN "parkPromptOptOut" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "trashedAt" TEXT,
    ADD CONSTRAINT "Planners_lifecycleState_check"
        CHECK ("lifecycleState" IN ('ACTIVE', 'PAUSED', 'PARKED', 'ARCHIVED', 'TRASHED')),
    ADD CONSTRAINT "Planners_archivedReason_check"
        CHECK ("archivedReason" IN ('COMPLETED', 'LET_GO'));
