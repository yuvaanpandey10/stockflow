import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { selectMock, whereMock } = vi.hoisted(() => ({
  selectMock: vi.fn(),
  whereMock: vi.fn(),
}));

vi.mock("../../db/client.js", () => ({
  db: {
    select: selectMock,
  },
}));

import { requireOrganizationMembership } from "./organization-context.middleware.js";

const organizationId = "123e4567-e89b-42d3-a456-426614174000";

function createApp() {
  const app = express();
  app.use((req, _res, next) => {
    req.authUser = {
      id: "user-1",
      email: "owner@example.com",
      firstName: "Shop",
      lastName: "Owner",
    };
    next();
  });
  app.get("/shop", requireOrganizationMembership, (req, res) => {
    res.json({ organization: req.activeOrganization });
  });
  return app;
}

describe("requireOrganizationMembership", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    selectMock.mockReturnValue({
      from: () => ({
        innerJoin: () => ({
          where: whereMock,
        }),
      }),
    });
  });

  it("rejects a missing organization header", async () => {
    const response = await request(createApp()).get("/shop");

    expect(response.status).toBe(400);
    expect(whereMock).not.toHaveBeenCalled();
  });

  it("rejects an invalid organization identifier", async () => {
    const response = await request(createApp())
      .get("/shop")
      .set("X-Organization-Id", "not-a-uuid");

    expect(response.status).toBe(400);
    expect(whereMock).not.toHaveBeenCalled();
  });

  it("prevents an authenticated user from selecting another shop without membership", async () => {
    whereMock.mockReturnValue({
      limit: async () => [],
    });

    const response = await request(createApp())
      .get("/shop")
      .set("X-Organization-Id", organizationId);

    expect(response.status).toBe(403);
  });

  it("attaches the verified shop and membership role", async () => {
    whereMock.mockReturnValue({
      limit: async () => [{ organizationId, role: "owner" }],
    });

    const response = await request(createApp())
      .get("/shop")
      .set("X-Organization-Id", organizationId);

    expect(response.status).toBe(200);
    expect(response.body.organization).toEqual({
      id: organizationId,
      role: "owner",
    });
  });
});
