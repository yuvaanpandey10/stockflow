import { and, eq } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import { env } from "../../config/env.js";
import { db } from "../../db/client.js";
import { categories } from "../../db/schema/categories.js";
import { memberships } from "../../db/schema/memberships.js";
import { organizations } from "../../db/schema/organizations.js";
import { products } from "../../db/schema/products.js";
import { saleItems, sales } from "../../db/schema/sales.js";
import { stockMovements } from "../../db/schema/stock-movements.js";
import { AppError } from "../../utils/app-error.js";
import { requireAuthentication } from "../auth/auth.middleware.js";

const router: ReturnType<typeof Router> = Router();
const deleteShopSchema = z
  .object({
    confirmation: z.literal("DELETE"),
    shopName: z.string().trim().min(1).max(160),
  })
  .strict();
router.use(requireAuthentication);

router.delete("/:organizationId", async (req, res, next) => {
  if (env.DEMO_MODE) {
    res.status(403).json({
      success: false,
      message: "Shop deletion is disabled in the demo environment.",
    });
    return;
  }

  const parsed = deleteShopSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: "Type the shop name and DELETE to confirm permanent deletion.",
    });
    return;
  }

  const organizationId = req.params.organizationId;

  if (
    typeof organizationId !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      organizationId,
    )
  ) {
    res.status(400).json({ success: false, message: "Invalid shop." });
    return;
  }

  try {
    await db.transaction(async (tx) => {
      const [shop] = await tx
        .select({ id: organizations.id, name: organizations.name })
        .from(organizations)
        .where(eq(organizations.id, organizationId))
        .limit(1)
        .for("update");

      if (!shop) throw new AppError("Shop not found.", 404);
      if (shop.name !== parsed.data.shopName) {
        throw new AppError(
          "The shop name does not match. Nothing was deleted.",
          400,
        );
      }

      const [owner] = await tx
        .select({ id: memberships.id })
        .from(memberships)
        .where(
          and(
            eq(memberships.organizationId, organizationId),
            eq(memberships.userId, req.authUser!.id),
            eq(memberships.role, "owner"),
            eq(memberships.status, "active"),
          ),
        )
        .limit(1);

      if (!owner) {
        throw new AppError(
          "Only an active shop owner can permanently delete this shop.",
          403,
        );
      }

      // Remove the shop's ledger and sales before its products and tenant row.
      await tx
        .delete(saleItems)
        .where(eq(saleItems.organizationId, organizationId));
      await tx
        .delete(stockMovements)
        .where(eq(stockMovements.organizationId, organizationId));
      await tx.delete(sales).where(eq(sales.organizationId, organizationId));
      await tx
        .delete(products)
        .where(eq(products.organizationId, organizationId));
      await tx
        .delete(categories)
        .where(eq(categories.organizationId, organizationId));
      await tx
        .delete(memberships)
        .where(eq(memberships.organizationId, organizationId));
      await tx
        .delete(organizations)
        .where(eq(organizations.id, organizationId));
    });

    res.status(200).json({
      success: true,
      message:
        "The shop and its associated data have been permanently deleted.",
    });
  } catch (error) {
    next(error);
  }
});

export default router;
