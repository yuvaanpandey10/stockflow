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
import { categories } from "./categories.js";
import { organizations } from "./organizations.js";

export const products = pgTable(
  "products",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id"),
    name: varchar("name", { length: 180 }).notNull(),
    sku: varchar("sku", { length: 80 }),
    description: varchar("description", { length: 1000 }),
    imageUrl: varchar("image_url", { length: 2048 }),
    // number mode is guarded by CHECK constraints at Number.MAX_SAFE_INTEGER.
    sellingPriceMinor: bigint("selling_price_minor", {
      mode: "number",
    }).notNull(),
    costPriceMinor: bigint("cost_price_minor", { mode: "number" }),
    unit: varchar("unit", { length: 24 }).notNull().default("each"),
    onHandQuantity: integer("on_hand_quantity").notNull().default(0),
    reorderLevel: integer("reorder_level").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("products_organization_sku_uidx")
      .on(table.organizationId, table.sku)
      .where(sql`${table.sku} is not null`),
    unique("products_organization_id_unique").on(
      table.organizationId,
      table.id,
    ),
    index("products_organization_active_name_idx").on(
      table.organizationId,
      table.isActive,
      table.name,
      table.id,
    ),
    foreignKey({
      name: "products_organization_category_fk",
      columns: [table.organizationId, table.categoryId],
      foreignColumns: [categories.organizationId, categories.id],
    }).onDelete("restrict"),
    check(
      "products_selling_price_range_chk",
      sql`${table.sellingPriceMinor} >= 0 AND ${table.sellingPriceMinor} <= 9007199254740991`,
    ),
    check(
      "products_cost_price_range_chk",
      sql`${table.costPriceMinor} is null OR (${table.costPriceMinor} >= 0 AND ${table.costPriceMinor} <= 9007199254740991)`,
    ),
    check(
      "products_on_hand_quantity_nonnegative_chk",
      sql`${table.onHandQuantity} >= 0`,
    ),
    check(
      "products_reorder_level_nonnegative_chk",
      sql`${table.reorderLevel} >= 0`,
    ),
    check("products_unit_not_empty_chk", sql`length(trim(${table.unit})) > 0`),
  ],
);
