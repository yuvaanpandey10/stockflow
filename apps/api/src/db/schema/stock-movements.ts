import { sql } from "drizzle-orm";
import { check, foreignKey, index, integer, pgEnum, pgTable, text, timestamp, uuid, varchar } from "drizzle-orm/pg-core";
import { organizations } from "./organizations.js";
import { products } from "./products.js";
import { users } from "./users.js";

export const stockMovementTypeEnum = pgEnum("stock_movement_type", [
  "opening_balance",
  "purchase",
  "sale",
  "customer_return",
  "supplier_return",
  "adjustment",
]);

export const stockMovements = pgTable(
  "stock_movements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "restrict" }),
    productId: uuid("product_id").notNull(),
    createdByUserId: uuid("created_by_user_id").references(() => users.id, { onDelete: "set null" }),
    type: stockMovementTypeEnum("type").notNull(),
    quantityDelta: integer("quantity_delta").notNull(),
    referenceType: text("reference_type"),
    referenceId: uuid("reference_id"),
    note: varchar("note", { length: 500 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("stock_movements_organization_product_created_idx").on(
      table.organizationId,
      table.productId,
      table.createdAt,
    ),
    index("stock_movements_reference_idx").on(
      table.organizationId,
      table.referenceType,
      table.referenceId,
    ),
    foreignKey({
      name: "stock_movements_organization_product_fk",
      columns: [table.organizationId, table.productId],
      foreignColumns: [products.organizationId, products.id],
    }).onDelete("restrict"),
    check("stock_movements_quantity_delta_nonzero_chk", sql`${table.quantityDelta} <> 0`),
  ],
);
