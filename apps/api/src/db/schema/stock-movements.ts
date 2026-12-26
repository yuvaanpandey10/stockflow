import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  integer,
  pgEnum,
  pgTable,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { organizations } from "./organizations.js";
import { memberships } from "./memberships.js";
import { products } from "./products.js";

export const stockMovementTypeEnum = pgEnum("stock_movement_type", [
  "opening_balance",
  "receipt",
  "stock_out",
  "sale",
  "adjustment",
  "sale_reversal",
]);

export const stockMovements = pgTable(
  "stock_movements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "restrict" }),
    productId: uuid("product_id").notNull(),
    actorUserId: uuid("actor_user_id").notNull(),
    type: stockMovementTypeEnum("type").notNull(),
    quantityDelta: integer("quantity_delta").notNull(),
    quantityAfter: integer("quantity_after").notNull(),
    reason: varchar("reason", { length: 240 }),
    sourceType: varchar("source_type", { length: 32 }),
    sourceId: uuid("source_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("stock_movements_organization_product_created_idx").on(
      table.organizationId,
      table.productId,
      table.createdAt,
      table.id,
    ),
    index("stock_movements_organization_created_idx").on(
      table.organizationId,
      table.createdAt,
      table.id,
    ),
    index("stock_movements_source_idx").on(
      table.organizationId,
      table.sourceType,
      table.sourceId,
    ),
    foreignKey({
      name: "stock_movements_organization_product_fk",
      columns: [table.organizationId, table.productId],
      foreignColumns: [products.organizationId, products.id],
    }).onDelete("restrict"),
    foreignKey({
      name: "stock_movements_organization_actor_fk",
      columns: [table.organizationId, table.actorUserId],
      foreignColumns: [memberships.organizationId, memberships.userId],
    }).onDelete("restrict"),
    check(
      "stock_movements_quantity_delta_nonzero_chk",
      sql`${table.quantityDelta} <> 0`,
    ),
    check(
      "stock_movements_quantity_after_nonnegative_chk",
      sql`${table.quantityAfter} >= 0`,
    ),
    check(
      "stock_movements_adjustment_reason_chk",
      sql`${table.type} <> 'adjustment' OR length(trim(coalesce(${table.reason}, ''))) > 0`,
    ),
  ],
);
