ALTER TABLE "sales" ADD COLUMN "subtotal_minor" bigint DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE "sales" ADD COLUMN "tax_minor" bigint DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE "sales" ADD COLUMN "tax_rate_basis_points" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE "sales" ADD COLUMN "tax_inclusive" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
UPDATE "sales" SET "subtotal_minor" = "total_minor" WHERE "subtotal_minor" = 0 AND "total_minor" > 0;
--> statement-breakpoint
ALTER TABLE "sales" ADD CONSTRAINT "sales_tax_rate_range_chk" CHECK ("sales"."tax_rate_basis_points" >= 0 AND "sales"."tax_rate_basis_points" <= 10000);
--> statement-breakpoint
ALTER TABLE "sales" ADD CONSTRAINT "sales_tax_amount_range_chk" CHECK ("sales"."subtotal_minor" >= 0 AND "sales"."tax_minor" >= 0 AND "sales"."subtotal_minor" <= 9007199254740991 AND "sales"."tax_minor" <= 9007199254740991);