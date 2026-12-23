import { Router } from "express";
import { requireAuthentication } from "../auth/auth.middleware.js";
import { requireOrganizationMembership } from "../organizations/organization-context.middleware.js";
import { requireOrganizationRole } from "../organizations/organization-role.middleware.js";
import {
  categoryIdSchema,
  createCategorySchema,
  updateCategorySchema,
} from "./category.schemas.js";
import {
  createCategory,
  deleteCategory,
  listCategories,
  updateCategory,
} from "./category.service.js";

const router: ReturnType<typeof Router> = Router();

router.use(requireAuthentication, requireOrganizationMembership);

router.get("/", async (req, res, next) => {
  try {
    const categories = await listCategories(req.activeOrganization!.id);
    res.status(200).json({ success: true, categories });
  } catch (error) {
    next(error);
  }
});

router.post(
  "/",
  requireOrganizationRole("owner", "admin", "manager"),
  async (req, res, next) => {
    const parsed = createCategorySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Invalid category details.",
        errors: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    try {
      const category = await createCategory(
        req.activeOrganization!.id,
        parsed.data,
      );
      res.status(201).json({ success: true, category });
    } catch (error) {
      next(error);
    }
  },
);

router.patch(
  "/:categoryId",
  requireOrganizationRole("owner", "admin", "manager"),
  async (req, res, next) => {
    const parsedId = categoryIdSchema.safeParse(req.params.categoryId);
    if (!parsedId.success) {
      res.status(400).json({
        success: false,
        message: "Invalid category identifier.",
      });
      return;
    }

    const parsed = updateCategorySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Invalid category details.",
        errors: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    try {
      const category = await updateCategory(
        req.activeOrganization!.id,
        parsedId.data,
        parsed.data,
      );
      res.status(200).json({ success: true, category });
    } catch (error) {
      next(error);
    }
  },
);

router.delete(
  "/:categoryId",
  requireOrganizationRole("owner", "admin", "manager"),
  async (req, res, next) => {
    const parsedId = categoryIdSchema.safeParse(req.params.categoryId);
    if (!parsedId.success) {
      res.status(400).json({
        success: false,
        message: "Invalid category identifier.",
      });
      return;
    }

    try {
      await deleteCategory(req.activeOrganization!.id, parsedId.data);
      res.status(200).json({ success: true });
    } catch (error) {
      next(error);
    }
  },
);

export default router;
