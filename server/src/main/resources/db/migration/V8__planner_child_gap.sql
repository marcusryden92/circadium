-- A goal's gap between steps: the minimum break, in minutes, the scheduler
-- keeps between consecutive direct children of the row. Nullable with no
-- default, so adding it is a catalog-only change and every existing row reads
-- as "no gap".
ALTER TABLE "Planners"
    ADD COLUMN "childGapMinutes" INTEGER;
