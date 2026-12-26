ALTER TABLE "memberships" DROP CONSTRAINT "memberships_invited_role_chk";
ALTER TYPE "membership_role" RENAME TO "membership_role_legacy";
CREATE TYPE "membership_role" AS ENUM ('owner', 'staff');
ALTER TABLE "memberships" ALTER COLUMN "role" DROP DEFAULT;
ALTER TABLE "memberships"
  ALTER COLUMN "role" TYPE "membership_role"
  USING (
    CASE
      WHEN "status"::text = 'invited'
        AND "role"::text IN ('admin', 'manager') THEN 'staff'
      WHEN "role"::text IN ('admin', 'manager') THEN 'owner'
      ELSE "role"::text
    END
  )::"membership_role";
DROP TYPE "membership_role_legacy";
ALTER TABLE "memberships" ALTER COLUMN "role" SET DEFAULT 'staff';
ALTER TABLE "memberships"
  ADD CONSTRAINT "memberships_invited_role_chk"
  CHECK ("status" <> 'invited' OR "role" <> 'owner');
