import { describe, expect, it } from "vitest";
import { salesReportCsv, salesReportPdf } from "./reports.service.js";

const sale = {
  id: "sale-1",
  createdAt: new Date("2026-12-22T10:00:00.000Z"),
  currencyCode: "NPR",
  totalMinor: 1200,
  firstName: "Shop",
  lastName: "Owner",
};

describe("sales report CSV", () => {
  it.each([
    "=1+1",
    "+1+1",
    "-1+1",
    "@SUM(A1:A2)",
    "\t=1+1",
    "\r=1+1",
    "  =1+1",
  ])("neutralizes spreadsheet formulas beginning with %s", (untrustedName) => {
    const csv = salesReportCsv([{ ...sale, firstName: untrustedName }]);

    expect(csv).toContain(`"'${untrustedName} Owner"`);
  });

  it("preserves CSV quoting and neutralizes formulas", () => {
    const csv = salesReportCsv([
      { ...sale, firstName: "=1+1", lastName: 'Owner "A"' },
    ]);

    expect(csv).toContain(`"'=1+1 Owner ""A"""`);
  });
});

describe("sales report PDF", () => {
  it("returns a PDF document containing the selected report period", () => {
    const pdf = salesReportPdf({
      range: { startDate: "2026-12-01", endDate: "2026-12-22" },
      summary: { salesMinor: 1200, saleCount: 1, averageSaleMinor: 1200 },
      dailySales: [{ date: "2026-12-22", totalMinor: 1200, saleCount: 1 }],
      lowStockProducts: [],
      sales: [sale],
    });
    expect(pdf.subarray(0, 8).toString("ascii")).toBe("%PDF-1.4");
    expect(pdf.toString("ascii")).toContain("2026-12-01 to 2026-12-22");
    expect(pdf.toString("ascii")).toContain("xref");
  });
});
