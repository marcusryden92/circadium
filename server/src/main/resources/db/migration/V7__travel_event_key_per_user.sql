-- A travel event's id is built from its two locations and its local start
-- time, with "anywhere" standing in for a side that has no location. Location
-- ids are unique to an account, so a collision needs both sides unset, but the
-- id is still content-built and not unique across accounts by construction.
-- Same change as V6 made for EngineMessages: the key becomes (userId, id), and
-- the userId index goes because the new key leads with the same column.
ALTER TABLE "TravelEvents" DROP CONSTRAINT "TravelEvents_pkey";
ALTER TABLE "TravelEvents" ADD CONSTRAINT "TravelEvents_pkey" PRIMARY KEY ("userId", "id");
DROP INDEX "TravelEvents_userId_idx";
