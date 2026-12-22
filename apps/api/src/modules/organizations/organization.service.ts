import { and, desc, eq } from "drizzle-orm";
import { db } from "../../db/client.js";
import { memberships } from "../../db/schema/memberships.js";
import { organizations } from "../../db/schema/organizations.js";
import { AppError } from "../../utils/app-error.js";
import type { CreateOrganizationInput } from "./organization.schemas.js";

function isSlugConflict(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const candidate = error as {
    code?: string;
    constraint_name?: string;
    constraint?: string;
    cause?: unknown;
  };

  if (
    candidate.code === "23505" &&
    (candidate.constraint_name === "organizations_slug_uidx" ||
      candidate.constraint === "organizations_slug_uidx")
  ) {
    return true;
  }

  return candidate.cause !== undefined && isSlugConflict(candidate.cause);
}

export async function createOrganization(
  userId: string,
  input: CreateOrganizationInput,
) {
  try {
    return await db.transaction(async (tx) => {
      const [organization] = await tx
        .insert(organizations)
        .values({
          name: input.name,
          slug: input.slug,
          currencyCode: input.currencyCode,
          timezone: input.timezone,
        })
        .returning({
          id: organizations.id,
          name: organizations.name,
          slug: organizations.slug,
          currencyCode: organizations.currencyCode,
          timezone: organizations.timezone,
          createdAt: organizations.createdAt,
        });

      if (!organization)
        throw new Error("Organization insert did not return a row.");

      const [membership] = await tx
        .insert(memberships)
        .values({
          organizationId: organization.id,
          userId,
          role: "owner",
          status: "active",
        })
        .returning({
          role: memberships.role,
          status: memberships.status,
        });

      if (!membership)
        throw new Error("Owner membership insert did not return a row.");

      return { ...organization, ...membership };
    });
  } catch (error) {
    if (isSlugConflict(error)) {
      throw new AppError(
        "That shop URL is already in use. Choose another one.",
        409,
      );
    }
    throw error;
  }
}

export async function listUserOrganizations(userId: string) {
  return db
    .select({
      id: organizations.id,
      name: organizations.name,
      slug: organizations.slug,
      currencyCode: organizations.currencyCode,
      timezone: organizations.timezone,
      role: memberships.role,
      createdAt: organizations.createdAt,
    })
    .from(memberships)
    .innerJoin(organizations, eq(memberships.organizationId, organizations.id))
    .where(
      and(
        eq(memberships.userId, userId),
        eq(memberships.status, "active"),
        eq(organizations.status, "active"),
      ),
    )
    .orderBy(desc(organizations.createdAt));
}
