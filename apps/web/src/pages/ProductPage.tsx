import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { useActiveOrganization } from "../auth/ActiveOrganizationProvider";
import {
  ProductApiError,
  productApi,
  type Product,
  type ProductListPagination,
} from "../lib/product-api";

function formatMoney(minor: number, currencyCode: string) {
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: currencyCode,
    }).format(minor / 100);
  } catch {
    return `${currencyCode} ${(minor / 100).toFixed(2)}`;
  }
}

function ProductPage() {
  const { activeOrganization } = useActiveOrganization();
  const canManageCatalog =
    activeOrganization?.role === "owner" ||
    activeOrganization?.role === "admin" ||
    activeOrganization?.role === "manager";
  const formRef = useRef<HTMLElement | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [pagination, setPagination] = useState<ProductListPagination>({
    page: 1,
    pageSize: 20,
    total: 0,
    totalPages: 0,
  });
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<
    "name" | "sku" | "price" | "stock" | "createdAt"
  >("name");
  const [stockFilter, setStockFilter] = useState<"all" | "low" | "in-stock">(
    "all",
  );
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [archivingProductId, setArchivingProductId] = useState<string | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [sellingPrice, setSellingPrice] = useState("");
  const [costPrice, setCostPrice] = useState("");
  const [openingQuantity, setOpeningQuantity] = useState("0");
  const [reorderLevel, setReorderLevel] = useState("0");
  const [unit, setUnit] = useState("each");

  const refresh = useCallback(async () => {
    if (!activeOrganization) {
      setProducts([]);
      setPagination({ page: 1, pageSize, total: 0, totalPages: 0 });
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const result = await productApi.list(activeOrganization.id, {
        page,
        pageSize,
        search,
        sortBy,
      });
      setProducts(result.products);
      setPagination(result.pagination);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Unable to load products.",
      );
    } finally {
      setLoading(false);
    }
  }, [activeOrganization, page, pageSize, search, sortBy]);

  useEffect(() => {
    setSearch("");
    setSortBy("name");
    setPage(1);
    setStockFilter("all");
    cancelEditing();
  }, [activeOrganization?.id]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (pagination.totalPages === 0 && page !== 1) {
      setPage(1);
    } else if (pagination.totalPages > 0 && page > pagination.totalPages) {
      setPage(pagination.totalPages);
    }
  }, [page, pagination.totalPages]);

  function startEditing(product: Product) {
    setEditingProduct(product);
    setName(product.name);
    setSku(product.sku ?? "");
    setSellingPrice((product.sellingPriceMinor / 100).toFixed(2));
    setCostPrice(
      product.costPriceMinor === null
        ? ""
        : (product.costPriceMinor / 100).toFixed(2),
    );
    setOpeningQuantity("0");
    setReorderLevel(String(product.reorderLevel));
    setUnit(product.unit);
    setFormError(null);
    formRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  function cancelEditing() {
    setEditingProduct(null);
    setName("");
    setSku("");
    setSellingPrice("");
    setCostPrice("");
    setOpeningQuantity("0");
    setReorderLevel("0");
    setUnit("each");
    setFormError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeOrganization) return;

    setSubmitting(true);
    setFormError(null);

    const price = Number(sellingPrice);
    const cost = costPrice.trim() ? Number(costPrice) : null;
    const opening = Number(openingQuantity);
    const reorder = Number(reorderLevel);

    if (
      !Number.isFinite(price) ||
      price < 0 ||
      (cost !== null && (!Number.isFinite(cost) || cost < 0)) ||
      (!editingProduct && (!Number.isInteger(opening) || opening < 0)) ||
      !Number.isInteger(reorder) ||
      reorder < 0
    ) {
      setFormError(
        "Enter valid non-negative prices and whole-number quantities.",
      );
      setSubmitting(false);
      return;
    }

    try {
      const input = {
        name: name.trim(),
        sku: sku.trim(),
        sellingPriceMinor: Math.round(price * 100),
        costPriceMinor: cost === null ? null : Math.round(cost * 100),
        reorderLevel: reorder,
        unit: unit.trim() || "each",
      };

      if (editingProduct) {
        await productApi.update(
          activeOrganization.id,
          editingProduct.id,
          input,
        );
      } else {
        await productApi.create(activeOrganization.id, {
          ...input,
          openingQuantity: opening,
        });
      }

      cancelEditing();
      await refresh();
    } catch (caught) {
      setFormError(
        caught instanceof ProductApiError
          ? caught.message
          : caught instanceof Error
            ? caught.message
            : "Unable to save this product. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleArchive(product: Product) {
    if (!activeOrganization) return;
    if (product.onHandQuantity !== 0) {
      setError("Reduce this product's stock to zero before archiving it.");
      return;
    }
    if (
      !window.confirm(
        `Archive "${product.name}"? It will be removed from the active catalogue while its historical records are preserved.`,
      )
    ) {
      return;
    }

    setArchivingProductId(product.id);
    setError(null);
    try {
      await productApi.archive(activeOrganization.id, product.id);
      if (editingProduct?.id === product.id) cancelEditing();
      await refresh();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Unable to archive this product. Please try again.",
      );
    } finally {
      setArchivingProductId(null);
    }
  }

  const filteredProducts = products.filter((product) => {
    const isLowStock = product.onHandQuantity <= product.reorderLevel;
    return (
      stockFilter === "all" ||
      (stockFilter === "low" ? isLowStock : !isLowStock)
    );
  });

  const inputClass =
    "mt-1.5 min-h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-500 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10";

  return (
    <div className="space-y-8">
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-indigo-700">YOUR CATALOGUE</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">
            Products
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
            Keep product details, prices, and stock thresholds organized for{" "}
            {activeOrganization?.name ?? "your shop"}.
          </p>
        </div>
        <span className="w-fit rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600">
          {pagination.total} {pagination.total === 1 ? "product" : "products"}
        </span>
      </section>

      {canManageCatalog ? (
        <section
          ref={formRef}
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"
        >
          <div className="mb-5">
            <h2 className="text-lg font-semibold text-slate-950">
              {editingProduct ? "Edit product" : "Add a product"}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {editingProduct
                ? "Update product details without changing its stock balance."
                : "Set the starting stock. StockFlow records it as an opening movement."}
            </p>
          </div>
          {formError && (
            <p
              className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-800"
              role="alert"
            >
              {formError}
            </p>
          )}
          <form
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
            onSubmit={handleSubmit}
          >
            <label className="text-sm font-medium text-slate-700 sm:col-span-2">
              Product name
              <input
                className={inputClass}
                maxLength={180}
                minLength={2}
                onChange={(event) => setName(event.target.value)}
                placeholder="e.g. Himalayan Green Tea"
                required
                value={name}
              />
            </label>
            <label className="text-sm font-medium text-slate-700">
              SKU <span className="font-normal text-slate-600">(optional)</span>
              <input
                className={inputClass}
                maxLength={80}
                onChange={(event) => setSku(event.target.value)}
                placeholder="e.g. TEA-001"
                value={sku}
              />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Unit
              <input
                className={inputClass}
                maxLength={24}
                onChange={(event) => setUnit(event.target.value)}
                required
                value={unit}
              />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Selling price ({activeOrganization?.currencyCode})
              <input
                className={inputClass}
                inputMode="decimal"
                min="0"
                onChange={(event) => setSellingPrice(event.target.value)}
                placeholder="0.00"
                required
                step="0.01"
                type="number"
                value={sellingPrice}
              />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Cost price ({activeOrganization?.currencyCode})
              <input
                className={inputClass}
                inputMode="decimal"
                min="0"
                onChange={(event) => setCostPrice(event.target.value)}
                placeholder="Optional"
                step="0.01"
                type="number"
                value={costPrice}
              />
            </label>
            {!editingProduct && (
              <label className="text-sm font-medium text-slate-700">
                Opening stock
                <input
                  className={inputClass}
                  min="0"
                  onChange={(event) => setOpeningQuantity(event.target.value)}
                  required
                  step="1"
                  type="number"
                  value={openingQuantity}
                />
              </label>
            )}
            <label className="text-sm font-medium text-slate-700">
              Low-stock alert at
              <input
                className={inputClass}
                min="0"
                onChange={(event) => setReorderLevel(event.target.value)}
                required
                step="1"
                type="number"
                value={reorderLevel}
              />
            </label>
            <div className="flex flex-wrap items-end gap-3 sm:col-span-2 lg:col-span-4">
              <button
                className="min-h-11 rounded-lg bg-indigo-600 px-5 text-sm font-semibold text-white transition hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60"
                disabled={submitting || !activeOrganization}
                type="submit"
              >
                {submitting
                  ? "Saving product…"
                  : editingProduct
                    ? "Save changes"
                    : "Add product"}
              </button>
              {editingProduct && (
                <button
                  className="min-h-11 rounded-lg border border-slate-200 px-5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                  disabled={submitting}
                  onClick={cancelEditing}
                  type="button"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </section>
      ) : (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <h2 className="font-semibold text-slate-950">Catalogue access</h2>
          <p className="mt-2 text-sm text-slate-500">
            You can view this shop’s products. Product creation is reserved for
            owners, admins, and managers.
          </p>
        </section>
      )}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-4 sm:px-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="font-semibold text-slate-950">Product list</h2>
            <p className="mt-1 text-xs text-slate-500">
              Showing {filteredProducts.length} of {products.length} products on this page · {pagination.total} matching search
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-[minmax(220px,1fr)_160px_150px]">
            <label className="text-xs font-medium text-slate-600">
              Search products
              <input
                aria-label="Search products"
                className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Name or SKU"
                value={search}
              />
            </label>
            <label className="text-xs font-medium text-slate-600">
              Stock status
              <select
                aria-label="Filter products by stock status"
                className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
                onChange={(event) =>
                  setStockFilter(
                    event.target.value as "all" | "low" | "in-stock",
                  )
                }
                value={stockFilter}
              >
                <option value="all">All products</option>
                <option value="low">Low stock</option>
                <option value="in-stock">In stock</option>
              </select>
            </label>
            <label className="text-xs font-medium text-slate-600">
              Sort by
              <select
                aria-label="Sort products"
                className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
                onChange={(event) => {
                  setSortBy(event.target.value as typeof sortBy);
                  setPage(1);
                }}
                value={sortBy}
              >
                <option value="name">Name</option>
                <option value="sku">SKU</option>
                <option value="price">Price</option>
                <option value="stock">Stock</option>
                <option value="createdAt">Date added</option>
              </select>
            </label>
          </div>
        </div>
        {error && (
          <div className="p-6 text-sm text-rose-700" role="alert">
            {error}{" "}
            <button
              className="ml-2 font-semibold underline"
              onClick={() => void refresh()}
              type="button"
            >
              Try again
            </button>
          </div>
        )}
        {loading ? (
          <p className="px-6 py-10 text-center text-sm text-slate-500">
            Loading products…
          </p>
        ) : !error && products.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-semibold text-slate-800">
              Your catalogue is empty
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Add your first product using the form above.
            </p>
          </div>
        ) : !error && filteredProducts.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-semibold text-slate-800">
              No products match these filters
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Try another name, SKU, or stock status.
            </p>
            <button
              className="mt-3 text-sm font-semibold text-indigo-700 hover:underline"
              onClick={() => {
                setSearch("");
                setStockFilter("all");
              }}
              type="button"
            >
              Clear filters
            </button>
          </div>
        ) : !error ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Product</th>
                  <th className="px-5 py-3">SKU</th>
                  <th className="px-5 py-3 text-right">Selling price</th>
                  <th className="px-5 py-3 text-right">In stock</th>
                  <th className="px-5 py-3 text-right">Reorder at</th>
                  <th className="px-5 py-3">Stock status</th>
                  {canManageCatalog && <th className="px-5 py-3">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProducts.map((product) => {
                  const low = product.onHandQuantity <= product.reorderLevel;
                  return (
                    <tr className="hover:bg-slate-50/70" key={product.id}>
                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-900">
                          {product.name}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-600">
                          per {product.unit}
                        </p>
                      </td>
                      <td className="px-5 py-4 text-slate-600">
                        {product.sku ?? "—"}
                      </td>
                      <td className="px-5 py-4 text-right font-medium tabular-nums text-slate-800">
                        {formatMoney(
                          product.sellingPriceMinor,
                          activeOrganization?.currencyCode ?? "USD",
                        )}
                      </td>
                      <td className="px-5 py-4 text-right tabular-nums text-slate-700">
                        {product.onHandQuantity}
                      </td>
                      <td className="px-5 py-4 text-right tabular-nums text-slate-600">
                        {product.reorderLevel}
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={
                            low
                              ? "rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800"
                              : "rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800"
                          }
                        >
                          {low ? "Low stock" : "In stock"}
                        </span>
                      </td>
                      {canManageCatalog && (
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <button
                              className="text-sm font-semibold text-indigo-700 hover:underline"
                              onClick={() => startEditing(product)}
                              type="button"
                            >
                              Edit
                            </button>
                            <button
                              className="text-sm font-semibold text-rose-700 hover:underline disabled:cursor-not-allowed disabled:opacity-50"
                              disabled={
                                product.onHandQuantity !== 0 ||
                                archivingProductId === product.id
                              }
                              onClick={() => void handleArchive(product)}
                              title={
                                product.onHandQuantity !== 0
                                  ? "Reduce stock to zero before archiving"
                                  : "Archive product"
                              }
                              type="button"
                            >
                              {archivingProductId === product.id
                                ? "Archiving…"
                                : "Archive"}
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : null}
        {!loading && !error && pagination.totalPages > 0 && (
          <div className="flex flex-col gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div className="flex items-center gap-2 text-sm text-slate-600">
              <label htmlFor="products-page-size">Rows per page</label>
              <select
                id="products-page-size"
                className="min-h-9 rounded-lg border border-slate-200 bg-white px-2 text-sm"
                onChange={(event) => {
                  setPageSize(Number(event.target.value));
                  setPage(1);
                }}
                value={pageSize}
              >
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </div>
            <nav
              aria-label="Product list pages"
              className="flex items-center justify-between gap-3 sm:justify-end"
            >
              <button
                className="min-h-9 rounded-lg border border-slate-200 px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={page <= 1 || loading}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                type="button"
              >
                Previous
              </button>
              <span aria-live="polite" className="text-sm tabular-nums text-slate-600">
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <button
                className="min-h-9 rounded-lg border border-slate-200 px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={page >= pagination.totalPages || loading}
                onClick={() =>
                  setPage((current) =>
                    Math.min(pagination.totalPages, current + 1),
                  )
                }
                type="button"
              >
                Next
              </button>
            </nav>
          </div>
        )}
      </section>
    </div>
  );
}

export default ProductPage;
