import { Router } from "express";
import { requireAuthentication } from "../auth/auth.middleware.js";
import { requireOrganizationMembership } from "../organizations/organization-context.middleware.js";
import { getDashboardSummary } from "./dashboard.service.js";

const router: ReturnType<typeof Router> = Router();

router.use(requireAuthentication, requireOrganizationMembership);

router.get("/", async (req, res, next) => {
  try {
    const dashboard = await getDashboardSummary(req.activeOrganization!.id);
    res.status(200).json({ success: true, dashboard });
  } catch (error) {
    next(error);
  }
});

export default router;
