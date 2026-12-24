import { Router } from "express";
import { requireAuthentication } from "../auth/auth.middleware.js";
import { requireOrganizationMembership } from "../organizations/organization-context.middleware.js";
import { requireOrganizationRole } from "../organizations/organization-role.middleware.js";
import inventoryRouter from "./inventory.routes.js";
import {
  createProductSchema,
  listProductsQuerySchema,
  updateProductSchema,
} from "./product.schemas.js";
import { productIdSchema } from "./inventory.schemas.js";
import {
  archiveProduct,
  createProduct,
  listProducts,
  updateProduct,
} from "./product.service.js";

const router: ReturnType<typeof Router> = Router();

router.use(requireAuthentication, requireOrganizationMembership);

router.get("/", async (req, res, next) => {
  const parsed = listProductsQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: "Invalid product listing filters.",
      errors: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  try {
    const result = await listProducts(req.activeOrganization!.id, parsed.data);
    res.status(200).json({ success: true, ...result });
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

router.patch(
  "/:productId",
  requireOrganizationRole("owner", "admin", "manager"),
  async (req, res, next) => {
    const parsed = updateProductSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Invalid product details.",
        errors: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const productId = req.params.productId;
    if (typeof productId !== "string") {
      res.status(400).json({
        success: false,
        message: "Invalid product identifier.",
      });
      return;
    }

    try {
      const product = await updateProduct(
        req.activeOrganization!.id,
        productId,
        parsed.data,
      );
      res.status(200).json({ success: true, product });
    } catch (error) {
      next(error);
    }
  },
);

router.post(
  "/:productId/archive",
  requireOrganizationRole("owner", "admin", "manager"),
  async (req, res, next) => {
    const parsedProductId = productIdSchema.safeParse(req.params.productId);
    if (!parsedProductId.success) {
      res
        .status(400)
        .json({ success: false, message: "Invalid product identifier." });
      return;
    }

    try {
      const product = await archiveProduct(
        req.activeOrganization!.id,
        parsedProductId.data,
      );
      res.status(200).json({ success: true, product });
    } catch (error) {
      next(error);
    }
  },
);

router.use(inventoryRouter);

export default router;
