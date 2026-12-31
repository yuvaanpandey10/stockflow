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
    "min-h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10";

  return (
    <div className="space-y-8">
      <header>
        <p className="text-sm font-medium text-indigo-700">SALES MANAGEMENT</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">
          Sales & checkout
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Build a cart, confirm the sale, and let StockFlow update inventory
          automatically.
        </p>
      </header>

      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 sm:flex-row sm:items-center sm:justify-between"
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
          className="sf-invoice-print rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
        >
          <div className="sf-no-print mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <p className="text-sm font-semibold text-slate-900">
                {documentType === "invoice" ? "Invoice ready" : "Receipt ready"}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Print this invoice or save it as a PDF from your browser.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() =>
                  setDocumentType((current) =>
                    current === "invoice" ? "receipt" : "invoice",
                  )
                }
                className="min-h-10 rounded-lg border border-indigo-200 px-3 text-xs font-semibold text-indigo-700"
              >
                Switch to {documentType === "invoice" ? "receipt" : "invoice"}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="min-h-10 rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Print {documentType}
              </button>
              <button
                type="button"
                onClick={() => setSelectedInvoice(null)}
                className="min-h-10 rounded-lg border border-slate-200 px-4 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                Close
              </button>
            </div>
          </div>
          <div className="mx-auto max-w-3xl">
            <div className="flex flex-wrap items-start justify-between gap-6 border-b border-slate-200 pb-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-700">
                  {documentType === "invoice" ? "Invoice" : "Receipt"}
                </p>
                {shopSettings?.logoUrl && (
                  <img
                    src={shopSettings.logoUrl}
                    alt=""
                    className="mb-3 max-h-16 max-w-40 object-contain"
                  />
                )}
                <h2 className="mt-2 text-2xl font-bold text-slate-950">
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
                    <p key={index} className="mt-1 text-sm text-slate-600">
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
                    <p key={index} className="mt-1 text-xs text-slate-500">
                      {line}
                    </p>
                  ))}
              </div>
              <div className="text-left sm:text-right">
                <p className="font-mono text-sm font-semibold text-slate-900">
                  {documentType === "invoice"
                    ? (shopSettings?.invoicePrefix ?? "INV")
                    : "RCT"}
                  -{selectedInvoice.id.slice(0, 8).toUpperCase()}
                </p>
                <p className="mt-2 text-sm text-slate-600">
                  {new Date(selectedInvoice.createdAt).toLocaleString("en-US", {
                    dateStyle: "medium",
                    timeStyle: "short",
                    timeZone: "UTC",
                  })}
                </p>
                <p className="mt-1 text-sm text-slate-600">
                  Issued by {selectedInvoice.createdByFirstName}{" "}
                  {selectedInvoice.createdByLastName}
                </p>
                <p
                  className={
                    selectedInvoice.status === "cancelled"
                      ? "mt-2 inline-block rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700"
                      : "mt-2 inline-block rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700"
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
                  <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-700">
                    <th className="py-3 pr-3">Item</th>
                    <th className="px-3 py-3 text-right">Qty</th>
                    <th className="px-3 py-3 text-right">Unit price</th>
                    <th className="py-3 pl-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {selectedInvoice.items.map((item) => (
                    <tr key={item.id}>
                      <td className="py-3 pr-3">
                        <p className="font-medium text-slate-900">
                          {item.productName}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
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
            <div className="ml-auto mt-5 max-w-xs border-t border-slate-200 pt-4">
              <div className="flex items-center justify-between gap-4 text-sm text-slate-700">
                <span>Subtotal</span>
                <span className="tabular-nums">
                  {money(
                    selectedInvoice.subtotalMinor,
                    selectedInvoice.currencyCode,
                  )}
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between gap-4 text-sm text-slate-700">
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
              <div className="mt-3 flex items-center justify-between gap-4 border-t border-slate-200 pt-3 text-base font-bold text-slate-950">
                <span>Total</span>
                <span className="tabular-nums">
                  {money(
                    selectedInvoice.totalMinor,
                    selectedInvoice.currencyCode,
                  )}
                </span>
              </div>
              <p className="mt-2 text-xs leading-5 text-slate-500">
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
            <p className="mt-10 border-t border-slate-100 pt-4 text-center text-xs text-slate-600">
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
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          {success}
        </p>
      )}

      <section className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(340px,0.75fr)]">
        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold text-slate-950">Choose products</h2>
              <p className="mt-1 text-xs text-slate-500">
                Only active products with available stock can be added.
              </p>
            </div>
            <span className="text-xs text-slate-500">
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
              className="my-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-8 text-center"
            >
              <p className="text-sm font-semibold text-slate-700">
                Loading products
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Getting products available for checkout…
              </p>
            </div>
          ) : products.length === 0 ? (
            <div className="my-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center">
              <p className="text-sm font-semibold text-slate-800">
                No products available yet
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Add products with available stock before starting a sale.
              </p>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="my-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center">
              <p className="text-sm font-semibold text-slate-800">
                No matching products
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Try a different product name or SKU.
              </p>
            </div>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {filteredProducts.map((product) => (
                <article
                  key={product.id}
                  className="flex min-w-0 w-full items-center justify-between gap-3 rounded-xl border border-slate-200 p-4"
                >
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold text-slate-900">
                      {product.name}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      {product.sku ?? "No SKU"} · {product.onHandQuantity}{" "}
                      {product.unit} available
                    </p>
                    <p className="mt-2 text-sm font-semibold text-slate-800">
                      {money(product.sellingPriceMinor, currency)}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={product.onHandQuantity < 1}
                    onClick={() => add(product)}
                    className="min-h-9 shrink-0 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-600"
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
          className="min-w-0 h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-slate-950">Current sale</h2>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
              {cartLines.length} items
            </span>
          </div>
          {cartLines.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              Your cart is empty. Add a product to get started.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-slate-100">
              {cartLines.map((line) => (
                <div key={line.productId} className="py-3">
                  <div className="flex justify-between gap-3">
                    <p className="text-sm font-medium text-slate-800">
                      {line.product.name}
                    </p>
                    <p className="text-sm font-semibold tabular-nums text-slate-900">
                      {money(
                        line.product.sellingPriceMinor * line.quantity,
                        currency,
                      )}
                    </p>
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <p className="text-xs text-slate-500">
                      {money(line.product.sellingPriceMinor, currency)} each
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        aria-label={`Decrease ${line.product.name} quantity`}
                        type="button"
                        onClick={() =>
                          changeQuantity(line.productId, line.quantity - 1)
                        }
                        className="size-7 rounded-md border border-slate-200 text-slate-600"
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
                        className="size-7 rounded-md border border-slate-200 text-slate-600 disabled:opacity-40"
                      >
                        +
                      </button>
                      <button
                        type="button"
                        onClick={() => changeQuantity(line.productId, 0)}
                        className="ml-1 text-xs font-medium text-rose-600"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="mt-4 border-t border-slate-200 pt-4">
            <div className="flex items-center justify-between text-sm text-slate-600">
              <span>Subtotal</span>
              <span className="tabular-nums">
                {money(
                  taxInclusive ? cartBaseMinor - cartTaxMinor : cartBaseMinor,
                  currency,
                )}
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between text-sm text-slate-600">
              <span>Tax ({(taxRateBasisPoints / 100).toFixed(2)}%)</span>
              <span className="tabular-nums">
                {money(cartTaxMinor, currency)}
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between text-sm">
              <span className="font-medium text-slate-600">Total</span>
              <span className="text-xl font-semibold tabular-nums text-slate-950">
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
              className="mt-4 min-h-12 w-full rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-600"
            >
              {checkingOut
                ? "Processing sale…"
                : !shopSettingsReady
                  ? "Loading shop settings…"
                  : "Complete sale"}
            </button>
            <p className="mt-2 text-center text-xs text-slate-600">
              Prices and stock are verified again on the server.
            </p>
          </div>
        </section>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="font-semibold text-slate-950">Recent sales</h2>
          <p className="mt-1 text-xs text-slate-500">
            The latest 100 sales for this shop, including cancelled sales.
          </p>
        </div>
        {loading ? (
          <div
            aria-live="polite"
            aria-busy="true"
            className="px-5 py-10 text-center"
          >
            <p className="text-sm font-semibold text-slate-700">
              Loading sales history
            </p>
            <p className="mt-1 text-xs text-slate-500">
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
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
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
              <tbody className="divide-y divide-slate-100">
                {sales.map((sale) => (
                  <Fragment key={sale.id}>
                    <tr>
                      <td className="px-5 py-4 font-mono text-xs text-slate-600">
                        <button
                          type="button"
                          aria-expanded={expandedSaleId === sale.id}
                          aria-controls={`sale-details-${sale.id}`}
                          onClick={() =>
                            setExpandedSaleId((current) =>
                              current === sale.id ? null : sale.id,
                            )
                          }
                          className="font-semibold text-indigo-700 hover:underline"
                        >
                          #{sale.id.slice(0, 8).toUpperCase()}
                        </button>
                      </td>
                      <td className="px-5 py-4 text-slate-600">
                        {new Date(sale.createdAt).toLocaleString("en-US", {
                          dateStyle: "medium",
                          timeStyle: "short",
                          timeZone: "UTC",
                        })}
                      </td>
                      <td className="px-5 py-4 text-slate-600">
                        {sale.items.reduce(
                          (sum, item) => sum + item.quantity,
                          0,
                        )}{" "}
                        units
                      </td>
                      <td className="px-5 py-4 text-slate-600">
                        {sale.createdByFirstName} {sale.createdByLastName}
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={
                            sale.status === "cancelled"
                              ? "rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600"
                              : "rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700"
                          }
                        >
                          {sale.status === "cancelled"
                            ? "Cancelled"
                            : "Completed"}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right font-semibold tabular-nums text-slate-900">
                        {money(sale.totalMinor, sale.currencyCode)}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="flex flex-wrap justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedInvoice(sale)}
                            className="min-h-9 rounded-lg border border-indigo-200 px-3 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
                          >
                            Invoice
                          </button>
                          {activeOrganization?.role === "owner" &&
                            sale.status === "completed" && (
                              <button
                                type="button"
                                disabled={cancellingSaleId === sale.id}
                                onClick={() => void cancel(sale)}
                                className="min-h-9 rounded-lg border border-rose-200 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50"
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
                        <td colSpan={7} className="bg-slate-50 px-5 py-4">
                          <div className="space-y-2">
                            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                              Sale item breakdown
                            </p>
                            <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
                              {sale.items.map((item) => (
                                <div
                                  key={item.id}
                                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
                                >
                                  <div className="min-w-0">
                                    <p className="font-medium text-slate-800">
                                      {item.productName}
                                    </p>
                                    <p className="mt-1 text-xs text-slate-500">
                                      {item.sku ?? "No SKU"} · {item.quantity}{" "}
                                      {item.unit} ×{" "}
                                      {money(
                                        item.unitPriceMinor,
                                        sale.currencyCode,
                                      )}
                                    </p>
                                  </div>
                                  <p className="font-semibold tabular-nums text-slate-900">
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
        )}
      </section>
    </div>
  );
}
