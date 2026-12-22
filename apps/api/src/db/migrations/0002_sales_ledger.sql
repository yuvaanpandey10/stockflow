CREATE TABLE "sales" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organization_id" uuid NOT NULL,
  "created_by_user_id" uuid NOT NULL,
  "currency_code" varchar(3) NOT NULL,
  "total_minor" bigint NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "sales_organization_id_unique" UNIQUE("organization_id", "id"),
  CONSTRAINT "sales_total_range_chk" CHECK ("total_minor" >= 0 AND "total_minor" <= 9007199254740991),
  CONSTRAINT "sales_currency_format_chk" CHECK (char_length("currency_code") = 3 AND "currency_code" = upper("currency_code"))
);
--> statement-breakpoint
ALTER TABLE "sales" ADD CONSTRAINT "sales_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "sales" ADD CONSTRAINT "sales_organization_creator_fk" FOREIGN KEY ("organization_id", "created_by_user_id") REFERENCES "public"."memberships"("organization_id", "user_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "sales_organization_created_idx" ON "sales" USING btree ("organization_id", "created_at", "id");
--> statement-breakpoint
CREATE TABLE "sale_items" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organization_id" uuid NOT NULL,
  "sale_id" uuid NOT NULL,
  "product_id" uuid NOT NULL,
  "product_name" varchar(180) NOT NULL,
  "sku" varchar(80),
  "unit" varchar(24) NOT NULL,
  "quantity" integer NOT NULL,
  "unit_price_minor" bigint NOT NULL,
  "line_total_minor" bigint NOT NULL,
  CONSTRAINT "sale_items_quantity_positive_chk" CHECK ("quantity" > 0),
  CONSTRAINT "sale_items_unit_price_range_chk" CHECK ("unit_price_minor" >= 0 AND "unit_price_minor" <= 9007199254740991),
  CONSTRAINT "sale_items_line_total_range_chk" CHECK ("line_total_minor" >= 0 AND "line_total_minor" <= 9007199254740991)
);
--> statement-breakpoint
ALTER TABLE "sale_items" ADD CONSTRAINT "sale_items_organization_sale_fk" FOREIGN KEY ("organization_id", "sale_id") REFERENCES "public"."sales"("organization_id", "id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "sale_items" ADD CONSTRAINT "sale_items_organization_product_fk" FOREIGN KEY ("organization_id", "product_id") REFERENCES "public"."products"("organization_id", "id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "sale_items_organization_sale_idx" ON "sale_items" USING btree ("organization_id", "sale_id");
--> statement-breakpoint
CREATE INDEX "sale_items_organization_product_idx" ON "sale_items" USING btree ("organization_id", "product_id");
