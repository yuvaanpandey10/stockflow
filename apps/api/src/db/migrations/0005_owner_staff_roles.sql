ALTER TABLE "memberships" DROP CONSTRAINT "memberships_invited_role_chk";
ALTER TYPE "membership_role" RENAME TO "membership_role_legacy";
CREATE TYPE "membership_role" AS ENUM ('owner', 'staff');
ALTER TABLE "memberships" ALTER COLUMN "role" DROP DEFAULT;
UPDATE "memberships"
SET "role" = CASE WHEN "status" = 'invited' THEN 'staff'::"membership_role" ELSE 'owner'::"membership_role" END
WHERE "role" IN ('admin', 'manager');
ALTER TABLE "memberships"
  ALTER COLUMN "role" TYPE "membership_role"
  USING ("role"::text::"membership_role");
DROP TYPE "membership_role_legacy";
ALTER TABLE "memberships" ALTER COLUMN "role" SET DEFAULT 'staff';
ALTER TABLE "memberships"
  ADD CONSTRAINT "memberships_invited_role_chk"
  CHECK ("status" <> 'invited' OR "role" <> 'owner');
