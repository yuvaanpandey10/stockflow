import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const organizationStatusEnum = pgEnum("organization_status", [
  "active",
  "suspended",
]);

export const organizations = pgTable(
  "organizations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: varchar("name", { length: 160 }).notNull(),
    slug: varchar("slug", { length: 80 }).notNull(),
    currencyCode: varchar("currency_code", { length: 3 })
      .notNull()
      .default("USD"),
    timezone: varchar("timezone", { length: 64 }).notNull().default("UTC"),
    businessEmail: varchar("business_email", { length: 320 }),
    businessPhone: varchar("business_phone", { length: 40 }),
    website: varchar("website", { length: 2048 }),
    logoUrl: varchar("logo_url", { length: 2048 }),
    addressLine1: varchar("address_line_1", { length: 200 }),
    addressLine2: varchar("address_line_2", { length: 200 }),
    city: varchar("city", { length: 120 }),
    region: varchar("region", { length: 120 }),
    postalCode: varchar("postal_code", { length: 24 }),
    countryCode: varchar("country_code", { length: 2 }),
    taxRegistrationNumber: varchar("tax_registration_number", { length: 80 }),
    taxRateBasisPoints: integer("tax_rate_basis_points").notNull().default(0),
    taxInclusive: boolean("tax_inclusive").notNull().default(false),
    invoicePrefix: varchar("invoice_prefix", { length: 12 })
      .notNull()
      .default("INV"),
    receiptFooter: text("receipt_footer"),
    invoiceFooter: text("invoice_footer"),
    status: organizationStatusEnum("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("organizations_slug_uidx").on(table.slug),
    check(
      "organizations_currency_code_format_chk",
      sql`char_length(${table.currencyCode}) = 3 AND ${table.currencyCode} = upper(${table.currencyCode})`,
    ),
    check(
      "organizations_timezone_not_empty_chk",
      sql`length(trim(${table.timezone})) > 0`,
    ),
    check(
      "organizations_tax_rate_basis_points_chk",
      sql`${table.taxRateBasisPoints} >= 0 AND ${table.taxRateBasisPoints} <= 10000`,
    ),
    check(
      "organizations_country_code_format_chk",
      sql`${table.countryCode} IS NULL OR ${table.countryCode} = upper(${table.countryCode})`,
    ),
  ],
);
