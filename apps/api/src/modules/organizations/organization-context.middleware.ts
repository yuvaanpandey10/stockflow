import type { RequestHandler } from "express";
import { and, eq } from "drizzle-orm";
import { db } from "../../db/client.js";
import { memberships } from "../../db/schema/memberships.js";
import { organizations } from "../../db/schema/organizations.js";

export type OrganizationRole = "owner" | "admin" | "manager" | "staff";

declare global {
  namespace Express {
    interface Request {
      activeOrganization?: {
        id: string;
        role: OrganizationRole;
      };
    }
  }
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** The organization header selects a shop; it never grants authorization. */
export const requireOrganizationMembership: RequestHandler = async (
  req,
  res,
  next,
) => {
  const organizationId = req.header("x-organization-id");

  if (!organizationId || !UUID_PATTERN.test(organizationId)) {
    res.status(400).json({
      success: false,
      message: "A valid X-Organization-Id header is required.",
    });
    return;
  }

  if (!req.authUser) {
    res.status(401).json({
      success: false,
      message: "Authentication required.",
    });
    return;
  }

  try {
    const [membership] = await db
      .select({
        organizationId: memberships.organizationId,
        role: memberships.role,
      })
      .from(memberships)
      .innerJoin(
        organizations,
        eq(memberships.organizationId, organizations.id),
      )
      .where(
        and(
          eq(memberships.organizationId, organizationId),
          eq(memberships.userId, req.authUser.id),
          eq(memberships.status, "active"),
          eq(organizations.status, "active"),
        ),
      )
      .limit(1);

    if (!membership) {
      res.status(403).json({
        success: false,
        message: "You do not have active access to this shop.",
      });
      return;
    }

    req.activeOrganization = {
      id: membership.organizationId,
      role: membership.role,
    };
    next();
  } catch (error) {
    next(error);
  }
};
