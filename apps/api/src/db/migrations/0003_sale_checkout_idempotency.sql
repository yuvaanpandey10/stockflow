ALTER TABLE "sales" ADD COLUMN "idempotency_key" varchar(255);
--> statement-breakpoint
ALTER TABLE "sales" ADD COLUMN "request_hash" varchar(64);
--> statement-breakpoint
CREATE UNIQUE INDEX "sales_organization_idempotency_key_unique" ON "sales" USING btree ("organization_id", "idempotency_key") WHERE "idempotency_key" IS NOT NULL;
