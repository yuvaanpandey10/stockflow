import { createHash, createHmac, randomBytes, randomUUID } from "node:crypto";
import { and, count, eq, gt, isNull } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import { db } from "../../db/client.js";
import { env } from "../../config/env.js";
import { organizationInvitations } from "../../db/schema/organization-invitations.js";
import { memberships } from "../../db/schema/memberships.js";
import { organizations } from "../../db/schema/organizations.js";
import { users } from "../../db/schema/users.js";
import { AppError } from "../../utils/app-error.js";
import { requireAuthentication } from "../auth/auth.middleware.js";
import { requireOrganizationMembership } from "./organization-context.middleware.js";
import { requireOrganizationRole } from "./organization-role.middleware.js";

// Organization settings and owner-managed logo uploads.
const router: ReturnType<typeof Router> = Router();

const supportedLogoTypes = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
} as const;
function hmac(key: Buffer | string, value: string): Buffer {
  return createHmac("sha256", key).update(value).digest();
}
function createR2UploadUrl(
  organizationId: string,
  contentType: keyof typeof supportedLogoTypes,
) {
  const {
    R2_ACCOUNT_ID,
    R2_ACCESS_KEY_ID,
    R2_SECRET_ACCESS_KEY,
    R2_BUCKET_NAME,
    R2_PUBLIC_BASE_URL,
  } = env;
  if (
    !R2_ACCOUNT_ID ||
    !R2_ACCESS_KEY_ID ||
    !R2_SECRET_ACCESS_KEY ||
    !R2_BUCKET_NAME ||
    !R2_PUBLIC_BASE_URL
  ) {
    throw new AppError(
      "Logo uploads are not configured. Set the Cloudflare R2 environment variables.",
      503,
    );
  }
  const key = `shops/${organizationId}/logo-${randomUUID()}.${supportedLogoTypes[contentType]}`;
  const host = `${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`;
  const canonicalUri = `/${R2_BUCKET_NAME}/${key.split("/").map(encodeURIComponent).join("/")}`;
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\\.\\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const scope = `${dateStamp}/auto/s3/aws4_request`;
  const query = new URLSearchParams({
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${R2_ACCESS_KEY_ID}/${scope}`,
    "X-Amz-Date": amzDate,
    "X-Amz-Expires": "600",
    "X-Amz-SignedHeaders": "content-type;host",
  });
  const canonicalQuery = [...query.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join("&");
  const canonicalHeaders = `content-type:${contentType}\nhost:${host}\n`;
  const canonicalRequest = [
    "PUT",
    canonicalUri,
    canonicalQuery,
    canonicalHeaders,
    "content-type;host",
    "UNSIGNED-PAYLOAD",
  ].join("\n");
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    scope,
    createHash("sha256").update(canonicalRequest).digest("hex"),
  ].join("\n");
  const dateKey = hmac(`AWS4${R2_SECRET_ACCESS_KEY}`, dateStamp);
  const regionKey = hmac(dateKey, "auto");
  const serviceKey = hmac(regionKey, "s3");
  const signingKey = hmac(serviceKey, "aws4_request");
  const signature = createHmac("sha256", signingKey)
    .update(stringToSign)
    .digest("hex");
  const uploadUrl = `https://${host}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`;
  const publicBase = R2_PUBLIC_BASE_URL.replace(/\/$/, "");
  return {
    uploadUrl,
    publicUrl: `${publicBase}/${key}`,
    contentType,
    expiresIn: 600,
  };
}

const nullableText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => value || null);
const isHttpUrl = (value: string): boolean => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
};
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
    businessEmail: nullableText(320)
      .refine(
        (value) => value === null || z.email().safeParse(value).success,
        "Enter a valid business email address.",
      )
      .optional(),
    businessPhone: nullableText(40).optional(),
    website: nullableText(2048)
      .refine(
        (value) => value === null || isHttpUrl(value),
        "Enter a valid website URL including https://.",
      )
      .optional(),
    logoUrl: nullableText(2048)
      .refine(
        (value) => value === null || isHttpUrl(value),
        "Enter a valid logo URL including https://.",
      )
      .optional(),
    addressLine1: nullableText(200).optional(),
    addressLine2: nullableText(200).optional(),
    city: nullableText(120).optional(),
    region: nullableText(120).optional(),
    postalCode: nullableText(24).optional(),
    countryCode: z
      .string()
      .trim()
      .toUpperCase()
      .transform((value) => value || null)
      .refine((value) => value === null || /^[A-Z]{2}$/.test(value))
      .optional(),
    taxRegistrationNumber: nullableText(80).optional(),
    taxRateBasisPoints: z.number().int().min(0).max(10000).optional(),
    taxInclusive: z.boolean().optional(),
    invoicePrefix: z
      .string()
      .trim()
      .min(1)
      .max(12)
      .regex(/^[A-Za-z0-9-]+$/)
      .optional(),
    receiptFooter: nullableText(500).optional(),
    invoiceFooter: nullableText(1000).optional(),
  })
  .strict();
const roleSchema = z
  .object({
    role: z.enum(["owner", "staff"]),
  })
  .strict();
const memberIdSchema = z.string().uuid();
const invitationSchema = z
  .object({
    email: z.string().trim().email().max(320),
  })
  .strict();
const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character] ?? character;
  });
}
function hashInvitationToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

async function sendOrganizationInvitation(
  email: string,
  shopName: string,
  token: string,
): Promise<void> {
  if (!env.RESEND_API_KEY || !env.AUTH_EMAIL_FROM) {
    throw new Error("Invitation email delivery is not configured.");
  }

  const safeShopName = escapeHtml(shopName);
  const inviteUrl = new URL("/accept-invitation", env.CLIENT_URL);
  inviteUrl.searchParams.set("token", token);

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: env.AUTH_EMAIL_FROM,
      to: [email],
      subject: `You’re invited to join ${shopName} on StockFlow`,
      text: [
        `You have been invited to join ${shopName} on StockFlow`,
        "as a staff member.",
        "",
        `Accept your invitation within 7 days: ${inviteUrl.toString()}`,
        "",
        "If you were not expecting this invitation, you can ignore this email.",
      ].join("\n"),
      html: [
        `<p>You have been invited to join <strong>${safeShopName}</strong></p>`,
        "<p>on StockFlow as a staff member.</p>",
        `<p><a href="${inviteUrl.toString()}">Accept invitation</a></p>`,
        "<p>This link expires in 7 days. If you were not expecting this",
        "invitation, you can ignore this email.</p>",
      ].join(""),
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    throw new Error(
      `Invitation email delivery failed (provider HTTP ${response.status}).`,
    );
  }
}

router.use(requireAuthentication, requireOrganizationMembership);

router.post(
  "/logo-upload",
  requireOrganizationRole("owner"),
  async (req, res, next) => {
    const parsed = z
      .object({
        contentType: z.enum(["image/png", "image/jpeg", "image/webp"]),
      })
      .strict()
      .safeParse(req.body);
    if (!parsed.success) {
      res
        .status(400)
        .json({
          success: false,
          message: "Choose a PNG, JPEG, or WebP image.",
        });
      return;
    }
    try {
      const upload = createR2UploadUrl(
        req.activeOrganization!.id,
        parsed.data.contentType,
      );
      res.status(200).json({ success: true, upload });
    } catch (error) {
      next(error);
    }
  },
);

router.get("/", async (req, res, next) => {
  try {
    const [shop] = await db
      .select()
      .from(organizations)
      .where(eq(organizations.id, req.activeOrganization!.id))
      .limit(1);
    res.status(200).json({ success: true, shop });
  } catch (error) {
    next(error);
  }
});

router.patch("/", requireOrganizationRole("owner"), async (req, res, next) => {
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
      .returning();
    if (!shop) throw new AppError("Shop not found.", 404);
    res.status(200).json({ success: true, shop });
  } catch (error) {
    next(error);
  }
});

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

router.get(
  "/invitations",
  requireOrganizationRole("owner"),
  async (req, res, next) => {
    try {
      const invitations = await db
        .select({
          id: organizationInvitations.id,
          email: organizationInvitations.email,
          role: organizationInvitations.role,
          expiresAt: organizationInvitations.expiresAt,
          createdAt: organizationInvitations.createdAt,
        })
        .from(organizationInvitations)
        .where(
          and(
            eq(
              organizationInvitations.organizationId,
              req.activeOrganization!.id,
            ),
            isNull(organizationInvitations.acceptedAt),
            isNull(organizationInvitations.revokedAt),
            gt(organizationInvitations.expiresAt, new Date()),
          ),
        )
        .orderBy(organizationInvitations.createdAt);

      res.status(200).json({ success: true, invitations });
    } catch (error) {
      next(error);
    }
  },
);

router.post(
  "/invitations",
  requireOrganizationRole("owner"),
  async (req, res, next) => {
    const parsed = invitationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Enter a valid email address.",
        errors: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const email = parsed.data.email.toLowerCase();
    try {
      const [existingUser] = await db
        .select({ id: users.id })
        .from(users)
        .where(and(eq(users.emailNormalized, email), eq(users.isActive, true)))
        .limit(1);

      if (existingUser) {
        const [membership] = await db
          .select({ id: memberships.id, status: memberships.status })
          .from(memberships)
          .where(
            and(
              eq(memberships.organizationId, req.activeOrganization!.id),
              eq(memberships.userId, existingUser.id),
            ),
          )
          .limit(1);

        if (membership?.status === "active") {
          throw new AppError("That person is already on this team.", 409);
        }
      }

      const [pending] = await db
        .select({ id: organizationInvitations.id })
        .from(organizationInvitations)
        .where(
          and(
            eq(
              organizationInvitations.organizationId,
              req.activeOrganization!.id,
            ),
            eq(organizationInvitations.email, email),
            isNull(organizationInvitations.acceptedAt),
            isNull(organizationInvitations.revokedAt),
            gt(organizationInvitations.expiresAt, new Date()),
          ),
        )
        .limit(1);

      if (pending) {
        throw new AppError(
          "An active invitation already exists for that email.",
          409,
        );
      }

      const token = randomBytes(32).toString("hex");
      const [invitation] = await db
        .insert(organizationInvitations)
        .values({
          organizationId: req.activeOrganization!.id,
          invitedByUserId: req.authUser!.id,
          email,
          tokenHash: hashInvitationToken(token),
          expiresAt: new Date(Date.now() + INVITATION_TTL_MS),
        })
        .returning({
          id: organizationInvitations.id,
          email: organizationInvitations.email,
          expiresAt: organizationInvitations.expiresAt,
          createdAt: organizationInvitations.createdAt,
        });

      if (!invitation) {
        throw new AppError("Unable to create invitation.", 500);
      }

      const [shop] = await db
        .select({ name: organizations.name })
        .from(organizations)
        .where(eq(organizations.id, req.activeOrganization!.id))
        .limit(1);

      try {
        await sendOrganizationInvitation(
          email,
          shop?.name ?? "a StockFlow shop",
          token,
        );
      } catch (error) {
        await db
          .update(organizationInvitations)
          .set({ revokedAt: new Date(), updatedAt: new Date() })
          .where(eq(organizationInvitations.id, invitation.id));
        throw error;
      }

      res.status(201).json({ success: true, invitation });
    } catch (error) {
      next(error);
    }
  },
);

router.post(
  "/invitations/:invitationId/resend",
  requireOrganizationRole("owner"),
  async (req, res, next) => {
    const id = memberIdSchema.safeParse(req.params.invitationId);
    if (!id.success) {
      res.status(400).json({ success: false, message: "Invalid invitation." });
      return;
    }

    try {
      const [invitation] = await db
        .select({
          id: organizationInvitations.id,
          email: organizationInvitations.email,
        })
        .from(organizationInvitations)
        .where(
          and(
            eq(organizationInvitations.id, id.data),
            eq(
              organizationInvitations.organizationId,
              req.activeOrganization!.id,
            ),
            isNull(organizationInvitations.acceptedAt),
            isNull(organizationInvitations.revokedAt),
          ),
        )
        .limit(1);

      if (!invitation) {
        throw new AppError("Invitation not found.", 404);
      }

      const token = randomBytes(32).toString("hex");
      const now = new Date();
      await db
        .update(organizationInvitations)
        .set({
          tokenHash: hashInvitationToken(token),
          expiresAt: new Date(now.getTime() + INVITATION_TTL_MS),
          updatedAt: now,
        })
        .where(eq(organizationInvitations.id, invitation.id));

      const [shop] = await db
        .select({ name: organizations.name })
        .from(organizations)
        .where(eq(organizations.id, req.activeOrganization!.id))
        .limit(1);

      await sendOrganizationInvitation(
        invitation.email,
        shop?.name ?? "a StockFlow shop",
        token,
      );
      res.status(200).json({ success: true });
    } catch (error) {
      next(error);
    }
  },
);

router.delete(
  "/invitations/:invitationId",
  requireOrganizationRole("owner"),
  async (req, res, next) => {
    const id = memberIdSchema.safeParse(req.params.invitationId);
    if (!id.success) {
      res.status(400).json({ success: false, message: "Invalid invitation." });
      return;
    }

    try {
      const [invitation] = await db
        .update(organizationInvitations)
        .set({ revokedAt: new Date(), updatedAt: new Date() })
        .where(
          and(
            eq(organizationInvitations.id, id.data),
            eq(
              organizationInvitations.organizationId,
              req.activeOrganization!.id,
            ),
            isNull(organizationInvitations.acceptedAt),
            isNull(organizationInvitations.revokedAt),
          ),
        )
        .returning({ id: organizationInvitations.id });

      if (!invitation) {
        throw new AppError("Invitation not found.", 404);
      }

      res.status(200).json({ success: true });
    } catch (error) {
      next(error);
    }
  },
);

export default router;
