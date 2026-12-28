BEGIN;
LOCK TABLE "User" IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "User" WHERE "githubId" IS NOT NULL OR "avatarUrl" IS NOT NULL OR "passwordHash" IS NULL) THEN
    RAISE EXCEPTION 'Migrate OAuth accounts before removing their identity fields';
  END IF;
END $$;
ALTER TABLE "User"
  ALTER COLUMN "passwordHash" SET NOT NULL,
  DROP COLUMN "githubId",
  DROP COLUMN "avatarUrl";
COMMIT;
