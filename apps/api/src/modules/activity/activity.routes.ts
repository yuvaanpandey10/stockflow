import { Router } from "express";
import { requireAuthentication } from "../auth/auth.middleware.js";
import { requireOrganizationMembership } from "../organizations/organization-context.middleware.js";
import { listOrganizationActivity } from "./activity.service.js";

const router: ReturnType<typeof Router> = Router();

router.use(requireAuthentication, requireOrganizationMembership);

router.get("/", async (req, res, next) => {
  try {
    const activities = await listOrganizationActivity(
      req.activeOrganization!.id,
    );
    res.status(200).json({ success: true, activities });
  } catch (error) {
    next(error);
  }
});

export default router;
