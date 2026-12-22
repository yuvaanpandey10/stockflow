import { Router } from "express";
import { requireAuthentication } from "../auth/auth.middleware.js";
import { requireOrganizationMembership } from "../organizations/organization-context.middleware.js";
import { requireOrganizationRole } from "../organizations/organization-role.middleware.js";
import inventoryRouter from "./inventory.routes.js";
import { createProductSchema } from "./product.schemas.js";
import { createProduct, listProducts } from "./product.service.js";

const router: ReturnType<typeof Router> = Router();

router.use(requireAuthentication, requireOrganizationMembership);

router.get("/", async (req, res, next) => {
  try {
    const products = await listProducts(req.activeOrganization!.id);
    res.status(200).json({ success: true, products });
  } catch (error) {
    next(error);
  }
});

router.post(
  "/",
  requireOrganizationRole("owner", "admin", "manager"),
  async (req, res, next) => {
    const parsed = createProductSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Invalid product details.",
        errors: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    try {
      const product = await createProduct(
        req.activeOrganization!.id,
        req.authUser!.id,
        parsed.data,
      );
      res.status(201).json({ success: true, product });
    } catch (error) {
      next(error);
    }
  },
);

router.use(inventoryRouter);

export default router;
import { Router } from "express";
import { requireOrganizationRole } from "../organizations/organization-role.middleware.js";
import { adjustStockSchema, productIdSchema } from "./inventory.schemas.js";
import {
  adjustProductStock,
  listProductMovements,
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
