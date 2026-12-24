import { Router } from "express";
import { requireOrganizationRole } from "../organizations/organization-role.middleware.js";
import {
  adjustStockSchema,
  productIdSchema,
  receiveStockSchema,
} from "./inventory.schemas.js";
import {
  adjustProductStock,
  listProductMovements,
  receiveProductStock,
} from "./inventory.service.js";

const router: ReturnType<typeof Router> = Router();

router.get("/:productId/movements", async (req, res, next) => {
  const parsedProductId = productIdSchema.safeParse(req.params.productId);
  if (!parsedProductId.success) {
    res
      .status(400)
      .json({ success: false, message: "Invalid product identifier." });
    return;
  }

  try {
    const movements = await listProductMovements(
      req.activeOrganization!.id,
      parsedProductId.data,
    );
    res.status(200).json({ success: true, movements });
  } catch (error) {
    next(error);
  }
});

router.post(
  "/:productId/receipts",
  requireOrganizationRole("owner", "admin", "manager"),
  async (req, res, next) => {
    const parsedProductId = productIdSchema.safeParse(req.params.productId);
    if (!parsedProductId.success) {
      res
        .status(400)
        .json({ success: false, message: "Invalid product identifier." });
      return;
    }

    const parsed = receiveStockSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Invalid stock receipt.",
        errors: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    try {
      const result = await receiveProductStock(
        req.activeOrganization!.id,
        parsedProductId.data,
        req.authUser!.id,
        parsed.data,
      );
      res.status(201).json({ success: true, ...result });
    } catch (error) {
      next(error);
    }
  },
);

router.post(
  "/:productId/adjustments",
  requireOrganizationRole("owner", "admin", "manager"),
  async (req, res, next) => {
    const parsedProductId = productIdSchema.safeParse(req.params.productId);
    if (!parsedProductId.success) {
      res
        .status(400)
        .json({ success: false, message: "Invalid product identifier." });
      return;
    }

    const parsed = adjustStockSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Invalid stock adjustment.",
        errors: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    try {
      const result = await adjustProductStock(
        req.activeOrganization!.id,
        parsedProductId.data,
        req.authUser!.id,
        parsed.data,
      );
      res.status(201).json({ success: true, ...result });
    } catch (error) {
      next(error);
    }
  },
);

export default router;
