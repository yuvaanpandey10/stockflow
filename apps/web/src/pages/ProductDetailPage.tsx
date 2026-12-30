import { useEffect, useId, useState } from "react";
import { Link, useParams } from "react-router";
import { useActiveOrganization } from "../auth/ActiveOrganizationProvider";
import { PageLoading, StateMessage } from "../components/PageStates";
import { productApi, type Product } from "../lib/product-api";
import { useSSRData } from "../ssr/SSRDataContext";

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
  const [product, setProduct] = useState<Product | null>(
    initialProduct?.id === productId ? initialProduct : null,
  );
  const [loading, setLoading] = useState(initialProduct?.id !== productId);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!productId || !activeOrganization) {
      setProduct(null);
      setLoading(false);
      return;
    }
    if (initialProduct?.id === productId) {
      setProduct(initialProduct);
      setLoading(false);
      setError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);
    setProduct(null);

    productApi
      .get(activeOrganization.id, productId)
      .then((result) => {
        if (!cancelled) setProduct(result);
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setError(
            caught instanceof Error
              ? caught.message
              : "Unable to load this product.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeOrganization?.id, productId, initialProduct]);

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
          className="text-sm font-semibold text-indigo-700 hover:text-indigo-900"
          to="/products"
        >
          ← Back to products
        </Link>
        <StateMessage
          title="Product unavailable"
          description={error ?? "This product could not be found in the active shop."}
          tone="error"
        />
      </div>
    );
  }

  const imageUrl = safeImageUrl(product.imageUrl);
  const currencyCode = activeOrganization?.currencyCode ?? "USD";

  return (
    <article aria-labelledby={headingId} className="mx-auto max-w-4xl space-y-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          className="text-sm font-semibold text-indigo-700 hover:text-indigo-900"
          to="/products"
        >
          ← Back to products
        </Link>
        <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
          {product.isActive ? "Active product" : "Archived product"}
        </span>
      </div>

      <div className="grid gap-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] sm:p-8">
        <div className="flex min-h-64 items-center justify-center overflow-hidden rounded-xl bg-slate-50">
          {imageUrl ? (
            <img
              alt={product.name}
              className="h-full max-h-80 w-full object-contain"
              src={imageUrl}
            />
          ) : (
            <span className="text-sm text-slate-400">No product image</span>
          )}
        </div>

        <div className="space-y-5">
          <div>
            <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
              Product details
            </p>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-950" id={headingId}>
              {product.name}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {product.sku ? `SKU: ${product.sku}` : "No SKU assigned"}
            </p>
          </div>

          {product.description && (
            <p className="text-sm leading-6 text-slate-600">
              {product.description}
            </p>
          )}

          <dl className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-slate-50 p-4">
              <dt className="text-xs font-medium text-slate-500">Selling price</dt>
              <dd className="mt-1 text-lg font-semibold text-slate-950">
                {formatMoney(product.sellingPriceMinor, currencyCode)}
              </dd>
            </div>
            <div className="rounded-xl bg-slate-50 p-4">
              <dt className="text-xs font-medium text-slate-500">In stock</dt>
              <dd className="mt-1 text-lg font-semibold text-slate-950">
                {product.onHandQuantity} {product.unit}
              </dd>
            </div>
            <div className="rounded-xl bg-slate-50 p-4">
              <dt className="text-xs font-medium text-slate-500">Reorder level</dt>
              <dd className="mt-1 text-lg font-semibold text-slate-950">
                {product.reorderLevel} {product.unit}
              </dd>
            </div>
            <div className="rounded-xl bg-slate-50 p-4">
              <dt className="text-xs font-medium text-slate-500">Cost price</dt>
              <dd className="mt-1 text-lg font-semibold text-slate-950">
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
