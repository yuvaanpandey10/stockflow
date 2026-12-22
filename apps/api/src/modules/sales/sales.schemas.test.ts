import { describe, expect, it } from "vitest";
import { createSaleSchema } from "./sales.schemas.js";

describe("createSaleSchema", () => {
  it("accepts a cart with positive whole-number quantities", () => {
    expect(
      createSaleSchema.safeParse({
        items: [
          {
            productId: "11111111-1111-4111-8111-111111111111",
            quantity: 2,
          },
        ],
      }).success,
    ).toBe(true);
  });

  it("rejects empty carts, invalid quantities, and duplicate products", () => {
    const id = "11111111-1111-4111-8111-111111111111";
    expect(createSaleSchema.safeParse({ items: [] }).success).toBe(false);
    expect(
      createSaleSchema.safeParse({
        items: [{ productId: id, quantity: 0 }],
      }).success,
    ).toBe(false);
    expect(
      createSaleSchema.safeParse({
        items: [
          { productId: id, quantity: 1 },
          { productId: id, quantity: 2 },
        ],
      }).success,
    ).toBe(false);
  });

  it("rejects client-supplied prices and totals", () => {
    expect(
      createSaleSchema.safeParse({
        items: [
          {
            productId: "11111111-1111-4111-8111-111111111111",
            quantity: 1,
            price: 1,
          },
        ],
        totalMinor: 1,
      }).success,
    ).toBe(false);
  });
});
