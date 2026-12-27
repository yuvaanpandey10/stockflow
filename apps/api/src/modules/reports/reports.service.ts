import { and, asc, count, desc, eq, gte, lt, sql } from "drizzle-orm";
import { db } from "../../db/client.js";
import { products } from "../../db/schema/products.js";
import { sales } from "../../db/schema/sales.js";
import { stockMovements } from "../../db/schema/stock-movements.js";
import { users } from "../../db/schema/users.js";

export type ReportRange = { startDate: string; endDate: string };

const completedSaleCondition = sql<boolean>`not exists (
  select 1
  from ${stockMovements}
  where ${stockMovements.organizationId} = ${sales.organizationId}
    and ${stockMovements.sourceType} = 'sale'
    and ${stockMovements.sourceId} = ${sales.id}
    and ${stockMovements.type} = 'sale_reversal'
)`;

function dateRange({ startDate, endDate }: ReportRange) {
  const start = new Date(`${startDate}T00:00:00.000Z`);
  const endExclusive = new Date(
    new Date(`${endDate}T00:00:00.000Z`).getTime() + 86400000,
  );
  return { start, endExclusive };
}

export async function getShopReport(
  organizationId: string,
  range: ReportRange,
) {
  const { start, endExclusive } = dateRange(range);
  const conditions = and(
    eq(sales.organizationId, organizationId),
    completedSaleCondition,
    gte(sales.createdAt, start),
    lt(sales.createdAt, endExclusive),
  );

  const [summaryRows, dailyRows, lowStockProducts, rows] = await Promise.all([
    db
      .select({
        salesMinor: sql<number>`coalesce(sum(${sales.totalMinor}), 0)::bigint`,
        saleCount: count(),
      })
      .from(sales)
      .where(conditions),
    db
      .select({
        date: sql<string>`to_char(date_trunc('day', ${sales.createdAt} at time zone 'UTC'), 'YYYY-MM-DD')`,
        totalMinor: sql<number>`sum(${sales.totalMinor})::bigint`,
        saleCount: count(),
      })
      .from(sales)
      .where(conditions)
      .groupBy(sql`date_trunc('day', ${sales.createdAt} at time zone 'UTC')`)
      .orderBy(sql`date_trunc('day', ${sales.createdAt} at time zone 'UTC')`),
    db
      .select({
        id: products.id,
        name: products.name,
        sku: products.sku,
        onHandQuantity: products.onHandQuantity,
        reorderLevel: products.reorderLevel,
        unit: products.unit,
      })
      .from(products)
      .where(
        and(
          eq(products.organizationId, organizationId),
          eq(products.isActive, true),
          sql`${products.onHandQuantity} <= ${products.reorderLevel}`,
        ),
      )
      .orderBy(asc(products.onHandQuantity), asc(products.name))
      .limit(100),
    db
      .select({
        id: sales.id,
        createdAt: sales.createdAt,
        currencyCode: sales.currencyCode,
        totalMinor: sales.totalMinor,
        firstName: users.firstName,
        lastName: users.lastName,
      })
      .from(sales)
      .innerJoin(users, eq(sales.createdByUserId, users.id))
      .where(conditions)
      .orderBy(desc(sales.createdAt), desc(sales.id)),
  ]);

  const [summary] = summaryRows;

  return {
    range,
    summary: {
      salesMinor: Number(summary?.salesMinor ?? 0),
      saleCount: Number(summary?.saleCount ?? 0),
      averageSaleMinor: summary?.saleCount
        ? Math.round(Number(summary.salesMinor) / Number(summary.saleCount))
        : 0,
    },
    dailySales: dailyRows.map((row) => ({
      date: row.date,
      totalMinor: Number(row.totalMinor),
      saleCount: Number(row.saleCount),
    })),
    lowStockProducts,
    sales: rows,
  };
}

function csvCell(value: string | number | Date | null) {
  let text = value instanceof Date ? value.toISOString() : String(value ?? "");
  if (/^(?:[=+\-@]|\s+[=+\-@]|[\t\r])/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

export function salesReportCsv(
  rows: Awaited<ReturnType<typeof getShopReport>>["sales"],
) {
  const header = [
    "Sale ID",
    "Date (UTC)",
    "Staff",
    "Currency",
    "Total (minor units)",
  ];
  const lines = rows.map((sale) =>
    [
      sale.id,
      sale.createdAt,
      `${sale.firstName} ${sale.lastName}`,
      sale.currencyCode,
      sale.totalMinor,
    ]
      .map(csvCell)
      .join(","),
  );
  return [header.map(csvCell).join(","), ...lines].join("\r\n");
}

function pdfText(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[^\x20-\x7E]/g, "?")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

/** Build a dependency-free PDF snapshot of the selected report. */
export function salesReportPdf(
  report: Awaited<ReturnType<typeof getShopReport>>,
) {
  const lines = [
    "STOCKFLOW - SALES & INVENTORY REPORT",
    `Period: ${report.range.startDate} to ${report.range.endDate} (UTC)`,
    "",
    `Sales total: ${report.summary.salesMinor} minor units`,
    `Completed sales: ${report.summary.saleCount}`,
    `Average sale: ${report.summary.averageSaleMinor} minor units`,
    "",
    "DAILY SALES",
    ...(report.dailySales.length
      ? report.dailySales.map(
          (day) =>
            `${day.date} | ${day.saleCount} sales | ${day.totalMinor} minor units`,
        )
      : ["No sales in this date range."]),
    "",
    "LOW-STOCK PRODUCTS",
    ...(report.lowStockProducts.length
      ? report.lowStockProducts.map(
          (product) =>
            `${product.name} | SKU: ${product.sku ?? "N/A"} | ${product.onHandQuantity} / ${product.reorderLevel} ${product.unit}`,
        )
      : ["No products are below their reorder level."]),
    "",
    "SALES DETAILS",
    "Sale ID | Date (UTC) | Staff | Currency | Total (minor units)",
    ...report.sales.map(
      (sale) =>
        `${sale.id} | ${sale.createdAt.toISOString()} | ${sale.firstName} ${sale.lastName} | ${sale.currencyCode} | ${sale.totalMinor}`,
    ),
  ];
  const pages: string[][] = [];
  for (let i = 0; i < lines.length; i += 48) {
    pages.push(lines.slice(i, i + 48));
  }
  if (!pages.length) pages.push(["No report data."]);

  const objects: string[] = [];
  const pageIds: number[] = [];
  objects[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>";
  pages.forEach((page, index) => {
    const pageId = 4 + index * 2;
    const contentId = pageId + 1;
    pageIds.push(pageId);
    const commands = [
      "BT",
      "/F1 9 Tf",
      "48 790 Td",
      "12 TL",
      ...page.flatMap((line, lineIndex) => [
        ...(lineIndex ? ["T*"] : []),
        `(${pdfText(line).slice(0, 115)}) Tj`,
      ]),
      "ET",
    ].join("\n");
    objects[pageId] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentId} 0 R >>`;
    objects[contentId] =
      `<< /Length ${Buffer.byteLength(commands, "ascii")} >>\nstream\n${commands}\nendstream`;
  });
  objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objects[2] =
    `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`;

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (let id = 1; id < objects.length; id++) {
    offsets[id] = Buffer.byteLength(pdf, "ascii");
    pdf += `${id} 0 obj\n${objects[id]}\nendobj\n`;
  }
  const xrefOffset = Buffer.byteLength(pdf, "ascii");
  pdf += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let id = 1; id < objects.length; id++) {
    pdf += `${String(offsets[id]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return Buffer.from(pdf, "ascii");
}
