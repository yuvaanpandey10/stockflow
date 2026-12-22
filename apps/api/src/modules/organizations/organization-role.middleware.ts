import type { RequestHandler } from "express";
import type { OrganizationRole } from "./organization-context.middleware.js";

export const requireOrganizationRole = (
  ...allowedRoles: OrganizationRole[]
): RequestHandler => {
  return (req, res, next) => {
    const role = req.activeOrganization?.role;

    if (!role || !allowedRoles.includes(role)) {
      res.status(403).json({
        success: false,
        message:
          "You do not have permission to perform this action in this shop.",
      });
      return;
    }

    next();
  };
};
