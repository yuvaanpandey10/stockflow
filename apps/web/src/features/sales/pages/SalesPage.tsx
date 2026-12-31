import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useActiveOrganization } from "../../../auth/ActiveOrganizationProvider";
import { EmptyState } from "../../../components/PageStates";
import { productApi, type Product } from "../../../lib/product-api";
import { salesApi, type Sale } from "../../../lib/sales-api";
import {
  organizationApi,
  type ShopSettings,
} from "../../../lib/organization-api";
import { useSSRData } from "../../../ssr/SSRDataContext";
import { invalidateApiQueries } from "../../../lib/useApiQuery";

type CartLine = { productId: string; quantity: number };

function money(minor: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
    }).format(minor / 100);
  } catch {
    return `${currency} ${(minor / 100).toFixed(2)}`;
  }
}

export default function SalesPage() {
  const { activeOrganization } = useActiveOrganization();
  const initialProducts = useSSRData<Product[]>("salesProducts");
  const initialSales = useSSRData<Sale[]>("sales");
  const skipInitialFetch = useRef(Boolean(initialProducts && initialSales));
  const [products, setProducts] = useState<Product[]>(initialProducts ?? []);
  const [sales, setSales] = useState<Sale[]>(initialSales ?? []);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(!initialProducts || !initialSales);
  const [checkingOut, setCheckingOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [expandedSaleId, setExpandedSaleId] = useState<string | null>(null);
  const [cancellingSaleId, setCancellingSaleId] = useState<string | null>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<Sale | null>(null);
  const [documentType, setDocumentType] = useState<"invoice" | "receipt">(
    "invoice",
  );
  const [shopSettings, setShopSettings] = useState<ShopSettings | null>(null);
  const [shopSettingsReady, setShopSettingsReady] = useState(false);
  const checkoutKey = useRef<string | null>(null);

  useEffect(() => {
    if (!activeOrganization) {
      setShopSettings(null);
      setShopSettingsReady(false);
      return;
    }
    setShopSettingsReady(false);
    let cancelled = false;
    organizationApi
      .getSettings(activeOrganization.id)
      .then((settings) => {
        if (!cancelled) {
          setShopSettings(settings);
          setShopSettingsReady(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setShopSettings(null);
          setShopSettingsReady(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [activeOrganization?.id]);

  const refresh = useCallback(async () => {
    if (!activeOrganization) return;
    setLoading(true);
    setError(null);
    try {
      const [productRows, saleRows] = await Promise.all([
        productApi.listAll(activeOrganization.id),
        salesApi.list(activeOrganization.id),
      ]);
      setProducts(productRows);
      setSales(saleRows);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Unable to load sales.",
      );
    } finally {
      setLoading(false);
    }
  }, [activeOrganization]);

  useEffect(() => {
    if (skipInitialFetch.current) {
      skipInitialFetch.current = false;
      return;
    }
    setProducts([]);
    setSales([]);
    setCart([]);
    setSelectedInvoice(null);
    checkoutKey.current = null;
    setError(null);
    setSuccess(null);
    void refresh();
  }, [refresh]);

  const filteredProducts = useMemo(() => {
    const term = search.trim().toLowerCase();
    return products.filter(
      (product) =>
        !term ||
        product.name.toLowerCase().includes(term) ||
        product.sku?.toLowerCase().includes(term),
    );
  }, [products, search]);

  const cartLines = cart
    .map((line) => ({
      ...line,
      product: products.find((product) => product.id === line.productId)!,
    }))
    .filter((line) => line.product);
  const cartBaseMinor = cartLines.reduce(
    (sum, line) => sum + line.product.sellingPriceMinor * line.quantity,
    0,
  );
  const taxRateBasisPoints = shopSettings?.taxRateBasisPoints ?? 0;
  const taxInclusive = shopSettings?.taxInclusive ?? false;
  const cartTaxMinor = taxInclusive
    ? Math.round(
        (cartBaseMinor * taxRateBasisPoints) / (10000 + taxRateBasisPoints),
      )
    : Math.round((cartBaseMinor * taxRateBasisPoints) / 10000);
  const totalMinor = taxInclusive
    ? cartBaseMinor
    : cartBaseMinor + cartTaxMinor;
  const totalIsSafe =
    Number.isSafeInteger(totalMinor) && Number.isSafeInteger(cartTaxMinor);
  const currency = activeOrganization?.currencyCode ?? "USD";

  function add(product: Product) {
    if (product.onHandQuantity < 1) return;
    setCart((current) => {
      const existing = current.find((line) => line.productId === product.id);
      if (existing) {
        return current.map((line) =>
          line.productId === product.id
            ? {
                ...line,
                quantity: Math.min(product.onHandQuantity, line.quantity + 1),
              }
            : line,
        );
      }
      return [...current, { productId: product.id, quantity: 1 }];
    });
    checkoutKey.current = null;
    setError(null);
    setSuccess(null);
  }

  function changeQuantity(productId: string, quantity: number) {
    const product = products.find((item) => item.id === productId);
    if (!product) return;
    checkoutKey.current = null;
    if (quantity <= 0) {
      setCart((current) =>
        current.filter((line) => line.productId !== productId),
      );
      return;
    }
    setCart((current) =>
      current.map((line) =>
        line.productId === productId
          ? {
              ...line,
              quantity: Math.min(product.onHandQuantity, quantity),
            }
          : line,
      ),
    );
  }

  async function checkout() {
    if (!activeOrganization || !shopSettingsReady || cart.length === 0) return;
    setCheckingOut(true);
    setError(null);
    setSuccess(null);
    try {
      checkoutKey.current ??= crypto.randomUUID();
      const sale = await salesApi.create(
        activeOrganization.id,
        cart,
        checkoutKey.current,
      );
      checkoutKey.current = null;
      invalidateApiQueries(`dashboard:${activeOrganization.id}`);
      invalidateApiQueries(`activity:${activeOrganization.id}`);
      invalidateApiQueries(`report:${activeOrganization.id}:`);
      invalidateApiQueries(`product:${activeOrganization.id}:`);
      invalidateApiQueries(`products:${activeOrganization.id}`);
      invalidateApiQueries(`inventory:${activeOrganization.id}`);

      setCart([]);
      setSelectedInvoice(sale);
      setSuccess(
        `Sale recorded · ${money(sale.totalMinor, sale.currencyCode)}`,
      );
      await refresh();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Checkout failed. Please try again.",
      );
    } finally {
      setCheckingOut(false);
    }
  }

  async function cancel(sale: Sale) {
    if (
      !activeOrganization ||
      activeOrganization.role !== "owner" ||
      sale.status !== "completed"
    ) {
      return;
    }
    const confirmed = window.confirm(
      `Cancel sale #${sale.id.slice(0, 8).toUpperCase()}? This restores the sold quantities to inventory. The original sale history will be preserved.`,
    );
    if (!confirmed) return;
    setCancellingSaleId(sale.id);
    setError(null);
    setSuccess(null);
    try {
      const cancelledSale = await salesApi.cancel(
        activeOrganization.id,
        sale.id,
      );
      setSelectedInvoice((current) =>
        current?.id === sale.id ? cancelledSale : current,
      );
      invalidateApiQueries(`dashboard:${activeOrganization.id}`);
      invalidateApiQueries(`activity:${activeOrganization.id}`);
      invalidateApiQueries(`report:${activeOrganization.id}:`);
      invalidateApiQueries(`product:${activeOrganization.id}:`);
      invalidateApiQueries(`products:${activeOrganization.id}`);
      invalidateApiQueries(`inventory:${activeOrganization.id}`);

      setSuccess("Sale cancelled and stock restored.");
      await refresh();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Unable to cancel this sale. Please try again.",
      );
    } finally {
      setCancellingSaleId(null);
    }
  }

  const inputClass =
    "min-h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm outline-none focus:border-focus-ring focus:ring-4 focus:ring-focus-ring/10";

  return (
    <div className="space-y-8">
      <header>
        <p className="text-sm font-medium text-link">SALES MANAGEMENT</p>
        <h1 className="mt-2 text-fg sf-page-title">Sales & checkout</h1>
        <p className="mt-2 text-sm text-fg-muted">
          Build a cart, confirm the sale, and let StockFlow update inventory
          automatically.
        </p>
      </header>

      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-danger-text bg-danger-soft px-4 py-3 text-sm text-danger-text sm:flex-row sm:items-center sm:justify-between"
        >
          <p>{error}</p>
          <button
            className="w-fit font-semibold underline underline-offset-2"
            onClick={() => void refresh()}
            type="button"
          >
            Retry loading sales
          </button>
        </div>
      )}
      {selectedInvoice && activeOrganization && (
        <section
          aria-label="Invoice"
          className="sf-invoice-print min-w-0 rounded-2xl border border-line bg-surface p-4 shadow-sm sm:p-6 lg:p-8"
        >
          <div className="sf-no-print mb-5 flex flex-col items-stretch justify-between gap-3 border-b border-line pb-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-semibold text-fg">
                {documentType === "invoice" ? "Invoice ready" : "Receipt ready"}
              </p>
              <p className="mt-1 break-words text-xs text-fg-muted">
                Print this invoice or save it as a PDF from your browser.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  setDocumentType((current) =>
                    current === "invoice" ? "receipt" : "invoice",
                  )
                }
                className="min-h-11 rounded-lg border border-brand px-3 text-xs font-semibold text-link"
              >
                Switch to {documentType === "invoice" ? "receipt" : "invoice"}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="min-h-11 rounded-lg bg-brand px-4 text-sm font-semibold text-on-brand hover:bg-brand"
              >
                Print {documentType}
              </button>
              <button
                type="button"
                onClick={() => setSelectedInvoice(null)}
                className="min-h-11 rounded-lg border border-line px-4 text-sm font-semibold text-fg-muted hover:bg-surface"
              >
                Close
              </button>
            </div>
          </div>
          <div className="mx-auto max-w-3xl">
            <div className="flex flex-wrap items-start justify-between gap-6 border-b border-line pb-6">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-link">
                  {documentType === "invoice" ? "Invoice" : "Receipt"}
                </p>
                {shopSettings?.logoUrl && (
                  <img
                    src={shopSettings.logoUrl}
                    alt=""
                    className="mb-3 max-h-16 max-w-40 object-contain"
                  />
                )}
                <h2 className="mt-2 break-words text-fg sf-section-title">
                  {shopSettings?.name ?? activeOrganization.name}
                </h2>
                {[
                  shopSettings?.addressLine1,
                  shopSettings?.addressLine2,
                  [
                    shopSettings?.city,
                    shopSettings?.region,
                    shopSettings?.postalCode,
                  ]
                    .filter(Boolean)
                    .join(", "),
                  shopSettings?.countryCode,
                ]
                  .filter(Boolean)
                  .map((line, index) => (
                    <p
                      key={index}
                      className="mt-1 break-words text-sm text-fg-muted"
                    >
                      {line}
                    </p>
                  ))}
                {[
                  shopSettings?.businessEmail,
                  shopSettings?.businessPhone,
                  shopSettings?.website,
                ]
                  .filter(Boolean)
                  .map((line, index) => (
                    <p
                      key={index}
                      className="mt-1 break-words text-xs text-fg-muted"
                    >
                      {line}
                    </p>
                  ))}
              </div>
              <div className="min-w-0 break-words text-left sm:text-right">
                <p className="font-mono text-sm font-semibold text-fg">
                  {documentType === "invoice"
                    ? (shopSettings?.invoicePrefix ?? "INV")
                    : "RCT"}
                  -{selectedInvoice.id.slice(0, 8).toUpperCase()}
                </p>
                <p className="mt-2 text-sm text-fg-muted">
                  {new Date(selectedInvoice.createdAt).toLocaleString("en-US", {
                    dateStyle: "medium",
                    timeStyle: "short",
                    timeZone: "UTC",
                  })}
                </p>
                <p className="mt-1 text-sm text-fg-muted">
                  Issued by {selectedInvoice.createdByFirstName}{" "}
                  {selectedInvoice.createdByLastName}
                </p>
                <p
                  className={
                    selectedInvoice.status === "cancelled"
                      ? "mt-2 inline-block rounded-full bg-danger-soft px-2.5 py-1 text-xs font-semibold text-danger-text"
                      : "mt-2 inline-block rounded-full bg-success-soft px-2.5 py-1 text-xs font-semibold text-success-text"
                  }
                >
                  {selectedInvoice.status === "cancelled"
                    ? "CANCELLED"
                    : "COMPLETED"}
                </p>
              </div>
            </div>
            <div
              role="region"
              aria-label="Invoice line items"
              tabIndex={0}
              className="mt-6 overflow-x-auto"
            >
              <table className="sf-invoice-table w-full min-w-[480px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-xs uppercase tracking-wide text-fg-muted">
                    <th className="py-3 pr-3">Item</th>
                    <th className="px-3 py-3 text-right">Qty</th>
                    <th className="px-3 py-3 text-right">Unit price</th>
                    <th className="py-3 pl-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {selectedInvoice.items.map((item) => (
                    <tr key={item.id}>
                      <td className="py-3 pr-3">
                        <p className="break-words font-medium text-fg">
                          {item.productName}
                        </p>
                        <p className="mt-1 text-xs text-fg-muted">
                          {item.sku ?? "No SKU"}
                        </p>
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        {item.quantity} {item.unit}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        {money(
                          item.unitPriceMinor,
                          selectedInvoice.currencyCode,
                        )}
                      </td>
                      <td className="py-3 pl-3 text-right font-medium tabular-nums">
                        {money(
                          item.lineTotalMinor,
                          selectedInvoice.currencyCode,
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="ml-auto mt-5 max-w-xs border-t border-line pt-4">
              <div className="flex items-center justify-between gap-4 text-sm text-fg-muted">
                <span>Subtotal</span>
                <span className="tabular-nums">
                  {money(
                    selectedInvoice.subtotalMinor,
                    selectedInvoice.currencyCode,
                  )}
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between gap-4 text-sm text-fg-muted">
                <span>
                  Tax ({(selectedInvoice.taxRateBasisPoints / 100).toFixed(2)}%){" "}
                  {selectedInvoice.taxInclusive ? "included" : ""}
                </span>
                <span className="tabular-nums">
                  {money(
                    selectedInvoice.taxMinor,
                    selectedInvoice.currencyCode,
                  )}
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between gap-4 border-t border-line pt-3 text-base font-bold text-fg">
                <span>Total</span>
                <span className="tabular-nums">
                  {money(
                    selectedInvoice.totalMinor,
                    selectedInvoice.currencyCode,
                  )}
                </span>
              </div>
              <p className="mt-2 text-xs leading-5 text-fg-muted">
                {selectedInvoice.taxInclusive
                  ? "Tax is included in item prices."
                  : "Tax is added to the subtotal."}{" "}
                Amounts are shown in {selectedInvoice.currencyCode}.
                {shopSettings?.taxRegistrationNumber
                  ? " Tax registration: " +
                    shopSettings.taxRegistrationNumber +
                    "."
                  : ""}
              </p>
            </div>
            <p className="mt-10 border-t border-line pt-4 text-center text-xs text-fg-muted">
              {(documentType === "invoice"
                ? shopSettings?.invoiceFooter
                : shopSettings?.receiptFooter) ||
                "Thank you for your business · " + activeOrganization.name}
            </p>
          </div>
        </section>
      )}

      {success && (
        <p
          role="status"
          className="rounded-lg border border-success-text bg-success-soft px-4 py-3 text-sm text-success-text"
        >
          {success}
        </p>
      )}

      <section className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(340px,0.75fr)]">
        <div className="min-w-0 rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-fg sf-section-title">Choose products</h2>
              <p className="mt-1 text-xs text-fg-muted">
                Only active products with available stock can be added.
              </p>
            </div>
            <span className="text-xs text-fg-muted">
              {products.length} products
            </span>
          </div>
          <input
            aria-label="Search products"
            className={inputClass + " mt-4"}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by product name or SKU"
            value={search}
          />
          {loading ? (
            <div
              aria-live="polite"
              aria-busy="true"
              className="my-4 rounded-xl border border-line bg-surface px-4 py-8 text-center"
            >
              <p className="text-sm font-semibold text-fg-muted">
                Loading products
              </p>
              <p className="mt-1 text-xs text-fg-muted">
                Getting products available for checkout…
              </p>
            </div>
          ) : products.length === 0 ? (
            <div className="my-4 rounded-xl border border-dashed border-line bg-surface px-4 py-8 text-center">
              <p className="text-sm font-semibold text-fg">
                No products available yet
              </p>
              <p className="mt-1 text-sm text-fg-muted">
                Add products with available stock before starting a sale.
              </p>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="my-4 rounded-xl border border-dashed border-line bg-surface px-4 py-8 text-center">
              <p className="text-sm font-semibold text-fg">
                No matching products
              </p>
              <p className="mt-1 text-sm text-fg-muted">
                Try a different product name or SKU.
              </p>
            </div>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {filteredProducts.map((product) => (
                <article
                  key={product.id}
                  className="flex min-w-0 w-full items-start justify-between gap-3 rounded-xl border border-line p-4"
                >
                  <div className="min-w-0">
                    <h3 className="break-words text-fg sf-card-title">
                      {product.name}
                    </h3>
                    <p className="mt-1 text-xs text-fg-muted">
                      {product.sku ?? "No SKU"} · {product.onHandQuantity}{" "}
                      {product.unit} available
                    </p>
                    <p className="mt-2 text-sm font-semibold text-fg">
                      {money(product.sellingPriceMinor, currency)}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={product.onHandQuantity < 1}
                    onClick={() => add(product)}
                    className="min-h-11 shrink-0 rounded-lg bg-brand px-3 text-xs font-semibold text-on-brand transition hover:bg-brand disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-fg-muted"
                  >
                    Add
                  </button>
                </article>
              ))}
            </div>
          )}
        </div>

        <section
          aria-label="Current sale"
          className="min-w-0 h-fit rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-fg sf-section-title">Current sale</h2>
            <span className="rounded-full bg-surface px-2.5 py-1 text-xs font-medium text-fg-muted">
              {cartLines.length} items
            </span>
          </div>
          {cartLines.length === 0 ? (
            <p className="py-8 text-center text-sm text-fg-muted">
              Your cart is empty. Add a product to get started.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-line">
              {cartLines.map((line) => (
                <div key={line.productId} className="py-3">
                  <div className="flex min-w-0 flex-wrap justify-between gap-3">
                    <p className="min-w-0 break-words text-sm font-medium text-fg">
                      {line.product.name}
                    </p>
                    <p className="text-sm font-semibold tabular-nums text-fg">
                      {money(
                        line.product.sellingPriceMinor * line.quantity,
                        currency,
                      )}
                    </p>
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <p className="text-xs text-fg-muted">
                      {money(line.product.sellingPriceMinor, currency)} each
                    </p>
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <button
                        aria-label={`Decrease ${line.product.name} quantity`}
                        type="button"
                        onClick={() =>
                          changeQuantity(line.productId, line.quantity - 1)
                        }
                        className="size-11 shrink-0 rounded-lg border border-line text-fg-muted"
                      >
                        −
                      </button>
                      <span className="min-w-5 text-center text-sm tabular-nums">
                        {line.quantity}
                      </span>
                      <button
                        aria-label={`Increase ${line.product.name} quantity`}
                        type="button"
                        disabled={line.quantity >= line.product.onHandQuantity}
                        onClick={() =>
                          changeQuantity(line.productId, line.quantity + 1)
                        }
                        className="size-11 shrink-0 rounded-lg border border-line text-fg-muted disabled:opacity-40"
                      >
                        +
                      </button>
                      <button
                        type="button"
                        onClick={() => changeQuantity(line.productId, 0)}
                        className="min-h-11 rounded-lg px-2 text-xs font-medium text-danger-text"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="mt-4 border-t border-line pt-4">
            <div className="flex items-center justify-between text-sm text-fg-muted">
              <span>Subtotal</span>
              <span className="tabular-nums">
                {money(
                  taxInclusive ? cartBaseMinor - cartTaxMinor : cartBaseMinor,
                  currency,
                )}
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between text-sm text-fg-muted">
              <span>Tax ({(taxRateBasisPoints / 100).toFixed(2)}%)</span>
              <span className="tabular-nums">
                {money(cartTaxMinor, currency)}
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between text-sm">
              <span className="font-medium text-fg-muted">Total</span>
              <span className="text-xl font-semibold tabular-nums text-fg">
                {money(totalMinor, currency)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => void checkout()}
              disabled={
                checkingOut ||
                !shopSettingsReady ||
                cartLines.length === 0 ||
                !totalIsSafe
              }
              className="mt-4 min-h-12 w-full rounded-lg bg-brand px-4 text-sm font-semibold text-on-brand transition hover:bg-brand disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-fg-muted"
            >
              {checkingOut
                ? "Processing sale…"
                : !shopSettingsReady
                  ? "Loading shop settings…"
                  : "Complete sale"}
            </button>
            <p className="mt-2 text-center text-xs text-fg-muted">
              Prices and stock are verified again on the server.
            </p>
          </div>
        </section>
      </section>

      <section className="overflow-hidden rounded-2xl border border-line bg-surface shadow-sm">
        <div className="border-b border-line px-5 py-4">
          <h2 className="text-fg sf-section-title">Recent sales</h2>
          <p className="mt-1 text-xs text-fg-muted">
            The latest 100 sales for this shop, including cancelled sales.
          </p>
        </div>
        {loading ? (
          <div
            aria-live="polite"
            aria-busy="true"
            className="px-5 py-10 text-center"
          >
            <p className="text-sm font-semibold text-fg-muted">
              Loading sales history
            </p>
            <p className="mt-1 text-xs text-fg-muted">
              Retrieving the latest transactions…
            </p>
          </div>
        ) : sales.length === 0 ? (
          <div className="px-5 py-6">
            <EmptyState
              title="Your sales history is ready"
              description="Once you complete your first checkout, the transaction and its details will appear here."
            />
          </div>
        ) : (
          <div
            aria-label="Recent sales history"
            className="overflow-x-auto"
            role="region"
            tabIndex={0}
          >
            <div className="space-y-3 p-3 xl:hidden">
              {sales.map((sale) => (
                <article
                  key={sale.id}
                  className="min-w-0 rounded-xl border border-line p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <button
                        type="button"
                        aria-expanded={expandedSaleId === sale.id}
                        aria-controls={"sale-card-details-" + sale.id}
                        onClick={() =>
                          setExpandedSaleId((current) =>
                            current === sale.id ? null : sale.id,
                          )
                        }
                        className="min-h-11 break-all text-left font-mono text-sm font-semibold text-link hover:underline"
                      >
                        #{sale.id.slice(0, 8).toUpperCase()}
                      </button>
                      <p className="mt-1 text-xs text-fg-muted">
                        {new Date(sale.createdAt).toLocaleString("en-US", {
                          dateStyle: "medium",
                          timeStyle: "short",
                          timeZone: "UTC",
                        })}
                      </p>
                    </div>
                    <span
                      className={
                        sale.status === "cancelled"
                          ? "rounded-full bg-surface px-2.5 py-1 text-xs font-medium text-fg-muted"
                          : "rounded-full bg-success-soft px-2.5 py-1 text-xs font-medium text-success-text"
                      }
                    >
                      {sale.status === "cancelled" ? "Cancelled" : "Completed"}
                    </span>
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
                    <div className="min-w-0">
                      <dt className="text-xs text-fg-muted">Items</dt>
                      <dd className="font-medium text-fg">
                        {sale.items.reduce(
                          (sum, item) => sum + item.quantity,
                          0,
                        )}{" "}
                        units
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-xs text-fg-muted">Recorded by</dt>
                      <dd className="break-words font-medium text-fg">
                        {sale.createdByFirstName} {sale.createdByLastName}
                      </dd>
                    </div>
                    <div className="col-span-2 min-w-0">
                      <dt className="text-xs text-fg-muted">Total</dt>
                      <dd className="break-words text-lg font-semibold tabular-nums text-fg">
                        {money(sale.totalMinor, sale.currencyCode)}
                      </dd>
                    </div>
                  </dl>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedInvoice(sale)}
                      className="min-h-11 rounded-lg border border-brand px-3 text-xs font-semibold text-link hover:bg-brand-soft"
                    >
                      Invoice
                    </button>
                    {activeOrganization?.role === "owner" &&
                      sale.status === "completed" && (
                        <button
                          type="button"
                          disabled={cancellingSaleId === sale.id}
                          onClick={() => void cancel(sale)}
                          className="min-h-11 rounded-lg border border-danger-text px-3 text-xs font-semibold text-danger-text hover:bg-danger-soft disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {cancellingSaleId === sale.id
                            ? "Cancelling…"
                            : "Cancel sale"}
                        </button>
                      )}
                  </div>
                  {expandedSaleId === sale.id && (
                    <div
                      id={"sale-card-details-" + sale.id}
                      className="mt-3 space-y-2 border-t border-line pt-3"
                    >
                      <p className="text-xs font-semibold uppercase tracking-wide text-fg-muted">
                        Sale item breakdown
                      </p>
                      {sale.items.map((item) => (
                        <div
                          key={item.id}
                          className="flex min-w-0 flex-wrap justify-between gap-2 text-sm"
                        >
                          <div className="min-w-0">
                            <p className="break-words font-medium text-fg">
                              {item.productName}
                            </p>
                            <p className="break-words text-xs text-fg-muted">
                              {item.sku ?? "No SKU"} · {item.quantity}{" "}
                              {item.unit} ×{" "}
                              {money(item.unitPriceMinor, sale.currencyCode)}
                            </p>
                          </div>
                          <p className="font-semibold tabular-nums text-fg">
                            {money(item.lineTotalMinor, sale.currencyCode)}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              ))}
            </div>
            <div className="hidden overflow-x-auto xl:block">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="bg-surface text-xs font-semibold uppercase tracking-wide text-fg-muted">
                  <tr>
                    <th className="px-5 py-3">Sale</th>
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3">Items</th>
                    <th className="px-5 py-3">Recorded by</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Total</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {sales.map((sale) => (
                    <Fragment key={sale.id}>
                      <tr>
                        <td className="px-5 py-4 font-mono text-xs text-fg-muted">
                          <button
                            type="button"
                            aria-expanded={expandedSaleId === sale.id}
                            aria-controls={`sale-details-${sale.id}`}
                            onClick={() =>
                              setExpandedSaleId((current) =>
                                current === sale.id ? null : sale.id,
                              )
                            }
                            className="min-h-11 font-semibold text-link hover:underline"
                          >
                            #{sale.id.slice(0, 8).toUpperCase()}
                          </button>
                        </td>
                        <td className="px-5 py-4 text-fg-muted">
                          {new Date(sale.createdAt).toLocaleString("en-US", {
                            dateStyle: "medium",
                            timeStyle: "short",
                            timeZone: "UTC",
                          })}
                        </td>
                        <td className="px-5 py-4 text-fg-muted">
                          {sale.items.reduce(
                            (sum, item) => sum + item.quantity,
                            0,
                          )}{" "}
                          units
                        </td>
                        <td className="px-5 py-4 text-fg-muted">
                          {sale.createdByFirstName} {sale.createdByLastName}
                        </td>
                        <td className="px-5 py-4">
                          <span
                            className={
                              sale.status === "cancelled"
                                ? "rounded-full bg-surface px-2.5 py-1 text-xs font-medium text-fg-muted"
                                : "rounded-full bg-success-soft px-2.5 py-1 text-xs font-medium text-success-text"
                            }
                          >
                            {sale.status === "cancelled"
                              ? "Cancelled"
                              : "Completed"}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-right font-semibold tabular-nums text-fg">
                          {money(sale.totalMinor, sale.currencyCode)}
                        </td>
                        <td className="px-5 py-4 text-right">
                          <div className="flex flex-wrap justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setSelectedInvoice(sale)}
                              className="min-h-11 rounded-lg border border-brand px-3 text-xs font-semibold text-link hover:bg-brand-soft"
                            >
                              Invoice
                            </button>
                            {activeOrganization?.role === "owner" &&
                              sale.status === "completed" && (
                                <button
                                  type="button"
                                  disabled={cancellingSaleId === sale.id}
                                  onClick={() => void cancel(sale)}
                                  className="min-h-11 rounded-lg border border-danger-text px-3 text-xs font-semibold text-danger-text hover:bg-danger-soft disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  {cancellingSaleId === sale.id
                                    ? "Cancelling…"
                                    : "Cancel sale"}
                                </button>
                              )}
                          </div>
                        </td>
                      </tr>
                      {expandedSaleId === sale.id && (
                        <tr id={`sale-details-${sale.id}`}>
                          <td colSpan={7} className="bg-surface px-5 py-4">
                            <div className="space-y-2">
                              <p className="text-xs font-semibold uppercase tracking-wide text-fg-muted">
                                Sale item breakdown
                              </p>
                              <div className="divide-y divide-line rounded-lg border border-line bg-surface">
                                {sale.items.map((item) => (
                                  <div
                                    key={item.id}
                                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
                                  >
                                    <div className="min-w-0">
                                      <p className="font-medium text-fg">
                                        {item.productName}
                                      </p>
                                      <p className="mt-1 text-xs text-fg-muted">
                                        {item.sku ?? "No SKU"} · {item.quantity}{" "}
                                        {item.unit} ×{" "}
                                        {money(
                                          item.unitPriceMinor,
                                          sale.currencyCode,
                                        )}
                                      </p>
                                    </div>
                                    <p className="font-semibold tabular-nums text-fg">
                                      {money(
                                        item.lineTotalMinor,
                                        sale.currencyCode,
                                      )}
                                    </p>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
