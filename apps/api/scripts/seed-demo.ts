import argon2 from "argon2";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { env } from "../src/config/env.js";

const confirmation = "SEED_ONLY_IN_ISOLATED_STOCKFLOW_DEMO";
const expectedDatabase = "stockflow_demo";

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} must be configured.`);
  return value;
}

function validateTarget(): void {
  if (!env.DATABASE_URL) throw new Error("DATABASE_URL is required.");
  if (process.env.DEMO_SEED_CONFIRMATION !== confirmation) {
    throw new Error("Demo seed confirmation is missing.");
  }

  const databaseUrl = new URL(env.DATABASE_URL);
  const databaseName = decodeURIComponent(databaseUrl.pathname.slice(1));
  const expectedHost = required("DEMO_SEED_DATABASE_HOST").toLowerCase();

  if (
    databaseName !== expectedDatabase ||
    databaseName !== process.env.DEMO_SEED_DATABASE_NAME ||
    databaseUrl.hostname.toLowerCase() !== expectedHost
  ) {
    throw new Error(
      "Refusing to seed: DATABASE_URL does not match the configured demo database target.",
    );
  }

  if (env.NODE_ENV !== "production") {
    throw new Error("The hosted demo seed must run with NODE_ENV=production.");
  }
}

const categories = [
  {
    name: "Coffee & Tea",
    description: "Fictional drinks for the StockFlow demo.",
  },
  {
    name: "Office Essentials",
    description: "Fictional stationery and desk supplies.",
  },
  {
    name: "Kitchenware",
    description: "Fictional reusable kitchen products.",
  },
] as const;

const productDefinitions = [
  {
    sku: "DEMO-COF-500",
    name: "Northstar House Coffee 500g",
    category: "Coffee & Tea",
    description: "Demo medium-roast whole bean coffee.",
    sellingPriceMinor: 1299,
    costPriceMinor: 760,
    quantity: 24,
    reorderLevel: 5,
  },
  {
    sku: "DEMO-TEA-100",
    name: "Citrus Green Tea 100g",
    category: "Coffee & Tea",
    description: "Demo loose-leaf green tea with citrus notes.",
    sellingPriceMinor: 899,
    costPriceMinor: 480,
    quantity: 18,
    reorderLevel: 6,
  },
  {
    sku: "DEMO-NBK-A5",
    name: "Everyday Notebook A5",
    category: "Office Essentials",
    description: "Demo 160-page recycled-paper notebook.",
    sellingPriceMinor: 549,
    costPriceMinor: 240,
    quantity: 42,
    reorderLevel: 10,
  },
  {
    sku: "DEMO-MUG-350",
    name: "Stoneware Mug 350ml",
    category: "Kitchenware",
    description: "Demo reusable ceramic mug.",
    sellingPriceMinor: 1099,
    costPriceMinor: 520,
    quantity: 16,
    reorderLevel: 4,
  },
] as const;

const salesDefinitions = [
  {
    key: "demo-seed-sale-001",
    items: [{ sku: "DEMO-COF-500", quantity: 2 }],
  },
  {
    key: "demo-seed-sale-002",
    items: [
      { sku: "DEMO-NBK-A5", quantity: 3 },
      { sku: "DEMO-MUG-350", quantity: 1 },
    ],
  },
] as const;

async function main(): Promise<void> {
  validateTarget();

  const email = required("DEMO_ACCOUNT_EMAIL").toLowerCase();
  const password = required("DEMO_ACCOUNT_PASSWORD");
  const firstName = process.env.DEMO_ACCOUNT_FIRST_NAME?.trim() || "Demo";
  const lastName = process.env.DEMO_ACCOUNT_LAST_NAME?.trim() || "Reviewer";
  const organizationName =
    process.env.DEMO_ORGANIZATION_NAME?.trim() || "Northstar Supply Demo";
  const organizationSlug =
    process.env.DEMO_ORGANIZATION_SLUG?.trim() || "northstar-supply-demo";

  if (password.length < 16 || password.length > 128) {
    throw new Error("DEMO_ACCOUNT_PASSWORD must contain 16 to 128 characters.");
  }
  if (email.length > 320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("DEMO_ACCOUNT_EMAIL must be a valid email address.");
  }

  const client = postgres(env.DATABASE_URL!, {
    max: 1,
    idle_timeout: 10,
    connect_timeout: 10,
  });

  try {
    await migrate(drizzle(client), {
      migrationsFolder: resolve(process.cwd(), "src/db/migrations"),
    });

    const counts = await client.begin(async (tx) => {
      const passwordHash = await argon2.hash(password, {
        type: argon2.argon2id,
        memoryCost: 19_456,
        timeCost: 2,
        parallelism: 1,
      });

      const [insertedUser] = await tx`
        INSERT INTO users (email_normalized, password_hash, first_name, last_name)
        VALUES (${email}, ${passwordHash}, ${firstName}, ${lastName})
        ON CONFLICT (email_normalized) DO NOTHING
        RETURNING id
      `;
      const [user] = await tx`
        SELECT id, is_active FROM users
        WHERE email_normalized = ${email}
        LIMIT 1
      `;
      if (!user || !user.is_active) {
        throw new Error(
          "The configured demo account exists but is not active.",
        );
      }

      await tx`
        UPDATE users
        SET email_verified_at = COALESCE(email_verified_at, now())
        WHERE id = ${user.id}
      `;

      await tx`
        INSERT INTO organizations (name, slug, currency_code, timezone)
        VALUES (${organizationName}, ${organizationSlug}, 'USD', 'Asia/Kathmandu')
        ON CONFLICT (slug) DO NOTHING
      `;
      const [organization] = await tx`
        SELECT id, status FROM organizations
        WHERE slug = ${organizationSlug}
        LIMIT 1
      `;
      if (!organization || organization.status !== "active") {
        throw new Error("The configured demo organization is not active.");
      }

      await tx`
        INSERT INTO memberships (organization_id, user_id, role, status)
        VALUES (${organization.id}, ${user.id}, 'owner', 'active')
        ON CONFLICT (organization_id, user_id) DO NOTHING
      `;
      const [membership] = await tx`
        SELECT role, status FROM memberships
        WHERE organization_id = ${organization.id}
          AND user_id = ${user.id}
        LIMIT 1
      `;
      if (
        !membership ||
        membership.status !== "active" ||
        membership.role !== "owner"
      ) {
        throw new Error(
          "The demo account must have an active owner membership.",
        );
      }

      const categoryIds = new Map<string, string>();
      for (const category of categories) {
        await tx`
          INSERT INTO categories (organization_id, name, description)
          VALUES (${organization.id}, ${category.name}, ${category.description})
          ON CONFLICT (organization_id, name) DO NOTHING
        `;
        const [row] = await tx`
          SELECT id FROM categories
          WHERE organization_id = ${organization.id}
            AND name = ${category.name}
          LIMIT 1
        `;
        if (!row) {
          throw new Error(`Could not create demo category: ${category.name}`);
        }
        categoryIds.set(category.name, row.id);
      }

      const productIds = new Map<
        string,
        {
          id: string;
          name: string;
          unit: string;
          price: number;
          sku: string;
        }
      >();
      let newProducts = 0;
      for (const product of productDefinitions) {
        const categoryId = categoryIds.get(product.category);
        if (!categoryId) {
          throw new Error(`Missing demo category: ${product.category}`);
        }

        const inserted = await tx`
          INSERT INTO products (
            organization_id, category_id, name, sku, description,
            selling_price_minor, cost_price_minor, unit, on_hand_quantity,
            reorder_level, is_active
          )
          VALUES (
            ${organization.id}, ${categoryId}, ${product.name}, ${product.sku},
            ${product.description}, ${product.sellingPriceMinor},
            ${product.costPriceMinor}, 'each', ${product.quantity},
            ${product.reorderLevel}, true
          )
          ON CONFLICT (organization_id, sku) WHERE sku IS NOT NULL DO NOTHING
          RETURNING id
        `;
        const [row] = await tx`
          SELECT id, name, sku, unit, selling_price_minor
          FROM products
          WHERE organization_id = ${organization.id} AND sku = ${product.sku}
          LIMIT 1
        `;
        if (!row) {
          throw new Error(`Could not create demo product: ${product.sku}`);
        }

        productIds.set(product.sku, {
          id: row.id,
          name: row.name,
          sku: row.sku,
          unit: row.unit,
          price: Number(row.selling_price_minor),
        });

        if (inserted.length > 0) {
          newProducts += 1;
          await tx`
            INSERT INTO stock_movements (
              organization_id, product_id, actor_user_id, type,
              quantity_delta, quantity_after, reason, source_type
            )
            VALUES (
              ${organization.id}, ${row.id}, ${user.id}, 'opening_balance',
              ${product.quantity}, ${product.quantity},
              'Initial fictional StockFlow demo stock', 'demo_seed'
            )
          `;
        }
      }

      let newSales = 0;
      for (const saleDefinition of salesDefinitions) {
        const resolvedItems = saleDefinition.items.map((item) => {
          const product = productIds.get(item.sku);
          if (!product) throw new Error(`Missing demo product: ${item.sku}`);
          return { ...product, quantity: item.quantity };
        });
        const totalMinor = resolvedItems.reduce(
          (sum, item) => sum + item.price * item.quantity,
          0,
        );
        const requestHash = createHash("sha256")
          .update(
            JSON.stringify(
              resolvedItems.map(({ id, quantity }) => ({ id, quantity })),
            ),
          )
          .digest("hex");

        const [sale] = await tx`
          INSERT INTO sales (
            organization_id, created_by_user_id, currency_code, total_minor,
            idempotency_key, request_hash
          )
          VALUES (
            ${organization.id}, ${user.id}, 'USD', ${totalMinor},
            ${saleDefinition.key}, ${requestHash}
          )
          ON CONFLICT (organization_id, idempotency_key)
            WHERE idempotency_key IS NOT NULL DO NOTHING
          RETURNING id
        `;
        if (!sale) continue;

        newSales += 1;
        for (const item of resolvedItems) {
          const [updatedProduct] = await tx`
            UPDATE products
            SET on_hand_quantity = on_hand_quantity - ${item.quantity},
                updated_at = now()
            WHERE id = ${item.id}
              AND organization_id = ${organization.id}
              AND on_hand_quantity >= ${item.quantity}
            RETURNING on_hand_quantity
          `;
          if (!updatedProduct) {
            throw new Error(`Insufficient demo stock for ${item.sku}.`);
          }

          await tx`
            INSERT INTO sale_items (
              organization_id, sale_id, product_id, product_name, sku,
              unit, quantity, unit_price_minor, line_total_minor
            )
            VALUES (
              ${organization.id}, ${sale.id}, ${item.id}, ${item.name},
              ${item.sku}, ${item.unit}, ${item.quantity}, ${item.price},
              ${item.price * item.quantity}
            )
          `;
          await tx`
            INSERT INTO stock_movements (
              organization_id, product_id, actor_user_id, type,
              quantity_delta, quantity_after, reason, source_type, source_id
            )
            VALUES (
              ${organization.id}, ${item.id}, ${user.id}, 'sale',
              ${-item.quantity}, ${updatedProduct.on_hand_quantity},
              'Fictional demo sale', 'sale', ${sale.id}
            )
          `;
        }
      }

      return {
        accountCreated: insertedUser !== undefined,
        categories: categories.length,
        productsAdded: newProducts,
        salesAdded: newSales,
      };
    });

    console.info("StockFlow demo seed completed.", counts);
  } finally {
    await client.end({ timeout: 5 });
  }
}

main().catch((error: unknown) => {
  console.error(
    "StockFlow demo seed failed.",
    error instanceof Error ? error.message : "Unknown error.",
  );
  process.exitCode = 1;
});
