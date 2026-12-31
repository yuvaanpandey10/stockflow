import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { useActiveOrganization } from "../../../auth/ActiveOrganizationProvider";
import { EmptyState } from "../../../components/PageStates";
import {
  productApi,
  type Product,
  type StockMovement,
} from "../../../lib/product-api";
import { useSSRData } from "../../../ssr/SSRDataContext";
import { invalidateApiQueries } from "../../../lib/useApiQuery";

type MovementMode = "receipt" | "stock_out" | "adjustment";

function InventoryPage() {
  const { activeOrganization } = useActiveOrganization();
  const initialProducts = useSSRData<Product[]>("inventoryProducts");
  const initialHistory = useSSRData<{
    movements: Array<
      StockMovement & {
        productId: string;
        productName: string;
        sku: string | null;
        unit: string;
      }
    >;
    pagination: {
      page: number;
      pageSize: number;
      total: number;
      totalPages: number;
    };
  }>("inventoryHistory");
  const initialSelected = useSSRData<{
    productId: string;
    movements: StockMovement[];
  }>("inventorySelected");
  const isInitialOrganization = useRef(true);
  const skipProductsFetch = useRef(Boolean(initialProducts));
  const skipHistoryFetch = useRef(Boolean(initialHistory));
  const skipMovementsFetch = useRef(Boolean(initialSelected));
  const canAdjustStock = activeOrganization?.role === "owner";
  const [products, setProducts] = useState<Product[]>(initialProducts ?? []);
  const [search, setSearch] = useState("");
  const [stockFilter, setStockFilter] = useState<"all" | "low">("all");
  const [selectedId, setSelectedId] = useState(
    initialSelected?.productId ?? initialProducts?.[0]?.id ?? "",
  );
  const [movements, setMovements] = useState<StockMovement[]>(
    initialSelected?.movements ?? [],
  );
  const [delta, setDelta] = useState("1");
  const [movementMode, setMovementMode] = useState<MovementMode>("receipt");
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(!initialProducts);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<
    Array<
      StockMovement & {
        productId: string;
        productName: string;
        sku: string | null;
        unit: string;
      }
    >
  >(initialHistory?.movements ?? []);
  const [historySearch, setHistorySearch] = useState("");
  const [historyType, setHistoryType] = useState<StockMovement["type"] | "all">(
    "all",
  );
  const [historyPage, setHistoryPage] = useState(1);
  const [historyPagination, setHistoryPagination] = useState(
    initialHistory?.pagination ?? {
      page: 1,
      pageSize: 25,
      total: 0,
      totalPages: 0,
    },
  );
  const [historyLoading, setHistoryLoading] = useState(!initialHistory);
  const [historyError, setHistoryError] = useState<string | null>(null);

  useEffect(() => {
    if (isInitialOrganization.current) {
      isInitialOrganization.current = false;
      return;
    }
    setSelectedId("");
    setProducts([]);
    setSearch("");
    setStockFilter("all");
    setHistorySearch("");
    setHistoryType("all");
    setHistoryPage(1);
  }, [activeOrganization?.id]);

  const refreshProducts = useCallback(async () => {
    if (!activeOrganization) return;
    setLoading(true);
    try {
      const result = await productApi.listAll(activeOrganization.id);
      setProducts(result);
      if (!selectedId && result[0]) setSelectedId(result[0].id);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Unable to load inventory.",
      );
    } finally {
      setLoading(false);
    }
  }, [activeOrganization, selectedId]);

  useEffect(() => {
    if (skipProductsFetch.current) {
      skipProductsFetch.current = false;
      return;
    }
    void refreshProducts();
  }, [refreshProducts]);

  const selected =
    products.find((product) => product.id === selectedId) ?? null;
  const filteredProducts = useMemo(() => {
    const term = search.trim().toLowerCase();
    return products.filter((product) => {
      const matchesSearch =
        !term ||
        product.name.toLowerCase().includes(term) ||
        product.sku?.toLowerCase().includes(term);
      const isLowStock = product.onHandQuantity <= product.reorderLevel;
      return matchesSearch && (stockFilter === "all" || isLowStock);
    });
  }, [products, search, stockFilter]);

  const refreshMovements = useCallback(async () => {
    if (!activeOrganization || !selectedId) {
      setMovements([]);
      return;
    }
    setMovements([]);
    try {
      setMovements(
        await productApi.movements(activeOrganization.id, selectedId),
      );
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Unable to load stock history.",
      );
    }
  }, [activeOrganization, selectedId]);

  useEffect(() => {
    if (skipMovementsFetch.current) {
      skipMovementsFetch.current = false;
      return;
    }
    void refreshMovements();
  }, [refreshMovements]);

  const refreshHistory = useCallback(async () => {
    if (!activeOrganization) {
      setHistory([]);
      setHistoryPagination({ page: 1, pageSize: 25, total: 0, totalPages: 0 });
      setHistoryLoading(false);
      return;
    }
    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const result = await productApi.listMovements(activeOrganization.id, {
        page: historyPage,
        pageSize: 25,
        search: historySearch,
        type: historyType,
      });
      setHistory(result.movements);
      setHistoryPagination(result.pagination);
    } catch (caught) {
      setHistoryError(
        caught instanceof Error
          ? caught.message
          : "Unable to load stock movement history.",
      );
    } finally {
      setHistoryLoading(false);
    }
  }, [activeOrganization, historyPage, historySearch, historyType]);

  useEffect(() => {
    if (skipHistoryFetch.current) {
      skipHistoryFetch.current = false;
      return;
    }
    void refreshHistory();
  }, [refreshHistory]);

  async function submitMovement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeOrganization || !selected) return;
    const quantityDelta = Number(delta);
    if (
      !Number.isSafeInteger(quantityDelta) ||
      quantityDelta === 0 ||
      (movementMode !== "adjustment" && quantityDelta < 1) ||
      !reason.trim()
    ) {
      setError(
        movementMode === "adjustment"
          ? "Enter a non-zero whole-number adjustment and a reason."
          : "Enter a positive whole-number quantity and a reason.",
      );
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const updated =
        movementMode === "receipt"
          ? await productApi.receiveStock(activeOrganization.id, selected.id, {
              quantity: quantityDelta,
              reason: reason.trim(),
            })
          : movementMode === "stock_out"
            ? await productApi.stockOut(activeOrganization.id, selected.id, {
                quantity: quantityDelta,
                reason: reason.trim(),
              })
            : await productApi.adjustStock(activeOrganization.id, selected.id, {
                quantityDelta,
                reason: reason.trim(),
              });
      setProducts((current) =>
        current.map((item) =>
          item.id === updated.id ? { ...item, ...updated } : item,
        ),
      );
      invalidateApiQueries(`dashboard:${activeOrganization.id}`);
      invalidateApiQueries(`activity:${activeOrganization.id}`);
      invalidateApiQueries(`report:${activeOrganization.id}:`);
      invalidateApiQueries(`product:${activeOrganization.id}:`);
      invalidateApiQueries(`products:${activeOrganization.id}`);
      invalidateApiQueries(`inventory:${activeOrganization.id}`);

      setDelta("1");
      setReason("");
      await Promise.all([refreshMovements(), refreshHistory()]);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : movementMode === "receipt"
            ? "Unable to record stock receipt."
            : movementMode === "stock_out"
              ? "Unable to record stock out."
              : "Unable to record adjustment.",
      );
    } finally {
      setSaving(false);
    }
  }

  const inputClass =
    "mt-1.5 min-h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm text-fg outline-none focus:border-focus-ring focus:ring-4 focus:ring-focus-ring/10";

  return (
    <div className="min-w-0 space-y-8">
      <header>
        <p className="text-sm font-medium text-link">INVENTORY CONTROL</p>
        <h1 className="mt-2 text-fg sf-page-title">Inventory</h1>
        <p className="mt-2 text-sm text-fg-muted">
          {canAdjustStock
            ? "Receive stock, issue stock, and make reasoned adjustments for "
            : "Review stock balances and movement history for "}
          {activeOrganization?.name ?? "your shop"}.
        </p>
      </header>

      {error && (
        <div
          className="rounded-xl border border-danger-text bg-danger-soft px-4 py-3 text-sm text-danger-text"
          role="alert"
        >
          {error}
        </div>
      )}

      <section className="grid gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
        <div className="rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6">
          <h2 className="text-fg sf-section-title">Select a product</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_150px]">
            <label className="text-sm font-medium text-fg-muted">
              Search inventory
              <input
                aria-label="Search inventory products"
                className={inputClass}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Name or SKU"
                value={search}
              />
            </label>
            <label className="text-sm font-medium text-fg-muted">
              Stock status
              <select
                aria-label="Filter inventory by stock status"
                className={inputClass}
                onChange={(event) =>
                  setStockFilter(event.target.value as "all" | "low")
                }
                value={stockFilter}
              >
                <option value="all">All stock</option>
                <option value="low">Low stock</option>
              </select>
            </label>
          </div>
          {loading ? (
            <div
              aria-live="polite"
              aria-busy="true"
              className="my-4 rounded-xl border border-line bg-surface px-4 py-8 text-center"
              role="status"
            >
              <p className="text-sm font-semibold text-fg-muted">
                Loading inventory
              </p>
              <p className="mt-1 text-xs text-fg-muted">
                Fetching current product balances…
              </p>
            </div>
          ) : products.length === 0 ? (
            <div className="my-4">
              <EmptyState
                title="Your inventory starts with a product"
                description="Add a product to start tracking quantities, receipts, and stock movements."
              />
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="my-4 rounded-xl border border-dashed border-line bg-surface px-4 py-8 text-center">
              <p className="text-sm font-semibold text-fg">
                No inventory matches these filters
              </p>
              <p className="mt-1 text-sm text-fg-muted">
                Try another search or choose all stock.
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-2">
              {filteredProducts.map((product) => (
                <button
                  key={product.id}
                  className={
                    "flex w-full items-center justify-between rounded-xl border p-3 text-left transition " +
                    (selectedId === product.id
                      ? "border-brand bg-brand-soft"
                      : "border-line hover:bg-surface")
                  }
                  onClick={() => {
                    setSelectedId(product.id);
                    setError(null);
                  }}
                  type="button"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block break-words text-sm font-semibold text-fg">
                      {product.name}
                    </span>
                    <span className="mt-0.5 block text-xs text-fg-muted">
                      {product.sku ?? "No SKU"}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-sm font-semibold tabular-nums text-fg">
                      {product.onHandQuantity}
                    </span>
                    <span className="text-xs text-fg-muted">
                      {product.unit} in stock
                    </span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6">
          {canAdjustStock ? (
            <>
              <h2 className="text-fg sf-section-title">
                Record a stock movement
              </h2>
              {selected ? (
                <>
                  <p className="mt-1 text-sm text-fg-muted">
                    {selected.name} · Current balance:{" "}
                    <strong className="text-fg">
                      {selected.onHandQuantity} {selected.unit}
                    </strong>
                  </p>
                  <form className="mt-5 space-y-4" onSubmit={submitMovement}>
                    <label className="block text-sm font-medium text-fg-muted">
                      Movement type
                      <select
                        className={inputClass}
                        onChange={(event) =>
                          setMovementMode(event.target.value as MovementMode)
                        }
                        value={movementMode}
                      >
                        <option value="receipt">Stock in · Receive</option>
                        <option value="stock_out">Stock out · Issue</option>
                        <option value="adjustment">Adjust stock</option>
                      </select>
                    </label>
                    <label className="block text-sm font-medium text-fg-muted">
                      {movementMode === "receipt"
                        ? "Quantity received"
                        : movementMode === "stock_out"
                          ? "Quantity issued"
                          : "Quantity change (+ adds stock, − removes stock)"}
                      <input
                        className={inputClass}
                        inputMode="numeric"
                        min={movementMode === "adjustment" ? undefined : 1}
                        onChange={(event) => setDelta(event.target.value)}
                        required
                        step="1"
                        type="number"
                        value={delta}
                      />
                    </label>
                    <label className="block text-sm font-medium text-fg-muted">
                      Reason
                      <textarea
                        className={inputClass + " min-h-24 py-3"}
                        maxLength={240}
                        onChange={(event) => setReason(event.target.value)}
                        placeholder={
                          movementMode === "receipt"
                            ? "e.g. Supplier delivery or purchase order"
                            : movementMode === "stock_out"
                              ? "e.g. Damaged goods, internal use, or sample"
                              : "e.g. Physical count correction or damaged items"
                        }
                        required
                        value={reason}
                      />
                    </label>
                    <button
                      className="min-h-11 rounded-lg bg-brand px-5 text-sm font-semibold text-on-brand transition hover:bg-brand disabled:cursor-not-allowed disabled:opacity-60"
                      disabled={saving}
                      type="submit"
                    >
                      {saving
                        ? "Recording…"
                        : movementMode === "receipt"
                          ? "Record receipt"
                          : movementMode === "stock_out"
                            ? "Record stock out"
                            : "Record adjustment"}
                    </button>
                  </form>
                </>
              ) : (
                <p className="mt-4 text-sm text-fg-muted">
                  Choose a product to record a stock movement.
                </p>
              )}
            </>
          ) : (
            <>
              <h2 className="text-fg sf-section-title">
                Read-only inventory access
              </h2>
              <p className="mt-2 text-sm text-fg-muted">
                You can review stock balances and movement history. Ask an owner
                to receive stock, issue stock, or record adjustments.
              </p>
            </>
          )}
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-line bg-surface shadow-sm">
        <div className="border-b border-line px-5 py-4">
          <h2 className="text-fg sf-section-title">
            Movement history {selected ? "· " + selected.name : ""}
          </h2>
          <p className="mt-1 text-xs text-fg-muted">
            Most recent 100 movements for the selected product.
          </p>
        </div>
        {!selected ? (
          <p className="p-6 text-sm text-fg-muted">
            Select a product to view its history.
          </p>
        ) : movements.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm font-semibold text-fg">
              No stock history yet
            </p>
            <p className="mt-1 text-sm text-fg-muted">
              Receipts and adjustments for {selected.name} will appear here.
            </p>
          </div>
        ) : (
          <>
            <div className="space-y-3 px-4 py-4 md:hidden">
              {movements.map((movement) => (
                <article
                  className="min-w-0 rounded-xl border border-line p-4"
                  key={movement.id}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="text-sm font-semibold capitalize text-fg">
                      {movement.type.replaceAll("_", " ")}
                    </p>
                    <p
                      className={
                        "text-sm font-semibold tabular-nums " +
                        (movement.quantityDelta > 0
                          ? "text-success-text"
                          : "text-danger-text")
                      }
                    >
                      {movement.quantityDelta > 0 ? "+" : ""}
                      {movement.quantityDelta}
                    </p>
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <dt className="text-xs text-fg-muted">Date</dt>
                      <dd className="break-words text-fg">
                        {new Date(movement.createdAt).toLocaleString("en-US", {
                          dateStyle: "medium",
                          timeStyle: "short",
                          timeZone: "UTC",
                        })}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-fg-muted">Balance after</dt>
                      <dd className="tabular-nums text-fg">
                        {movement.quantityAfter}
                      </dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-xs text-fg-muted">Reason</dt>
                      <dd className="break-words text-fg">
                        {movement.reason ?? "—"}
                      </dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-xs text-fg-muted">Recorded by</dt>
                      <dd className="break-words text-fg">
                        {movement.actorFirstName} {movement.actorLastName}
                      </dd>
                    </div>
                  </dl>
                </article>
              ))}
            </div>
            <div
              aria-label={`Stock movement history for ${selected.name}`}
              className="hidden overflow-x-auto md:block"
              role="region"
              tabIndex={0}
            >
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="bg-surface text-xs font-semibold uppercase tracking-wide text-fg-muted">
                  <tr>
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3">Movement</th>
                    <th className="px-5 py-3 text-right">Change</th>
                    <th className="px-5 py-3 text-right">Balance</th>
                    <th className="px-5 py-3">Recorded by</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {movements.map((movement) => (
                    <tr key={movement.id}>
                      <td className="px-5 py-4 text-fg-muted">
                        {new Date(movement.createdAt).toLocaleString("en-US", {
                          dateStyle: "medium",
                          timeStyle: "short",
                          timeZone: "UTC",
                        })}
                      </td>
                      <td className="px-5 py-4">
                        <span className="font-medium capitalize text-fg">
                          {movement.type.replaceAll("_", " ")}
                        </span>
                        {movement.reason && (
                          <p className="mt-0.5 text-xs text-fg-muted">
                            {movement.reason}
                          </p>
                        )}
                      </td>
                      <td
                        className={
                          "px-5 py-4 text-right font-semibold tabular-nums " +
                          (movement.quantityDelta > 0
                            ? "text-success-text"
                            : "text-danger-text")
                        }
                      >
                        {movement.quantityDelta > 0 ? "+" : ""}
                        {movement.quantityDelta}
                      </td>
                      <td className="px-5 py-4 text-right tabular-nums text-fg-muted">
                        {movement.quantityAfter}
                      </td>
                      <td className="px-5 py-4 text-fg-muted">
                        {movement.actorFirstName} {movement.actorLastName}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      <section className="overflow-hidden rounded-2xl border border-line bg-surface shadow-sm">
        <div className="flex flex-col gap-4 border-b border-line px-5 py-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-fg sf-section-title">
              All stock movement history
            </h2>
            <p className="mt-1 text-xs text-fg-muted">
              Shop-wide, newest first · {historyPagination.total} recorded
              movements
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-medium text-fg-muted">
              Search product
              <input
                aria-label="Search stock history"
                className={inputClass}
                onChange={(event) => {
                  setHistorySearch(event.target.value);
                  setHistoryPage(1);
                }}
                placeholder="Product name or SKU"
                value={historySearch}
              />
            </label>
            <label className="text-sm font-medium text-fg-muted">
              Movement type
              <select
                aria-label="Filter stock history by movement type"
                className={inputClass}
                onChange={(event) => {
                  setHistoryType(
                    event.target.value as StockMovement["type"] | "all",
                  );
                  setHistoryPage(1);
                }}
                value={historyType}
              >
                <option value="all">All movements</option>
                <option value="opening_balance">Opening balance</option>
                <option value="receipt">Stock in</option>
                <option value="stock_out">Stock out</option>
                <option value="adjustment">Adjustment</option>
                <option value="sale">Sale</option>
                <option value="sale_reversal">Sale reversal</option>
              </select>
            </label>
          </div>
        </div>
        {historyError ? (
          <p className="p-5 text-sm text-danger-text" role="alert">
            {historyError}
          </p>
        ) : historyLoading ? (
          <p
            className="p-8 text-center text-sm text-fg-muted"
            aria-live="polite"
          >
            Loading movement history…
          </p>
        ) : history.length === 0 ? (
          <p className="p-8 text-center text-sm text-fg-muted">
            No movements match these filters.
          </p>
        ) : (
          <>
            <div className="space-y-3 px-4 py-4 md:hidden">
              {history.map((movement) => (
                <article
                  className="min-w-0 rounded-xl border border-line p-4"
                  key={movement.id}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="break-words font-semibold text-fg">
                        {movement.productName}
                      </p>
                      <p className="break-all text-xs text-fg-muted">
                        {movement.sku ?? "No SKU"}
                      </p>
                    </div>
                    <p
                      className={
                        "text-sm font-semibold tabular-nums " +
                        (movement.quantityDelta > 0
                          ? "text-success-text"
                          : "text-danger-text")
                      }
                    >
                      {movement.quantityDelta > 0 ? "+" : ""}
                      {movement.quantityDelta} {movement.unit}
                    </p>
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <dt className="text-xs text-fg-muted">Date</dt>
                      <dd className="break-words text-fg">
                        {new Date(movement.createdAt).toLocaleString("en-US", {
                          dateStyle: "medium",
                          timeStyle: "short",
                          timeZone: "UTC",
                        })}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-fg-muted">Balance after</dt>
                      <dd className="tabular-nums text-fg">
                        {movement.quantityAfter} {movement.unit}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-fg-muted">Movement</dt>
                      <dd className="break-words capitalize text-fg">
                        {movement.type.replaceAll("_", " ")}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-fg-muted">Recorded by</dt>
                      <dd className="break-words text-fg">
                        {movement.actorFirstName} {movement.actorLastName}
                      </dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-xs text-fg-muted">Reason</dt>
                      <dd className="break-words text-fg">
                        {movement.reason ?? "—"}
                      </dd>
                    </div>
                  </dl>
                </article>
              ))}
            </div>
            <div
              aria-label="All stock movement history"
              className="hidden overflow-x-auto md:block"
              role="region"
              tabIndex={0}
            >
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead className="bg-surface text-xs font-semibold uppercase tracking-wide text-fg-muted">
                  <tr>
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3">Product</th>
                    <th className="px-5 py-3">Movement</th>
                    <th className="px-5 py-3 text-right">Change</th>
                    <th className="px-5 py-3 text-right">Balance</th>
                    <th className="px-5 py-3">Reason</th>
                    <th className="px-5 py-3">Recorded by</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {history.map((movement) => (
                    <tr key={movement.id}>
                      <td className="whitespace-nowrap px-5 py-4 text-fg-muted">
                        {new Date(movement.createdAt).toLocaleString("en-US", {
                          dateStyle: "medium",
                          timeStyle: "short",
                          timeZone: "UTC",
                        })}
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-semibold text-fg">
                          {movement.productName}
                        </p>
                        <p className="text-xs text-fg-muted">
                          {movement.sku ?? "No SKU"}
                        </p>
                      </td>
                      <td className="px-5 py-4 font-medium capitalize text-fg">
                        {movement.type.replaceAll("_", " ")}
                      </td>
                      <td
                        className={
                          "px-5 py-4 text-right font-semibold tabular-nums " +
                          (movement.quantityDelta > 0
                            ? "text-success-text"
                            : "text-danger-text")
                        }
                      >
                        {movement.quantityDelta > 0 ? "+" : ""}
                        {movement.quantityDelta} {movement.unit}
                      </td>
                      <td className="px-5 py-4 text-right tabular-nums text-fg-muted">
                        {movement.quantityAfter} {movement.unit}
                      </td>
                      <td className="max-w-56 px-5 py-4 text-fg-muted">
                        {movement.reason ?? "—"}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-fg-muted">
                        {movement.actorFirstName} {movement.actorLastName}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        {!historyLoading &&
          !historyError &&
          historyPagination.totalPages > 0 && (
            <div className="flex items-center justify-between border-t border-line px-5 py-4">
              <span className="text-sm text-fg-muted">
                Page {historyPagination.page} of {historyPagination.totalPages}
              </span>
              <div className="flex gap-2">
                <button
                  className="min-h-11 rounded-lg border border-line px-3 text-sm disabled:opacity-50"
                  disabled={historyPage <= 1}
                  onClick={() =>
                    setHistoryPage((current) => Math.max(1, current - 1))
                  }
                  type="button"
                >
                  Previous
                </button>
                <button
                  className="min-h-11 rounded-lg border border-line px-3 text-sm disabled:opacity-50"
                  disabled={historyPage >= historyPagination.totalPages}
                  onClick={() =>
                    setHistoryPage((current) =>
                      Math.min(historyPagination.totalPages, current + 1),
                    )
                  }
                  type="button"
                >
                  Next
                </button>
              </div>
            </div>
          )}
      </section>
    </div>
  );
}

export default InventoryPage;
