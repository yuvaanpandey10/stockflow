import { Router } from "express";
import { requireAuthentication } from "../auth/auth.middleware.js";
import { requireOrganizationMembership } from "../organizations/organization-context.middleware.js";
import { adjustStockSchema } from "./inventory.schemas.js";
import {
  adjustProductStock,
  listProductMovements,
} from "./inventory.service.js";

const router: ReturnType<typeof Router> = Router();

router.use(requireAuthentication, requireOrganizationMembership);

router.get("/:productId/movements", async (req, res, next) => {
  try {
    const movements = await listProductMovements(
      req.activeOrganization!.id,
      req.params.productId,
    );
    res.status(200).json({ success: true, movements });
  } catch (error) {
    next(error);
  }
});

router.post("/:productId/adjustments", async (req, res, next) => {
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
      req.params.productId,
      req.authUser!.id,
      parsed.data,
    );
    res.status(201).json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
});

export default router;
