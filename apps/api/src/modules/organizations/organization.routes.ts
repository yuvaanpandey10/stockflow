import { Router } from "express";
import { requireAuthentication } from "../auth/auth.middleware.js";
import { createOrganizationSchema } from "./organization.schemas.js";
import {
  createOrganization,
  listUserOrganizations,
} from "./organization.service.js";

const router: ReturnType<typeof Router> = Router();

router.use(requireAuthentication);

router.get("/", async (req, res, next) => {
  try {
    const organizations = await listUserOrganizations(req.authUser!.id);
    res.status(200).json({ success: true, organizations });
  } catch (error) {
    next(error);
  }
});

router.post("/", async (req, res, next) => {
  const parsed = createOrganizationSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: "Invalid shop details.",
      errors: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  try {
    const organization = await createOrganization(
      req.authUser!.id,
      parsed.data,
    );
    res.status(201).json({ success: true, organization });
  } catch (error) {
    next(error);
  }
});

export default router;
