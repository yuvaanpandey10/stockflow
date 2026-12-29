import { createHash, randomBytes, randomUUID } from "node:crypto";
import request from "supertest";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { env } from "../../config/env.js";
import app from "../../app.js";
import { closeDatabaseConnection, db } from "../../db/client.js";
import { organizationInvitations } from "../../db/schema/organization-invitations.js";
import { memberships } from "../../db/schema/memberships.js";
import { organizations } from "../../db/schema/organizations.js";
import { sessions } from "../../db/schema/sessions.js";
import { users } from "../../db/schema/users.js";
import { createSessionToken, hashSessionToken } from "../auth/session-token.js";
import { createOrganization } from "../organizations/organization.service.js";

const describeWithDatabase =
  process.env.RUN_DB_INTEGRATION === "true" ? describe : describe.skip;

describeWithDatabase("Organization invitation API integration", () => {
  let ownerId = "";
  let staffId = "";
  let inviteeId = "";
  let otherId = "";
  let ownerToken = "";
  let staffToken = "";
  let inviteeToken = "";
  let otherToken = "";
  let organizationId = "";

  const cookie = (token: string) => `${env.SESSION_COOKIE_NAME}=${token}`;
  const invitationToken = () => randomBytes(32).toString("hex");
  const tokenHash = (token: string) =>
    createHash("sha256").update(token).digest("hex");

  async function createInvitation(email: string, token: string) {
    const [invitation] = await db
      .insert(organizationInvitations)
      .values({
        organizationId,
        invitedByUserId: ownerId,
        email,
        tokenHash: tokenHash(token),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      })
      .returning({ id: organizationInvitations.id });

    if (!invitation) {
      throw new Error("Could not create an invitation test record.");
    }
    return invitation.id;
  }

  async function accept(token: string, sessionToken: string) {
    return request(app)
      .post("/api/v1/auth/invitations/accept")
      .set("Cookie", cookie(sessionToken))
      .set("Origin", env.CLIENT_URL)
      .send({ token });
  }

  beforeAll(async () => {
    const [owner] = await db
      .insert(users)
      .values({
        emailNormalized: `invitation-owner-${randomUUID()}@example.test`,
        passwordHash: "integration-test-only",
        firstName: "Invitation",
        lastName: "Owner",
        emailVerifiedAt: new Date(),
      })
      .returning({ id: users.id });
    const [staff] = await db
      .insert(users)
      .values({
        emailNormalized: `invitation-staff-${randomUUID()}@example.test`,
        passwordHash: "integration-test-only",
        firstName: "Invitation",
        lastName: "Staff",
        emailVerifiedAt: new Date(),
      })
      .returning({ id: users.id });
    const [invitee] = await db
      .insert(users)
      .values({
        emailNormalized: `invitation-recipient-${randomUUID()}@example.test`,
        passwordHash: "integration-test-only",
        firstName: "Invitation",
        lastName: "Recipient",
        emailVerifiedAt: new Date(),
      })
      .returning({ id: users.id, email: users.emailNormalized });
    const [other] = await db
      .insert(users)
      .values({
        emailNormalized: `invitation-other-${randomUUID()}@example.test`,
        passwordHash: "integration-test-only",
        firstName: "Other",
        lastName: "Account",
        emailVerifiedAt: new Date(),
      })
      .returning({ id: users.id });

    if (!owner || !staff || !invitee || !other) {
      throw new Error("Could not create invitation integration users.");
    }

    ownerId = owner.id;
    staffId = staff.id;
    inviteeId = invitee.id;
    otherId = other.id;
    ownerToken = createSessionToken();
    staffToken = createSessionToken();
    inviteeToken = createSessionToken();
    otherToken = createSessionToken();

    await db.insert(sessions).values([
      {
        userId: ownerId,
        tokenHash: hashSessionToken(ownerToken),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
      {
        userId: staffId,
        tokenHash: hashSessionToken(staffToken),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
      {
        userId: inviteeId,
        tokenHash: hashSessionToken(inviteeToken),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
      {
        userId: otherId,
        tokenHash: hashSessionToken(otherToken),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    ]);

    const organization = await createOrganization(ownerId, {
      name: "Invitation Test Shop",
      slug: `invitation-test-${randomUUID()}`,
      currencyCode: "NPR",
      timezone: "Asia/Kathmandu",
    });
    organizationId = organization.id;

    await db.insert(memberships).values({
      organizationId,
      userId: staffId,
      role: "staff",
      status: "active",
    });
  }, 15000);

  afterAll(async () => {
    try {
      if (organizationId) {
        await db
          .delete(organizationInvitations)
          .where(eq(organizationInvitations.organizationId, organizationId));
        await db
          .delete(memberships)
          .where(eq(memberships.organizationId, organizationId));
        await db
          .delete(organizations)
          .where(eq(organizations.id, organizationId));
      }
      for (const userId of [ownerId, staffId, inviteeId, otherId]) {
        if (userId) await db.delete(users).where(eq(users.id, userId));
      }
    } finally {
      await closeDatabaseConnection();
    }
  }, 15000);

  it("allows owners to manage complete shop settings and keeps staff read-only", async () => {
    const updated = await request(app)
      .patch("/api/v1/organizations/current")
      .set("Cookie", cookie(ownerToken))
      .set("X-Organization-Id", organizationId)
      .set("Origin", env.CLIENT_URL)
      .send({
        name: "Configured Shop",
        currencyCode: "NPR",
        timezone: "Asia/Kathmandu",
        businessEmail: "hello@example.test",
        businessPhone: "+977-1-555-0100",
        website: "https://example.test",
        logoUrl: "https://example.test/logo.png",
        addressLine1: "123 Market Road",
        addressLine2: "Floor 2",
        city: "Kathmandu",
        region: "Bagmati",
        postalCode: "44600",
        countryCode: "NP",
        taxRegistrationNumber: "PAN-123456",
        taxRateBasisPoints: 1300,
        taxInclusive: true,
        invoicePrefix: "KTM",
        receiptFooter: "Thank you.",
        invoiceFooter: "Payment due on receipt.",
      });

    expect(updated.status).toBe(200);
    expect(updated.body.shop).toMatchObject({
      name: "Configured Shop",
      businessEmail: "hello@example.test",
      businessPhone: "+977-1-555-0100",
      website: "https://example.test",
      logoUrl: "https://example.test/logo.png",
      addressLine1: "123 Market Road",
      city: "Kathmandu",
      region: "Bagmati",
      countryCode: "NP",
      taxRegistrationNumber: "PAN-123456",
      taxRateBasisPoints: 1300,
      taxInclusive: true,
      invoicePrefix: "KTM",
      receiptFooter: "Thank you.",
      invoiceFooter: "Payment due on receipt.",
    });

    const readBack = await request(app)
      .get("/api/v1/organizations/current")
      .set("Cookie", cookie(staffToken))
      .set("X-Organization-Id", organizationId);
    expect(readBack.status).toBe(200);
    expect(readBack.body.shop.businessEmail).toBe("hello@example.test");
    expect(readBack.body.shop.taxRateBasisPoints).toBe(1300);

    const staffWrite = await request(app)
      .patch("/api/v1/organizations/current")
      .set("Cookie", cookie(staffToken))
      .set("X-Organization-Id", organizationId)
      .set("Origin", env.CLIENT_URL)
      .send({
        name: "Unauthorized Change",
        currencyCode: "NPR",
        timezone: "Asia/Kathmandu",
        businessEmail: "",
        businessPhone: "",
        website: "",
        logoUrl: "",
        addressLine1: "",
        addressLine2: "",
        city: "",
        region: "",
        postalCode: "",
        countryCode: "",
        taxRegistrationNumber: "",
        taxRateBasisPoints: 0,
        taxInclusive: false,
        invoicePrefix: "INV",
        receiptFooter: "",
        invoiceFooter: "",
      });
    expect(staffWrite.status).toBe(403);
  });

  it("rejects invalid shop tax rates and unsafe settings URLs", async () => {
    const response = await request(app)
      .patch("/api/v1/organizations/current")
      .set("Cookie", cookie(ownerToken))
      .set("X-Organization-Id", organizationId)
      .set("Origin", env.CLIENT_URL)
      .send({
        name: "Configured Shop",
        currencyCode: "NPR",
        timezone: "Asia/Kathmandu",
        businessEmail: "",
        businessPhone: "",
        website: "javascript:alert(1)",
        logoUrl: "",
        addressLine1: "",
        addressLine2: "",
        city: "",
        region: "",
        postalCode: "",
        countryCode: "",
        taxRegistrationNumber: "",
        taxRateBasisPoints: 10001,
        taxInclusive: false,
        invoicePrefix: "INV",
        receiptFooter: "",
        invoiceFooter: "",
      });

    expect(response.status).toBe(400);
  });

  it("restricts invitation management to owners and revokes pending invitations", async () => {
    const token = invitationToken();
    const invitationId = await createInvitation(
      `revoked-${randomUUID()}@example.test`,
      token,
    );

    const ownerList = await request(app)
      .get("/api/v1/organizations/current/invitations")
      .set("Cookie", cookie(ownerToken))
      .set("X-Organization-Id", organizationId);
    expect(ownerList.status).toBe(200);
    expect(ownerList.body.invitations).toHaveLength(1);

    const staffList = await request(app)
      .get("/api/v1/organizations/current/invitations")
      .set("Cookie", cookie(staffToken))
      .set("X-Organization-Id", organizationId);
    expect(staffList.status).toBe(403);

    const revoked = await request(app)
      .delete(`/api/v1/organizations/current/invitations/${invitationId}`)
      .set("Cookie", cookie(ownerToken))
      .set("X-Organization-Id", organizationId)
      .set("Origin", env.CLIENT_URL);
    expect(revoked.status).toBe(200);

    const rejected = await accept(token, otherToken);
    expect(rejected.status).toBe(400);
  });



  it("requires the invited verified account and consumes the token once", async () => {
    const [invitee] = await db
      .select({ email: users.emailNormalized })
      .from(users)
      .where(eq(users.id, inviteeId))
      .limit(1);
    if (!invitee) throw new Error("Invitation recipient not found.");

    const token = invitationToken();
    await createInvitation(invitee.email, token);

    const wrongAccount = await accept(token, otherToken);
    expect(wrongAccount.status).toBe(400);

    const accepted = await accept(token, inviteeToken);
    expect(accepted.status).toBe(200);
    expect(accepted.body.organization).toMatchObject({ id: organizationId });

    const [membership] = await db
      .select({
        role: memberships.role,
        status: memberships.status,
      })
      .from(memberships)
      .where(
        and(
          eq(memberships.organizationId, organizationId),
          eq(memberships.userId, inviteeId),
        ),
      )
      .limit(1);
    expect(membership).toEqual({ role: "staff", status: "active" });

    const replay = await accept(token, inviteeToken);
    expect(replay.status).toBe(400);
  });
  it("allows an owner to delete a shop without deleting their account", async () => {
    const denied = await request(app)
      .delete(`/api/v1/organizations/${organizationId}`)
      .set("Cookie", cookie(staffToken))
      .set("Origin", env.CLIENT_URL)
      .send({ shopName: "Invitation Test Shop", confirmation: "DELETE" });
    expect(denied.status).toBe(403);

    const deleted = await request(app)
      .delete(`/api/v1/organizations/${organizationId}`)
      .set("Cookie", cookie(ownerToken))
      .set("Origin", env.CLIENT_URL)
      .send({ shopName: "Invitation Test Shop", confirmation: "DELETE" });
    expect(deleted.status).toBe(200);

    const shops = await request(app)
      .get("/api/v1/organizations")
      .set("Cookie", cookie(ownerToken));
    expect(shops.status).toBe(200);
    expect(shops.body.organizations).toEqual([]);

    const account = await request(app)
      .get("/api/v1/auth/me")
      .set("Cookie", cookie(ownerToken));
    expect(account.status).toBe(200);
    expect(account.body.user.id).toBe(ownerId);
    organizationId = "";
  });

});
