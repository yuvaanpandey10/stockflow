import { useId } from "react";
import { Link, useParams } from "react-router";
import { useActiveOrganization } from "../../../auth/ActiveOrganizationProvider";
import { PageLoading, StateMessage } from "../../../components/PageStates";
import type { Product } from "../../../lib/product-api";
import { useProductDetail } from "../hooks/useProductDetail";
import { useSSRData } from "../../../ssr/SSRDataContext";

function formatMoney(minor: number, currencyCode: string) {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currencyCode,
    }).format(minor / 100);
  } catch {
    return `${currencyCode} ${(minor / 100).toFixed(2)}`;
  }
}

function safeImageUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "res.cloudinary.com"
      ? url.href
      : null;
  } catch {
    return null;
  }
}

export default function ProductDetailPage() {
  const { productId } = useParams<{ productId: string }>();
  const { activeOrganization } = useActiveOrganization();
  const initialProduct = useSSRData<Product>("productDetail");
  const headingId = useId();
  const { product, loading, error, refresh } = useProductDetail(
    productId,
    activeOrganization?.id,
    initialProduct,
  );

  if (loading) {
    return (
      <PageLoading
        title="Loading product"
        description="Retrieving product details from your shop."
      />
    );
  }

  if (error || !product) {
    return (
      <div className="mx-auto max-w-3xl space-y-5">
        <Link
          className="inline-flex min-h-11 items-center text-sm font-semibold text-link hover:text-link"
          to="/products"
        >
          ← Back to products
        </Link>
        <StateMessage
          title="Product unavailable"
          description={
            error ?? "This product could not be found in the active shop."
          }
          tone="error"
          action={
            <button
              className="sf-btn sf-btn-primary"
              onClick={() => void refresh()}
              type="button"
            >
              Try again
            </button>
          }
        />
      </div>
    );
  }

  const imageUrl = safeImageUrl(product.imageUrl);
  const currencyCode = activeOrganization?.currencyCode ?? "USD";

  return (
    <article
      aria-labelledby={headingId}
      className="mx-auto max-w-4xl space-y-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          className="inline-flex min-h-11 items-center text-sm font-semibold text-link hover:text-link"
          to="/products"
        >
          ← Back to products
        </Link>
        <span className="rounded-full bg-success-soft px-3 py-1 text-xs font-semibold text-success-text">
          {product.isActive ? "Active product" : "Archived product"}
        </span>
      </div>

      <div className="grid gap-7 rounded-2xl border border-line bg-surface p-5 shadow-sm sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] sm:p-8">
        <div className="flex min-h-64 items-center justify-center overflow-hidden rounded-xl bg-surface">
          {imageUrl ? (
            <img
              alt={product.name}
              className="h-full max-h-80 w-full object-contain"
              src={imageUrl}
            />
          ) : (
            <span className="text-sm text-fg-subtle">No product image</span>
          )}
        </div>

        <div className="space-y-5">
          <div>
            <p className="text-xs font-semibold tracking-wider text-fg-muted uppercase">
              Product details
            </p>
            <h1
              className="mt-2 break-words text-fg sf-page-title"
              id={headingId}
            >
              {product.name}
            </h1>
            <p className="mt-1 break-all text-sm text-fg-muted">
              {product.sku ? `SKU: ${product.sku}` : "No SKU assigned"}
            </p>
          </div>

          {product.description && (
            <p className="text-sm leading-6 text-fg-muted">
              {product.description}
            </p>
          )}

          <dl className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-surface p-4">
              <dt className="text-xs font-medium text-fg-muted">
                Selling price
              </dt>
              <dd className="mt-1 break-words text-lg font-semibold tabular-nums text-fg">
                {formatMoney(product.sellingPriceMinor, currencyCode)}
              </dd>
            </div>
            <div className="rounded-xl bg-surface p-4">
              <dt className="text-xs font-medium text-fg-muted">In stock</dt>
              <dd className="mt-1 break-words text-lg font-semibold tabular-nums text-fg">
                {product.onHandQuantity} {product.unit}
              </dd>
            </div>
            <div className="rounded-xl bg-surface p-4">
              <dt className="text-xs font-medium text-fg-muted">
                Reorder level
              </dt>
              <dd className="mt-1 break-words text-lg font-semibold tabular-nums text-fg">
                {product.reorderLevel} {product.unit}
              </dd>
            </div>
            <div className="rounded-xl bg-surface p-4">
              <dt className="text-xs font-medium text-fg-muted">Cost price</dt>
              <dd className="mt-1 break-words text-lg font-semibold tabular-nums text-fg">
                {product.costPriceMinor === null
                  ? "Not set"
                  : formatMoney(product.costPriceMinor, currencyCode)}
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </article>
  );
}
