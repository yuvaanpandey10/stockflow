import { describe, expect, it } from "vitest";
import { createOrganizationSchema } from "./organization.schemas.js";

describe("createOrganizationSchema", () => {
  it("normalizes slug, currency, and defaults", () => {
    const result = createOrganizationSchema.parse({
      name: "  My Shop  ",
      slug: "  MY-SHOP  ",
      currencyCode: "npr",
      timezone: "Asia/Kathmandu",
    });

    expect(result).toEqual({
      name: "My Shop",
      slug: "my-shop",
      currencyCode: "NPR",
      timezone: "Asia/Kathmandu",
    });
  });

  it("rejects malformed slugs", () => {
    expect(
      createOrganizationSchema.safeParse({
        name: "My Shop",
        slug: "my shop",
      }).success,
    ).toBe(false);
  });

  it("rejects unknown timezones", () => {
    expect(
      createOrganizationSchema.safeParse({
        name: "My Shop",
        slug: "my-shop",
        timezone: "Not/A-Timezone",
      }).success,
    ).toBe(false);
  });
});
