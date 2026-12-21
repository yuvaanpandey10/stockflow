import { sql } from "drizzle-orm";
import { boolean, check, foreignKey, index, integer, pgTable, timestamp, uniqueIndex, uuid, varchar } from "drizzle-orm/pg-core";
import { categories } from "./categories.js";
import { organizations } from "./organizations.js";

export const products = pgTable(
  "products",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id"),
    sku: varchar("sku", { length: 80 }).notNull(),
    name: varchar("name", { length: 180 }).notNull(),
    description: varchar("description", { length: 1000 }),
    priceAmount: integer("price_amount").notNull(),
    currency: varchar("currency", { length: 3 }).notNull().default("USD"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("products_organization_sku_uidx").on(table.organizationId, table.sku),
    uniqueIndex("products_organization_id_uidx").on(table.organizationId, table.id),
    index("products_organization_name_idx").on(table.organizationId, table.name),
    foreignKey({
      name: "products_organization_category_fk",
      columns: [table.organizationId, table.categoryId],
      foreignColumns: [categories.organizationId, categories.id],
    }).onDelete("restrict"),
    check("products_price_amount_nonnegative_chk", sql`${table.priceAmount} >= 0`),
    check("products_currency_format_chk", sql`char_length(${table.currency}) = 3`),
  ],
);
