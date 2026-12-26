import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import type { OrganizationRole } from "./organization-context.middleware.js";
import { requireOrganizationRole } from "./organization-role.middleware.js";

const app = express();

app.use((req, _res, next) => {
  const role = req.header("x-test-role") as OrganizationRole | undefined;
  if (role) {
    req.activeOrganization = {
      id: "organization-1",
      role,
    };
  }
  next();
});

app.get(
  "/member",
  requireOrganizationRole("owner", "staff"),
  (_req, res) => {
    res.status(204).end();
  },
);

app.post(
  "/protected",
  requireOrganizationRole("owner"),
  (_req, res) => {
    res.status(204).end();
  },
);

describe("shop role authorization", () => {
  it("allows owners to perform owner-level actions", async () => {
    const response = await request(app)
      .post("/protected")
      .set("x-test-role", "owner");

    expect(response.status).toBe(204);
  });

  it("allows staff to use member-level endpoints", async () => {
    const response = await request(app)
      .get("/member")
      .set("x-test-role", "staff");

    expect(response.status).toBe(204);
  });

  it("denies staff from owner-level actions", async () => {
    const response = await request(app)
      .post("/protected")
      .set("x-test-role", "staff");

    expect(response.status).toBe(403);
    expect(response.body).toMatchObject({
      success: false,
      message:
        "You do not have permission to perform this action in this shop.",
    });
  });

  it("denies requests without an active shop context", async () => {
    const response = await request(app).post("/protected");

    expect(response.status).toBe(403);
  });
});
