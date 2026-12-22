import { describe, expect, it } from "vitest";
import { salesReportCsv } from "./reports.service.js";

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
  ])(
    "neutralizes spreadsheet formulas beginning with %s",
    (untrustedName) => {
      const csv = salesReportCsv([{ ...sale, firstName: untrustedName }]);

      expect(csv).toContain(`"'${untrustedName} Owner"`);
    },
  );

  it("preserves CSV quoting while neutralizing formula-like staff names", () => {
    const csv = salesReportCsv([
      { ...sale, firstName: "=1+1", lastName: 'Owner "A"' },
    ]);

    expect(csv).toContain(`"'=1+1 Owner ""A"""`);
  });
});
