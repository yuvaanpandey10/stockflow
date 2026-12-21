import { relations, sql } from "drizzle-orm";
import {
  check,
  index,
  pgEnum,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { organizations } from "./organizations.js";
import { users } from "./users.js";

export const membershipRoleEnum = pgEnum("membership_role", [
  "owner",
  "admin",
  "manager",
  "staff",
]);

export const membershipStatusEnum = pgEnum("membership_status", [
  "active",
  "invited",
  "suspended",
]);

export const memberships = pgTable(
  "memberships",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: membershipRoleEnum("role").notNull().default("staff"),
    status: membershipStatusEnum("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("memberships_organization_user_uidx").on(
      table.organizationId,
      table.userId,
    ),
    index("memberships_user_id_idx").on(table.userId),
    check(
      "memberships_invited_role_chk",
      sql`${table.status} <> 'invited' OR ${table.role} <> 'owner'`,
    ),
  ],
);

export const membershipsRelations = relations(
  memberships,
  ({ one }) => ({
    organization: one(organizations, {
      fields: [memberships.organizationId],
      references: [organizations.id],
    }),
    user: one(users, {
      fields: [memberships.userId],
      references: [users.id],
    }),
  }),
);
