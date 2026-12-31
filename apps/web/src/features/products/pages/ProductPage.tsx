import { Link, useSearchParams } from "react-router";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { useActiveOrganization } from "../../../auth/ActiveOrganizationProvider";
import { EmptyState } from "../../../components/PageStates";
import { categoryApi, type Category } from "../../../lib/category-api";
import {
  ProductApiError,
  productApi,
  type Product,
  type ProductListPagination,
  type StockMovement,
} from "../../../lib/product-api";
import { useSSRData } from "../../../ssr/SSRDataContext";
import { invalidateApiQueries } from "../../../lib/useApiQuery";

function getSafeProductImageUrl(
  value: string | null | undefined,
): string | null {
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

function getSafeProductPreviewUrl(
  value: string | null | undefined,
): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol === "blob:" && url.origin === window.location.origin) {
      return url.href;
    }
    return getSafeProductImageUrl(value);
  } catch {
    return null;
  }
}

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

function ProductPage() {
  const { activeOrganization } = useActiveOrganization();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialPage = useSSRData<{
    products: Product[];
    pagination: ProductListPagination;
  }>("productsPage");
  const initialCategories = useSSRData<Category[]>("categories");
  const hasInitialProducts = useRef(Boolean(initialPage));
  const hasInitialCategories = useRef(Boolean(initialCategories));
  const refreshSequence = useRef(0);
  const canManageCatalog = activeOrganization?.role === "owner";
  const formRef = useRef<HTMLElement | null>(null);
  const [products, setProducts] = useState<Product[]>(
    initialPage?.products ?? [],
  );
  const [categories, setCategories] = useState<Category[]>(
    initialCategories ?? [],
  );
  const [categoryFilter, setCategoryFilter] = useState("");
  const [categoryName, setCategoryName] = useState("");
  const [categoryDescription, setCategoryDescription] = useState("");
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [categoryBusy, setCategoryBusy] = useState(false);
  const [categoryError, setCategoryError] = useState<string | null>(null);
  const [categoryId, setCategoryId] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [pagination, setPagination] = useState<ProductListPagination>(
    initialPage?.pagination ?? {
      page: 1,
      pageSize: 20,
      total: 0,
      totalPages: 0,
    },
  );
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [viewingProduct, setViewingProduct] = useState<Product | null>(null);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [movementsLoading, setMovementsLoading] = useState(false);
  const [movementsError, setMovementsError] = useState<string | null>(null);
  const [search, setSearch] = useState(() => searchParams.get("search") ?? "");
  const [sortBy, setSortBy] = useState<
    "name" | "sku" | "price" | "stock" | "createdAt"
  >("name");
  const [stockFilter, setStockFilter] = useState<"all" | "low" | "in-stock">(
    "all",
  );
  const [loading, setLoading] = useState(!initialPage);
  const [submitting, setSubmitting] = useState(false);
  const [archivingProductId, setArchivingProductId] = useState<string | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [sku, setSku] = useState("");
  const [sellingPrice, setSellingPrice] = useState("");
  const [costPrice, setCostPrice] = useState("");
  const [openingQuantity, setOpeningQuantity] = useState("0");
  const [reorderLevel, setReorderLevel] = useState("0");
  const [unit, setUnit] = useState("each");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const requestId = ++refreshSequence.current;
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
        stockStatus: stockFilter,
        ...(categoryFilter ? { categoryId: categoryFilter } : {}),
        sortBy,
      });
      if (requestId === refreshSequence.current) {
        setProducts(result.products);
        setPagination(result.pagination);
      }
    } catch (caught) {
      if (requestId === refreshSequence.current) {
        setError(
          caught instanceof Error ? caught.message : "Unable to load products.",
        );
      }
    } finally {
      if (requestId === refreshSequence.current) setLoading(false);
    }
  }, [
    activeOrganization,
    page,
    pageSize,
    search,
    sortBy,
    stockFilter,
    categoryFilter,
  ]);

  useEffect(() => {
    setSearch("");
    setSortBy("name");
    setPage(1);
    setStockFilter("all");
    setCategoryFilter("");
    setCategoryId("");
    setViewingProduct(null);
    setMovements([]);
    cancelEditing();
  }, [activeOrganization?.id]);

  const refreshCategories = useCallback(async () => {
    if (!activeOrganization) {
      setCategories([]);
      return;
    }
    try {
      setCategories(await categoryApi.list(activeOrganization.id));
      setCategoryError(null);
    } catch (caught) {
      setCategoryError(
        caught instanceof Error ? caught.message : "Unable to load categories.",
      );
    }
  }, [activeOrganization]);

  useEffect(() => {
    if (hasInitialCategories.current) {
      hasInitialCategories.current = false;
      return;
    }
    void refreshCategories();
  }, [refreshCategories]);

  useEffect(() => {
    if (hasInitialProducts.current) {
      hasInitialProducts.current = false;
      return;
    }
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
    setCategoryId(product.categoryId ?? "");
    setDescription(product.description ?? "");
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
    setImageFile(null);
    setImagePreview(getSafeProductImageUrl(product.imageUrl));
    setFormError(null);
    formRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  function cancelEditing() {
    setEditingProduct(null);
    setName("");
    setCategoryId("");
    setDescription("");
    setSku("");
    setSellingPrice("");
    setCostPrice("");
    setOpeningQuantity("0");
    setReorderLevel("0");
    setUnit("each");
    setImageFile(null);
    setImagePreview(null);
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
        description: description.trim(),
        categoryId: categoryId || null,
        sku: sku.trim(),
        sellingPriceMinor: Math.round(price * 100),
        costPriceMinor: cost === null ? null : Math.round(cost * 100),
        reorderLevel: reorder,
        unit: unit.trim() || "each",
      };

      let savedProduct: Product;
      if (editingProduct) {
        savedProduct = await productApi.update(
          activeOrganization.id,
          editingProduct.id,
          input,
        );
      } else {
        savedProduct = await productApi.create(activeOrganization.id, {
          ...input,
          openingQuantity: opening,
        });
      }
      if (imageFile) {
        const imageUrl = await productApi.uploadImage(
          activeOrganization.id,
          savedProduct.id,
          imageFile,
        );
        await productApi.update(activeOrganization.id, savedProduct.id, {
          imageUrl,
        });
      }

      invalidateApiQueries(`dashboard:${activeOrganization.id}`);
      invalidateApiQueries(`activity:${activeOrganization.id}`);
      invalidateApiQueries(`report:${activeOrganization.id}:`);
      invalidateApiQueries(`product:${activeOrganization.id}:`);
      invalidateApiQueries(`products:${activeOrganization.id}`);
      invalidateApiQueries(`inventory:${activeOrganization.id}`);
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

  async function saveCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeOrganization) return;
    setCategoryBusy(true);
    setCategoryError(null);
    try {
      const input = {
        name: categoryName.trim(),
        description: categoryDescription.trim() || null,
      };
      if (editingCategory)
        await categoryApi.update(
          activeOrganization.id,
          editingCategory.id,
          input,
        );
      else await categoryApi.create(activeOrganization.id, input);
      setCategoryName("");
      setCategoryDescription("");
      setEditingCategory(null);
      await refreshCategories();
    } catch (caught) {
      setCategoryError(
        caught instanceof Error ? caught.message : "Unable to save category.",
      );
    } finally {
      setCategoryBusy(false);
    }
  }

  async function removeCategory(category: Category) {
    if (
      !activeOrganization ||
      !window.confirm(`Delete category "${category.name}"?`)
    )
      return;
    setCategoryBusy(true);
    setCategoryError(null);
    try {
      await categoryApi.remove(activeOrganization.id, category.id);
      if (categoryFilter === category.id) {
        setCategoryFilter("");
        setPage(1);
      }
      if (categoryId === category.id) setCategoryId("");
      await refreshCategories();
    } catch (caught) {
      setCategoryError(
        caught instanceof Error
          ? caught.message
          : "Unable to delete category. Categories assigned to products must be reassigned first.",
      );
    } finally {
      setCategoryBusy(false);
    }
  }

  async function viewProduct(product: Product) {
    if (!activeOrganization) return;
    setViewingProduct(product);
    setMovements([]);
    setMovementsError(null);
    setMovementsLoading(true);
    try {
      const history = await productApi.movements(
        activeOrganization.id,
        product.id,
      );
      setMovements(history);
    } catch (caught) {
      setMovementsError(
        caught instanceof Error
          ? caught.message
          : "Unable to load stock movement history.",
      );
    } finally {
      setMovementsLoading(false);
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
      invalidateApiQueries(`dashboard:${activeOrganization.id}`);
      invalidateApiQueries(`activity:${activeOrganization.id}`);
      invalidateApiQueries(`report:${activeOrganization.id}:`);
      invalidateApiQueries(`product:${activeOrganization.id}:`);
      invalidateApiQueries(`products:${activeOrganization.id}`);
      invalidateApiQueries(`inventory:${activeOrganization.id}`);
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

  const filteredProducts = products;

  const inputClass =
    "mt-1.5 min-h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-500 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10";

  return (
    <div className="min-w-0 space-y-8">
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
            <label className="text-sm font-medium text-slate-700 sm:col-span-2 lg:col-span-4">
              Product image{" "}
              <span className="font-normal text-slate-500">
                (optional, PNG/JPEG/WebP up to 5 MB)
              </span>
              <input
                accept="image/png,image/jpeg,image/webp"
                className={inputClass}
                onChange={(event) => {
                  const file = event.target.files?.[0] ?? null;
                  if (
                    file &&
                    !["image/png", "image/jpeg", "image/webp"].includes(
                      file.type,
                    )
                  ) {
                    setImageFile(null);
                    setImagePreview(
                      getSafeProductPreviewUrl(editingProduct?.imageUrl),
                    );
                    setFormError("Choose a PNG, JPEG, or WebP image.");
                    event.target.value = "";
                    return;
                  }
                  if (file && file.size > 5 * 1024 * 1024) {
                    setImageFile(null);
                    setImagePreview(
                      getSafeProductPreviewUrl(editingProduct?.imageUrl),
                    );
                    setFormError("Product images must be 5 MB or smaller.");
                    event.target.value = "";
                    return;
                  }
                  setImageFile(file);
                  setImagePreview(
                    file
                      ? getSafeProductPreviewUrl(URL.createObjectURL(file))
                      : getSafeProductPreviewUrl(editingProduct?.imageUrl),
                  );
                }}
                type="file"
              />
              {imagePreview && (
                // This img src uses a validated Cloudinary URL or an allowed local image Blob URL.
                // codeql[js/xss-through-dom]
                <img
                  alt="Product image preview"
                  className="mt-3 h-24 w-24 rounded-xl border border-slate-200 object-cover"
                  src={imagePreview}
                />
              )}
            </label>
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
            <label className="text-sm font-medium text-slate-700 sm:col-span-2 lg:col-span-4">
              Description{" "}
              <span className="font-normal text-slate-600">(optional)</span>
              <textarea
                className={inputClass + " min-h-20 py-3"}
                maxLength={2000}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Describe the product, its size, or other useful details"
                value={description}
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
              Category
              <select
                className={inputClass}
                onChange={(event) => setCategoryId(event.target.value)}
                value={categoryId}
              >
                <option value="">Uncategorized</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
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
                disabled={submitting || loading || !activeOrganization}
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
            owners.
          </p>
        </section>
      )}

      {canManageCatalog && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold text-slate-950">Categories</h2>
              <p className="mt-1 text-sm text-slate-500">
                Organize products into categories. Categories assigned to
                products cannot be deleted until reassigned.
              </p>
            </div>
            <span className="text-xs text-slate-500">
              {categories.length} categories
            </span>
          </div>
          {categoryError && (
            <p
              className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800"
              role="alert"
            >
              {categoryError}
            </p>
          )}
          <form
            className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto]"
            onSubmit={saveCategory}
          >
            <label className="text-sm font-medium text-slate-700">
              Category name
              <input
                className={inputClass}
                maxLength={120}
                minLength={1}
                onChange={(event) => setCategoryName(event.target.value)}
                required
                value={categoryName}
              />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Description (optional)
              <input
                className={inputClass}
                maxLength={500}
                onChange={(event) => setCategoryDescription(event.target.value)}
                value={categoryDescription}
              />
            </label>
            <div className="flex items-end gap-2">
              <button
                className="min-h-11 rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white disabled:opacity-50"
                disabled={categoryBusy}
                type="submit"
              >
                {categoryBusy
                  ? "Saving…"
                  : editingCategory
                    ? "Save category"
                    : "Add category"}
              </button>
              {editingCategory && (
                <button
                  className="min-h-11 rounded-lg border px-3 text-sm"
                  onClick={() => {
                    setEditingCategory(null);
                    setCategoryName("");
                    setCategoryDescription("");
                  }}
                  type="button"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
          {categories.length > 0 && (
            <ul className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
              {categories.map((category) => (
                <li
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                  key={category.id}
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-800">
                      {category.name}
                    </p>
                    {category.description && (
                      <p className="text-xs text-slate-500">
                        {category.description}
                      </p>
                    )}
                  </div>
                  <div className="flex gap-3">
                    <button
                      className="text-sm font-semibold text-indigo-700 hover:underline"
                      onClick={() => {
                        setEditingCategory(category);
                        setCategoryName(category.name);
                        setCategoryDescription(category.description ?? "");
                      }}
                      type="button"
                    >
                      Edit
                    </button>
                    <button
                      className="text-sm font-semibold text-rose-700 hover:underline disabled:opacity-50"
                      disabled={categoryBusy}
                      onClick={() => void removeCategory(category)}
                      type="button"
                    >
                      Delete
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {viewingProduct && (
        <section
          aria-labelledby="product-detail-heading"
          className="rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm sm:p-6"
          role="region"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700">
                PRODUCT DETAILS
              </p>
              <h2
                className="mt-1 text-xl font-semibold text-slate-950"
                id="product-detail-heading"
              >
                {viewingProduct.name}
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                {viewingProduct.description || "No description provided."}
              </p>
            </div>
            <button
              className="min-h-10 rounded-lg border border-slate-200 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
              onClick={() => {
                setViewingProduct(null);
                setMovements([]);
                setMovementsError(null);
              }}
              type="button"
            >
              Close details
            </button>
            <Link
              className="inline-flex min-h-10 items-center rounded-lg bg-indigo-600 px-3 text-sm font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
              to={`/products/${viewingProduct.id}`}
            >
              Open full details
            </Link>
          </div>
          <dl className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="text-xs font-medium text-slate-500">SKU</dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900">
                {viewingProduct.sku || "Not set"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">
                Selling price
              </dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900">
                {formatMoney(
                  viewingProduct.sellingPriceMinor,
                  activeOrganization?.currencyCode ?? "USD",
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Cost price</dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900">
                {viewingProduct.costPriceMinor === null
                  ? "Not set"
                  : formatMoney(
                      viewingProduct.costPriceMinor,
                      activeOrganization?.currencyCode ?? "USD",
                    )}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">
                Current stock
              </dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900">
                {viewingProduct.onHandQuantity} {viewingProduct.unit}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">
                Low-stock threshold
              </dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900">
                {viewingProduct.reorderLevel} {viewingProduct.unit}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">
                Stock status
              </dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900">
                {viewingProduct.onHandQuantity <= viewingProduct.reorderLevel
                  ? "Low stock"
                  : "In stock"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Created</dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900">
                {new Date(viewingProduct.createdAt).toLocaleDateString(
                  "en-US",
                  {
                    dateStyle: "medium",
                    timeZone: "UTC",
                  },
                )}
              </dd>
            </div>
          </dl>
          <div className="mt-6 border-t border-slate-100 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold text-slate-950">
                Stock movement history
              </h3>
              <span className="text-xs text-slate-500">
                Most recent 100 movements
              </span>
            </div>
            {movementsLoading ? (
              <p aria-live="polite" className="py-5 text-sm text-slate-500">
                Loading stock history…
              </p>
            ) : movementsError ? (
              <p className="py-5 text-sm text-rose-700" role="alert">
                {movementsError}{" "}
                <button
                  className="font-semibold underline"
                  onClick={() => void viewProduct(viewingProduct)}
                  type="button"
                >
                  Try again
                </button>
              </p>
            ) : movements.length === 0 ? (
              <p className="py-5 text-sm text-slate-500">
                No stock movements have been recorded for this product.
              </p>
            ) : (
              <div
                aria-label={`Stock movement history for ${viewingProduct.name}`}
                className="mt-3 overflow-x-auto"
                role="region"
                tabIndex={0}
              >
                <table className="w-full min-w-[620px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-3 py-2">Date</th>
                      <th className="px-3 py-2">Movement</th>
                      <th className="px-3 py-2 text-right">Change</th>
                      <th className="px-3 py-2 text-right">Balance</th>
                      <th className="px-3 py-2">Recorded by</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {movements.map((movement) => (
                      <tr key={movement.id}>
                        <td className="px-3 py-3 text-slate-600">
                          {new Date(movement.createdAt).toLocaleString(
                            "en-US",
                            {
                              dateStyle: "medium",
                              timeStyle: "short",
                              timeZone: "UTC",
                            },
                          )}
                        </td>
                        <td className="px-3 py-3">
                          <span className="font-medium capitalize text-slate-800">
                            {movement.type.replaceAll("_", " ")}
                          </span>
                          {movement.reason && (
                            <p className="mt-0.5 text-xs text-slate-500">
                              {movement.reason}
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-3 text-right font-semibold tabular-nums text-slate-700">
                          {movement.quantityDelta > 0 ? "+" : ""}
                          {movement.quantityDelta}
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums text-slate-700">
                          {movement.quantityAfter}
                        </td>
                        <td className="px-3 py-3 text-slate-600">
                          {movement.actorFirstName} {movement.actorLastName}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-4 sm:px-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="font-semibold text-slate-950">Product list</h2>
            <p className="mt-1 text-xs text-slate-500">
              Showing {filteredProducts.length} of {pagination.total} products
              matching filters
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-xs font-medium text-slate-600">
              Search products
              <input
                aria-label="Search products"
                className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
                onChange={(event) => {
                  const nextSearch = event.target.value;
                  setSearch(nextSearch);
                  setPage(1);
                  const nextParams = new URLSearchParams(searchParams);
                  if (nextSearch.trim()) {
                    nextParams.set("search", nextSearch);
                  } else {
                    nextParams.delete("search");
                  }
                  setSearchParams(nextParams, { replace: true });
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
                onChange={(event) => {
                  setStockFilter(
                    event.target.value as "all" | "low" | "in-stock",
                  );
                  setPage(1);
                }}
                value={stockFilter}
              >
                <option value="all">All products</option>
                <option value="low">Low stock</option>
                <option value="in-stock">In stock</option>
              </select>
            </label>
            <label className="text-xs font-medium text-slate-600">
              Category
              <select
                aria-label="Filter products by category"
                className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                onChange={(event) => {
                  setCategoryFilter(event.target.value);
                  setPage(1);
                }}
                value={categoryFilter}
              >
                <option value="">All categories</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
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
          <div className="px-6 py-6">
            <EmptyState
              title="Your catalogue is ready for its first product"
              description="Add your first product using the form above. Your catalogue will appear here as soon as it is saved."
            />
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
                setCategoryFilter("");
                setPage(1);
              }}
              type="button"
            >
              Clear filters
            </button>
          </div>
        ) : !error ? (
          <div
            aria-label="Product catalogue"
            className="overflow-x-auto"
            role="region"
            tabIndex={0}
          >
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Product</th>
                  <th className="px-5 py-3">SKU</th>
                  <th className="px-5 py-3">Category</th>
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
                  const imageUrl = getSafeProductImageUrl(product.imageUrl);
                  return (
                    <tr className="hover:bg-slate-50/70" key={product.id}>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          {imageUrl ? (
                            <img
                              alt=""
                              className="h-10 w-10 rounded-lg object-cover"
                              src={imageUrl}
                            />
                          ) : (
                            <div
                              aria-hidden="true"
                              className="h-10 w-10 rounded-lg bg-slate-100"
                            />
                          )}
                          <div>
                            <p className="font-semibold text-slate-900">
                              {product.name}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-600">
                              per {product.unit}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4 text-slate-600">
                        {product.sku ?? "—"}
                      </td>
                      <td className="px-5 py-4 text-slate-600">
                        {categories.find(
                          (category) => category.id === product.categoryId,
                        )?.name ?? "—"}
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
                              className="text-sm font-semibold text-slate-700 hover:underline"
                              onClick={() => void viewProduct(product)}
                              type="button"
                            >
                              View
                            </button>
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
              <span
                aria-live="polite"
                className="text-sm tabular-nums text-slate-600"
              >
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
