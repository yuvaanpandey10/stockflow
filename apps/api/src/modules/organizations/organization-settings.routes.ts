import { and, count, eq } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import { db } from "../../db/client.js";
import { memberships } from "../../db/schema/memberships.js";
import { organizations } from "../../db/schema/organizations.js";
import { users } from "../../db/schema/users.js";
import { AppError } from "../../utils/app-error.js";
import { requireAuthentication } from "../auth/auth.middleware.js";
import {
  requireOrganizationMembership,
} from "./organization-context.middleware.js";
import { requireOrganizationRole } from "./organization-role.middleware.js";

const router: ReturnType<typeof Router> = Router();
const updateShopSchema = z
    .object({
    name: z.string().trim().min(2).max(160),
    currencyCode: z
      .string()
      .trim()
      .toUpperCase()
      .length(3)
      .regex(/^[A-Z]{3}$/),
    timezone: z
      .string()
      .trim()
      .min(1)
      .max(64)
      .refine((value) => {
        try {
          new Intl.DateTimeFormat("en-US", { timeZone: value });
          return true;
        } catch {
          return false;
        }
      }, "Enter a valid IANA timezone."),
  })
  .strict();
const addMemberSchema = z
  .object({
    email: z.string().trim().email().max(320),
  })
  .strict();
const roleSchema = z
  .object({
    role: z.enum(["owner", "staff"]),
  })
  .strict();
const memberIdSchema = z.string().uuid();

router.use(requireAuthentication, requireOrganizationMembership);

router.get("/", async (req, res, next) => {
  try {
    const [shop] = await db
      .select({
        id: organizations.id,
        name: organizations.name,
        slug: organizations.slug,
        currencyCode: organizations.currencyCode,
        timezone: organizations.timezone,
        createdAt: organizations.createdAt,
      })
      .from(organizations)
      .where(eq(organizations.id, req.activeOrganization!.id))
      .limit(1);
    res.status(200).json({ success: true, shop });
  } catch (error) {
    next(error);
  }
});

router.patch(
  "/",
  requireOrganizationRole("owner"),
  async (req, res, next) => {
    const parsed = updateShopSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Invalid shop details.",
        errors: parsed.error.flatten().fieldErrors,
      });
      return;
    }
    try {
      const [shop] = await db
        .update(organizations)
        .set({ ...parsed.data, updatedAt: new Date() })
        .where(eq(organizations.id, req.activeOrganization!.id))
        .returning({
          id: organizations.id,
          name: organizations.name,
          slug: organizations.slug,
          currencyCode: organizations.currencyCode,
          timezone: organizations.timezone,
          createdAt: organizations.createdAt,
        });
      if (!shop) throw new AppError("Shop not found.", 404);
      res.status(200).json({ success: true, shop });
    } catch (error) {
      next(error);
    }
  },
);

router.get("/members", async (req, res, next) => {
  try {
    const team = await db
      .select({
        id: memberships.id,
        userId: users.id,
        email: users.emailNormalized,
        firstName: users.firstName,
        lastName: users.lastName,
        role: memberships.role,
        status: memberships.status,
        createdAt: memberships.createdAt,
      })
      .from(memberships)
      .innerJoin(users, eq(memberships.userId, users.id))
      .where(eq(memberships.organizationId, req.activeOrganization!.id))
      .orderBy(memberships.createdAt);
    res.status(200).json({ success: true, members: team });
  } catch (error) {
    next(error);
  }
});

router.post(
  "/members",
  requireOrganizationRole("owner"),
  async (req, res, next) => {
    const parsed = addMemberSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Enter a valid account email.",
        errors: parsed.error.flatten().fieldErrors,
      });
      return;
    }
    try {
      const email = parsed.data.email.toLowerCase();
      const [user] = await db
        .select({ id: users.id })
        .from(users)
        .where(and(eq(users.emailNormalized, email), eq(users.isActive, true)))
        .limit(1);
      if (!user)
        throw new AppError(
          "No active StockFlow account exists for that email. Ask them to create an account first.",
          404,
        );
      if (user.id === req.authUser!.id)
        throw new AppError("You are already a member of this shop.", 409);
      const organizationId = req.activeOrganization!.id;
      const [existing] = await db
        .select({ id: memberships.id, status: memberships.status })
        .from(memberships)
        .where(
          and(
            eq(memberships.organizationId, organizationId),
            eq(memberships.userId, user.id),
          ),
        )
        .limit(1);
      let member:
        | {
            id: string;
            userId: string;
            role: "owner" | "staff";
            status: "active" | "invited" | "suspended";
            createdAt: Date;
          }
        | undefined;
      if (existing) {
        if (existing.status === "active")
          throw new AppError("That person is already on this team.", 409);
        [member] = await db
          .update(memberships)
          .set({ role: "staff", status: "active", updatedAt: new Date() })
          .where(eq(memberships.id, existing.id))
          .returning({
            id: memberships.id,
            userId: memberships.userId,
            role: memberships.role,
            status: memberships.status,
            createdAt: memberships.createdAt,
          });
      } else {
        [member] = await db
          .insert(memberships)
          .values({
            organizationId,
            userId: user.id,
            role: "staff",
            status: "active",
          })
          .returning({
            id: memberships.id,
            userId: memberships.userId,
            role: memberships.role,
            status: memberships.status,
            createdAt: memberships.createdAt,
          });
      }
      const [details] = await db
        .select({
          email: users.emailNormalized,
          firstName: users.firstName,
          lastName: users.lastName,
        })
        .from(users)
        .where(eq(users.id, user.id))
        .limit(1);
      res
        .status(201)
        .json({ success: true, member: { ...member, ...details } });
    } catch (error) {
      next(error);
    }
  },
);

router.patch(
  "/members/:memberId",
  requireOrganizationRole("owner"),
  async (req, res, next) => {
    const id = memberIdSchema.safeParse(req.params.memberId);
    const parsed = roleSchema.safeParse(req.body);
    if (!id.success || !parsed.success) {
      res
        .status(400)
        .json({ success: false, message: "Invalid team member details." });
      return;
    }
    try {
      const organizationId = req.activeOrganization!.id;
      const [target] = await db
        .select({
          id: memberships.id,
          userId: memberships.userId,
          role: memberships.role,
          status: memberships.status,
        })
        .from(memberships)
        .where(
          and(
            eq(memberships.id, id.data),
            eq(memberships.organizationId, organizationId),
          ),
        )
        .limit(1);
      if (!target) throw new AppError("Team member not found.", 404);
      if (target.role === "owner" && parsed.data.role !== "owner") {
        const [owners] = await db
          .select({ total: count() })
          .from(memberships)
          .where(
            and(
              eq(memberships.organizationId, organizationId),
              eq(memberships.role, "owner"),
              eq(memberships.status, "active"),
            ),
          );
        if ((owners?.total ?? 0) <= 1)
          throw new AppError(
            "A shop must have at least one active owner.",
            409,
          );
      }
      const [member] = await db
        .update(memberships)
        .set({ role: parsed.data.role, updatedAt: new Date() })
        .where(eq(memberships.id, id.data))
        .returning({
          id: memberships.id,
          role: memberships.role,
          status: memberships.status,
        });
      res.status(200).json({ success: true, member });
    } catch (error) {
      next(error);
    }
  },
);

router.delete(
  "/members/:memberId",
  requireOrganizationRole("owner"),
  async (req, res, next) => {
    const id = memberIdSchema.safeParse(req.params.memberId);
    if (!id.success) {
      res.status(400).json({ success: false, message: "Invalid team member." });
      return;
    }
    try {
      const organizationId = req.activeOrganization!.id;
      const [target] = await db
        .select({
          id: memberships.id,
          userId: memberships.userId,
          role: memberships.role,
        })
        .from(memberships)
        .where(
          and(
            eq(memberships.id, id.data),
            eq(memberships.organizationId, organizationId),
          ),
        )
        .limit(1);
      if (!target) throw new AppError("Team member not found.", 404);
      if (target.userId === req.authUser!.id)
        throw new AppError("You cannot remove your own access.", 409);
      if (target.role === "owner") {
        const [owners] = await db
          .select({ total: count() })
          .from(memberships)
          .where(
            and(
              eq(memberships.organizationId, organizationId),
              eq(memberships.role, "owner"),
              eq(memberships.status, "active"),
            ),
          );
        if ((owners?.total ?? 0) <= 1)
          throw new AppError(
            "A shop must have at least one active owner.",
            409,
          );
      }
      await db
        .update(memberships)
        .set({ status: "suspended", updatedAt: new Date() })
        .where(eq(memberships.id, id.data));
      res.status(200).json({ success: true });
    } catch (error) {
      next(error);
    }
  },
);

export default router;
