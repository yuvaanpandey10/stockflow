import { createHash, randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import { env } from "../../config/env.js";
import { db } from "../../db/client.js";
import { products } from "../../db/schema/products.js";
import { AppError } from "../../utils/app-error.js";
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

const productImageUploadSchema = z
  .object({
    contentType: z.enum(["image/png", "image/jpeg", "image/webp"]),
  })
  .strict();

router.post(
  "/:productId/image-upload",
  requireOrganizationRole("owner"),
  async (req, res, next) => {
    const parsedId = productIdSchema.safeParse(req.params.productId);
    const parsedBody = productImageUploadSchema.safeParse(req.body);
    if (!parsedId.success || !parsedBody.success) {
      res.status(400).json({
        success: false,
        message: "Invalid product image upload request.",
      });
      return;
    }
    try {
      const {
        CLOUDINARY_CLOUD_NAME,
        CLOUDINARY_API_KEY,
        CLOUDINARY_API_SECRET,
      } = env;
      if (
        !CLOUDINARY_CLOUD_NAME ||
        !CLOUDINARY_API_KEY ||
        !CLOUDINARY_API_SECRET
      ) {
        throw new AppError(
          "Product image uploads are not configured. Set the Cloudinary environment variables.",
          503,
        );
      }
      const [product] = await db
        .select({ id: products.id })
        .from(products)
        .where(
          and(
            eq(products.id, parsedId.data),
            eq(products.organizationId, req.activeOrganization!.id),
            eq(products.isActive, true),
          ),
        )
        .limit(1);
      if (!product) throw new AppError("Product not found.", 404);
      const timestamp = Math.floor(Date.now() / 1000);
      const assetFolder = `stockflow/shops/${req.activeOrganization!.id}/products`;
      const publicId = `product-${parsedId.data}-${randomUUID()}`;
      const parameters = {
        asset_folder: assetFolder,
        public_id: publicId,
        timestamp: String(timestamp),
      };
      const signatureBase = Object.entries(parameters)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, value]) => `${key}=${value}`)
        .join("&");
      const signature = createHash("sha256")
        .update(`${signatureBase}${CLOUDINARY_API_SECRET}`)
        .digest("hex");
      res.status(200).json({
        success: true,
        upload: {
          cloudName: CLOUDINARY_CLOUD_NAME,
          apiKey: CLOUDINARY_API_KEY,
          timestamp,
          assetFolder,
          publicId,
          signature,
        },
      });
    } catch (error) {
      next(error);
    }
  },
);
router.post("/", requireOrganizationRole("owner"), async (req, res, next) => {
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
});

router.patch(
  "/:productId",
  requireOrganizationRole("owner"),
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
  requireOrganizationRole("owner"),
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
