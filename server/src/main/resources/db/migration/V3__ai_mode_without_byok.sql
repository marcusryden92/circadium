-- The assistant runs on the app's own Anthropic key, so an account that had
-- switched the assistant on keeps it on under the remaining "on" value.
UPDATE "users" SET "ai_mode" = 'MANAGED' WHERE "ai_mode" = 'BYOK';

-- Postgres cannot drop a value from an enum type, so the type is rebuilt.
-- "users"."ai_mode" is its only column.
ALTER TYPE "AiMode" RENAME TO "AiMode_old";
CREATE TYPE "AiMode" AS ENUM ('MANAGED', 'OFF');
ALTER TABLE "users"
    ALTER COLUMN "ai_mode" TYPE "AiMode" USING "ai_mode"::text::"AiMode";
DROP TYPE "AiMode_old";
