import { Router } from "express";
import { requireAuthentication } from "../auth/auth.middleware.js";
import { requireOrganizationMembership } from "../organizations/organization-context.middleware.js";
import { requireOrganizationRole } from "../organizations/organization-role.middleware.js";
import { createSaleSchema, saleIdSchema } from "./sales.schemas.js";
import { cancelSale, createSale, getSale, listSales } from "./sales.service.js";

const router: ReturnType<typeof Router> = Router();

router.use(requireAuthentication, requireOrganizationMembership);

router.get("/", async (req, res, next) => {
  try {
    const result = await listSales(req.activeOrganization!.id);
    res.status(200).json({ success: true, sales: result });
  } catch (error) {
    next(error);
  }
});

router.post(
  "/:saleId/cancel",
  requireOrganizationRole("owner"),
  async (req, res, next) => {
    const parsed = saleIdSchema.safeParse(req.params.saleId);
    if (!parsed.success) {
      res
        .status(400)
        .json({ success: false, message: "Invalid sale identifier." });
      return;
    }

    try {
      const sale = await cancelSale(
        req.activeOrganization!.id,
        req.authUser!.id,
        parsed.data,
      );
      res.status(200).json({ success: true, sale });
    } catch (error) {
      next(error);
    }
  },
);
router.get("/:saleId", async (req, res, next) => {
  const parsed = saleIdSchema.safeParse(req.params.saleId);
  if (!parsed.success) {
    res
      .status(400)
      .json({ success: false, message: "Invalid sale identifier." });
    return;
  }

  try {
    const sale = await getSale(req.activeOrganization!.id, parsed.data);
    res.status(200).json({ success: true, sale });
  } catch (error) {
    next(error);
  }
});

router.post("/", async (req, res, next) => {
  const parsed = createSaleSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: "Invalid checkout details.",
      errors: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  const idempotencyKey = req.get("Idempotency-Key");
  if (
    idempotencyKey !== undefined &&
    !/^[\x21-\x7E]{1,255}$/.test(idempotencyKey)
  ) {
    res.status(400).json({
      success: false,
      message: "Invalid Idempotency-Key header.",
    });
    return;
  }

  try {
    const sale = await createSale(
      req.activeOrganization!.id,
      req.authUser!.id,
      parsed.data,
      idempotencyKey,
    );
    res.status(201).json({ success: true, sale });
  } catch (error) {
    next(error);
  }
});

export default router;
