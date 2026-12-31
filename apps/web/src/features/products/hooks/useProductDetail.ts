import { productApi, type Product } from "../../../lib/product-api";
import { apiQueryKeys } from "../../../lib/api-query-keys";
import { useApiQuery } from "../../../lib/useApiQuery";

/**
 * Product detail reads share the server-state cache and are isolated by both
 * organization and product. SSR bootstrap data seeds only its matching key.
 */
export function useProductDetail(
  productId: string | undefined,
  organizationId: string | undefined,
  initialProduct: Product | null,
) {
  const query = useApiQuery<Product>(
    productId && organizationId
      ? apiQueryKeys.productDetail(organizationId, productId)
      : "product:none",
    () => productApi.get(organizationId!, productId!),
    {
      enabled: Boolean(productId && organizationId),
      initialData:
        initialProduct && initialProduct.id === productId
          ? initialProduct
          : undefined,
      staleTime: 60_000,
    },
  );

  return {
    product: query.data ?? null,
    loading: query.loading,
    error: query.error,
    refresh: query.refetch,
  };
}
