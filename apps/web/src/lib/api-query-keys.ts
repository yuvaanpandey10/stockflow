/** Stable, organization-scoped keys for the shared server-state cache. */
export const apiQueryKeys = {
  dashboard: (organizationId: string) => `dashboard:${organizationId}`,
  activity: (organizationId: string) => `activity:${organizationId}`,
  report: (organizationId: string, startDate: string, endDate: string) =>
    `report:${organizationId}:${startDate}:${endDate}`,
  productDetail: (organizationId: string, productId: string) =>
    `product:${organizationId}:${productId}`,
  products: (organizationId: string) => `products:${organizationId}`,
  inventory: (organizationId: string) => `inventory:${organizationId}`,
} as const;
