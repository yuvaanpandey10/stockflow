import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  foreignKey,
  index,
  integer,
  pgTable,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { memberships } from "./memberships.js";
import { organizations } from "./organizations.js";
import { products } from "./products.js";

export const sales = pgTable(
  "sales",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "restrict" }),
    createdByUserId: uuid("created_by_user_id").notNull(),
    currencyCode: varchar("currency_code", { length: 3 }).notNull(),
    totalMinor: bigint("total_minor", { mode: "number" }).notNull(),
    subtotalMinor: bigint("subtotal_minor", { mode: "number" })
      .notNull()
      .default(0),
    taxMinor: bigint("tax_minor", { mode: "number" }).notNull().default(0),
    taxRateBasisPoints: integer("tax_rate_basis_points").notNull().default(0),
    taxInclusive: boolean("tax_inclusive").notNull().default(false),
    subtotalMinor: bigint("subtotal_minor", { mode: "number" })
      .notNull()
      .default(0),
    taxMinor: bigint("tax_minor", { mode: "number" }).notNull().default(0),
    taxRateBasisPoints: integer("tax_rate_basis_points").notNull().default(0),
    taxInclusive: boolean("tax_inclusive").notNull().default(false),
    idempotencyKey: varchar("idempotency_key", { length: 255 }),
    requestHash: varchar("request_hash", { length: 64 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    unique("sales_organization_id_unique").on(table.organizationId, table.id),
    uniqueIndex("sales_organization_idempotency_key_unique")
      .on(table.organizationId, table.idempotencyKey)
      .where(sql`${table.idempotencyKey} is not null`),
    index("sales_organization_created_idx").on(
      table.organizationId,
      table.createdAt,
      table.id,
    ),
    foreignKey({
      name: "sales_organization_creator_fk",
      columns: [table.organizationId, table.createdByUserId],
      foreignColumns: [memberships.organizationId, memberships.userId],
    }).onDelete("restrict"),
    check(
      "sales_total_range_chk",
      sql`${table.totalMinor} >= 0 AND ${table.totalMinor} <= 9007199254740991`,
    ),
    check(
      "sales_tax_rate_range_chk",
      sql`${table.taxRateBasisPoints} >= 0 AND ${table.taxRateBasisPoints} <= 10000`,
    ),
    check(
      "sales_tax_amount_range_chk",
      sql`${table.subtotalMinor} >= 0 AND ${table.taxMinor} >= 0 AND ${table.subtotalMinor} <= 9007199254740991 AND ${table.taxMinor} <= 9007199254740991`,
    ),
    check(
      "sales_currency_format_chk",
      sql`char_length(${table.currencyCode}) = 3 AND ${table.currencyCode} = upper(${table.currencyCode})`,
    ),
  ],
);

export const saleItems = pgTable(
  "sale_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id").notNull(),
    saleId: uuid("sale_id").notNull(),
    productId: uuid("product_id").notNull(),
    productName: varchar("product_name", { length: 180 }).notNull(),
    sku: varchar("sku", { length: 80 }),
    unit: varchar("unit", { length: 24 }).notNull(),
    quantity: integer("quantity").notNull(),
    unitPriceMinor: bigint("unit_price_minor", { mode: "number" }).notNull(),
    lineTotalMinor: bigint("line_total_minor", { mode: "number" }).notNull(),
  },
  (table) => [
    index("sale_items_organization_sale_idx").on(
      table.organizationId,
      table.saleId,
    ),
    index("sale_items_organization_product_idx").on(
      table.organizationId,
      table.productId,
    ),
    foreignKey({
      name: "sale_items_organization_sale_fk",
      columns: [table.organizationId, table.saleId],
      foreignColumns: [sales.organizationId, sales.id],
    }).onDelete("restrict"),
    foreignKey({
      name: "sale_items_organization_product_fk",
      columns: [table.organizationId, table.productId],
      foreignColumns: [products.organizationId, products.id],
    }).onDelete("restrict"),
    check("sale_items_quantity_positive_chk", sql`${table.quantity} > 0`),
    check(
      "sale_items_unit_price_range_chk",
      sql`${table.unitPriceMinor} >= 0 AND ${table.unitPriceMinor} <= 9007199254740991`,
    ),
    check(
      "sale_items_line_total_range_chk",
      sql`${table.lineTotalMinor} >= 0 AND ${table.lineTotalMinor} <= 9007199254740991`,
    ),
  ],
);
