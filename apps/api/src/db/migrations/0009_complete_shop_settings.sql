ALTER TABLE "organizations" ADD COLUMN "business_email" varchar(320);
--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "business_phone" varchar(40);
--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "website" varchar(2048);
--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "logo_url" varchar(2048);
--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "address_line_1" varchar(200);
--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "address_line_2" varchar(200);
--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "city" varchar(120);
--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "region" varchar(120);
--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "postal_code" varchar(24);
--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "country_code" varchar(2);
--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "tax_registration_number" varchar(80);
--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "tax_rate_basis_points" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "tax_inclusive" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "invoice_prefix" varchar(12) DEFAULT 'INV' NOT NULL;
--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "receipt_footer" text;
--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "invoice_footer" text;
--> statement-breakpoint
ALTER TABLE "organizations" ADD CONSTRAINT "organizations_tax_rate_basis_points_chk" CHECK ("organizations"."tax_rate_basis_points" >= 0 AND "organizations"."tax_rate_basis_points" <= 10000);
--> statement-breakpoint
ALTER TABLE "organizations" ADD CONSTRAINT "organizations_country_code_format_chk" CHECK ("organizations"."country_code" IS NULL OR "organizations"."country_code" = upper("organizations"."country_code"));
