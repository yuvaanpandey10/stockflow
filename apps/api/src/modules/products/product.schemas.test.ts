import { describe, expect, it } from "vitest";
import { createProductSchema } from "./product.schemas.js";

describe("createProductSchema", () => {
  it("trims and normalizes product details and applies defaults", () => {
    expect(
      createProductSchema.parse({
        name: "  Green Tea ",
        sku: " gt-01 ",
        sellingPriceMinor: 12500,
      }),
    ).toMatchObject({
      name: "Green Tea",
      sku: "GT-01",
      sellingPriceMinor: 12500,
      unit: "each",
      openingQuantity: 0,
      reorderLevel: 0,
      description: null,
    });
  });

  it("rejects invalid prices and negative quantities", () => {
    expect(
      createProductSchema.safeParse({
        name: "Tea",
        sellingPriceMinor: -1,
      }).success,
    ).toBe(false);
    expect(
      createProductSchema.safeParse({
        name: "Tea",
        sellingPriceMinor: 100,
        openingQuantity: -1,
      }).success,
    ).toBe(false);
  });

  it("rejects a blank product name", () => {
    expect(
      createProductSchema.safeParse({
        name: " ",
        sellingPriceMinor: 100,
      }).success,
    ).toBe(false);
  });
});
