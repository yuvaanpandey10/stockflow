ALTER TABLE "memberships" DROP CONSTRAINT "memberships_invited_role_chk";
--> statement-breakpoint
ALTER TYPE "membership_role" RENAME TO "membership_role_legacy";
--> statement-breakpoint
CREATE TYPE "membership_role" AS ENUM ('owner', 'staff');
--> statement-breakpoint
ALTER TABLE "memberships" ALTER COLUMN "role" DROP DEFAULT;
--> statement-breakpoint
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
--> statement-breakpoint
DROP TYPE "membership_role_legacy";
--> statement-breakpoint
ALTER TABLE "memberships" ALTER COLUMN "role" SET DEFAULT 'staff';
--> statement-breakpoint
ALTER TABLE "memberships"
  ADD CONSTRAINT "memberships_invited_role_chk"
  CHECK ("status" <> 'invited' OR "role" <> 'owner');
