import { z } from "zod";

// Authentication request contracts.
export const registerSchema = z.object({
  email: z.string().trim().email().max(320),
  password: z.string().min(12).max(128),
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
});

export const loginSchema = z.object({
  email: z.string().trim().email().max(320),
  password: z.string().min(1).max(128),
});

export type RegisterInput = z.output<typeof registerSchema>;
export type RegisterRequest = z.input<typeof registerSchema>;
export type LoginInput = z.output<typeof loginSchema>;
export type LoginRequest = z.input<typeof loginSchema>;

// Organization creation contract.
const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3)
  .max(80)
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    "Use lowercase letters, numbers, and single hyphens.",
  );

export const createOrganizationSchema = z
  .object({
    name: z.string().trim().min(2).max(160),
    slug: slugSchema,
    currencyCode: z
      .string()
      .trim()
      .toUpperCase()
      .length(3)
      .regex(/^[A-Z]{3}$/)
      .default("USD"),
    timezone: z.string().trim().min(1).max(64).default("UTC"),
  })
  .strict()
  .superRefine((value, context) => {
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: value.timezone });
    } catch {
      context.addIssue({
        code: "custom",
        path: ["timezone"],
        message: "Enter a valid IANA timezone, such as Asia/Kathmandu.",
      });
    }
  });

export type CreateOrganizationInput = z.output<typeof createOrganizationSchema>;
export type CreateOrganizationRequest = z.input<
  typeof createOrganizationSchema
>;

// Product request contracts.
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => value || null);

const productImageUrlSchema = z
  .string()
  .url()
  .max(2048)
  .refine((value) => {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "res.cloudinary.com";
  }, "Product images must be hosted by Cloudinary.");

export const createProductSchema = z
  .object({
    name: z.string().trim().min(2).max(180),
    sku: optionalText(80).transform((value) => value?.toUpperCase() ?? null),
    description: optionalText(1000),
    imageUrl: productImageUrlSchema.nullable().optional(),
    categoryId: z.string().uuid().nullable().optional(),
    sellingPriceMinor: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
    costPriceMinor: z
      .number()
      .int()
      .min(0)
      .max(Number.MAX_SAFE_INTEGER)
      .nullable()
      .optional(),
    unit: z.string().trim().min(1).max(24).default("each"),
    openingQuantity: z.number().int().min(0).max(2_147_483_647).default(0),
    reorderLevel: z.number().int().min(0).max(2_147_483_647).default(0),
  })
  .strict();

export type CreateProductInput = z.output<typeof createProductSchema>;
export type CreateProductRequest = z.input<typeof createProductSchema>;

export const updateProductSchema = z
  .object({
    name: z.string().trim().min(2).max(180).optional(),
    sku: z
      .string()
      .trim()
      .max(80)
      .transform((value) => value.toUpperCase() || null)
      .optional(),
    description: z
      .string()
      .trim()
      .max(1000)
      .transform((value) => value || null)
      .optional(),
    imageUrl: productImageUrlSchema.nullable().optional(),
    categoryId: z.string().uuid().nullable().optional(),
    sellingPriceMinor: z
      .number()
      .int()
      .min(0)
      .max(Number.MAX_SAFE_INTEGER)
      .optional(),
    costPriceMinor: z
      .number()
      .int()
      .min(0)
      .max(Number.MAX_SAFE_INTEGER)
      .nullable()
      .optional(),
    unit: z.string().trim().min(1).max(24).optional(),
    reorderLevel: z.number().int().min(0).max(2_147_483_647).optional(),
  })
  .strict()
  .refine(
    (input) => Object.values(input).some((value) => value !== undefined),
    {
      message: "At least one product field must be provided.",
    },
  );

export type UpdateProductInput = z.output<typeof updateProductSchema>;
export type UpdateProductRequest = z.input<typeof updateProductSchema>;

export const listProductsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).max(1_000_000).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
    search: z.string().trim().max(100).default(""),
    stockStatus: z.enum(["all", "low", "in-stock"]).optional(),
    categoryId: z.string().uuid().optional(),
    sortBy: z
      .enum(["name", "sku", "price", "stock", "createdAt"])
      .default("name"),
    sortDirection: z.enum(["asc", "desc"]).default("asc"),
  })
  .strict();

export type ListProductsQuery = z.output<typeof listProductsQuerySchema>;
export type ListProductsRequest = z.input<typeof listProductsQuerySchema>;

// Checkout request contract.
export const saleIdSchema = z.string().uuid();

export const createSaleSchema = z
  .object({
    items: z
      .array(
        z
          .object({
            productId: z.string().uuid(),
            quantity: z.number().int().min(1).max(2_147_483_647),
          })
          .strict(),
      )
      .min(1)
      .max(100)
      .refine(
        (items) =>
          new Set(items.map((item) => item.productId)).size === items.length,
        {
          message: "A product can only appear once in a sale.",
        },
      ),
  })
  .strict();

export type CreateSaleInput = z.output<typeof createSaleSchema>;
export type CreateSaleRequest = z.input<typeof createSaleSchema>;

// Public response DTOs shared by the API and web client.
export type AuthUserDto = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
};

export type ProductDto = {
  id: string;
  name: string;
  sku: string | null;
  description: string | null;
  imageUrl: string | null;
  categoryId: string | null;
  sellingPriceMinor: number;
  costPriceMinor: number | null;
  unit: string;
  onHandQuantity: number;
  reorderLevel: number;
  isActive: boolean;
  createdAt: string;
};

export type StockMovementDto = {
  id: string;
  type:
    | "opening_balance"
    | "receipt"
    | "stock_out"
    | "sale"
    | "adjustment"
    | "sale_reversal";
  quantityDelta: number;
  quantityAfter: number;
  reason: string | null;
  createdAt: string;
  actorFirstName: string;
  actorLastName: string;
};

export type SaleItemDto = {
  id: string;
  productId: string;
  productName: string;
  sku: string | null;
  unit: string;
  quantity: number;
  unitPriceMinor: number;
  lineTotalMinor: number;
};

export type SaleDto = {
  id: string;
  currencyCode: string;
  totalMinor: number;
  subtotalMinor: number;
  taxMinor: number;
  taxRateBasisPoints: number;
  taxInclusive: boolean;
  status: "completed" | "cancelled";
  createdAt: string;
  createdByFirstName: string;
  createdByLastName: string;
  items: SaleItemDto[];
};

export type DashboardSaleDto = {
  id: string;
  totalMinor: number;
  currencyCode: string;
  createdAt: string;
  createdByFirstName: string;
  createdByLastName: string;
};

export type DashboardLowStockProductDto = {
  id: string;
  name: string;
  sku: string | null;
  onHandQuantity: number;
  reorderLevel: number;
  unit: string;
};

export type DashboardActivityDto = {
  id: string;
  type:
    | "opening_balance"
    | "receipt"
    | "stock_out"
    | "sale"
    | "adjustment"
    | "sale_reversal";
  quantityDelta: number;
  quantityAfter: number;
  reason: string | null;
  createdAt: string;
  productName: string;
  productUnit: string;
  actorFirstName: string;
  actorLastName: string;
};

export type DashboardDataDto = {
  summary: {
    productCount: number;
    lowStockCount: number;
    todaySalesMinor: number;
    todaySaleCount: number;
    stockValueMinor: number;
    productsWithoutCost: number;
  };
  salesTrend: Array<{
    date: string;
    totalMinor: number;
    saleCount: number;
  }>;
  recentSales: DashboardSaleDto[];
  lowStockProducts: DashboardLowStockProductDto[];
  recentActivity: DashboardActivityDto[];
  currencyCode: string;
  timezone: string;
  range: { start: string; end: string };
};
