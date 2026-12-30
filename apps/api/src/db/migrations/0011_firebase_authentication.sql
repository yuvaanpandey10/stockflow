ALTER TABLE "users" ADD COLUMN "firebase_uid" varchar(128);
--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "password_hash" DROP NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX "users_firebase_uid_uidx" ON "users" USING btree ("firebase_uid");
