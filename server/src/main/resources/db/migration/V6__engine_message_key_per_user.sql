-- An engine message's id is built from its content (SCHEDULED_OK::3 is "three
-- items placed"), so it is unique within one account and not across accounts.
-- As the sole primary key it let one account's row refuse another account's
-- insert of the same id, which failed that account's whole sync.
--
-- The key becomes (userId, id). Every statement that reads or writes the table
-- already names the user, so nothing else changes. The userId index goes: the
-- new key leads with the same column.
ALTER TABLE "EngineMessages" DROP CONSTRAINT "EngineMessages_pkey";
ALTER TABLE "EngineMessages" ADD CONSTRAINT "EngineMessages_pkey" PRIMARY KEY ("userId", "id");
DROP INDEX "EngineMessages_userId_idx";
