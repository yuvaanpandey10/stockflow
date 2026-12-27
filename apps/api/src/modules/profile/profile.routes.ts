import { Router } from "express";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "../../db/client.js";
import { users } from "../../db/schema/users.js";
import { requireAuthentication } from "../auth/auth.middleware.js";

const router: ReturnType<typeof Router> = Router();
const updateProfileSchema = z.object({
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
});

router.use(requireAuthentication);

router.patch("/", async (req, res, next) => {
  const parsed = updateProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    res
      .status(400)
      .json({
        success: false,
        message: "Invalid profile details.",
        errors: parsed.error.flatten().fieldErrors,
      });
    return;
  }
  try {
    const [user] = await db
      .update(users)
      .set({
        firstName: parsed.data.firstName,
        lastName: parsed.data.lastName,
        updatedAt: new Date(),
      })
      .where(eq(users.id, req.authUser!.id))
      .returning({
        id: users.id,
        email: users.emailNormalized,
        firstName: users.firstName,
        lastName: users.lastName,
      });
    if (!user) {
      res.status(404).json({ success: false, message: "Account not found." });
      return;
    }
    res.status(200).json({ success: true, user });
  } catch (error) {
    next(error);
  }
});

export default router;
