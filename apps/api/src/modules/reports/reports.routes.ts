import { Router } from "express";
import { requireAuthentication } from "../auth/auth.middleware.js";
import { requireOrganizationMembership } from "../organizations/organization-context.middleware.js";
import {\n  getShopReport,\n  salesReportCsv,\n  salesReportPdf,\n} from "./reports.service.js";

const router: ReturnType<typeof Router> = Router();
router.use(requireAuthentication, requireOrganizationMembership);

function readRange(query: Record<string, unknown>) {
  const startDate = query.startDate;
  const endDate = query.endDate;
  const valid = (value: unknown): value is string =>
    typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(`${value}T00:00:00.000Z`)) &&
    new Date(`${value}T00:00:00.000Z`).toISOString().slice(0, 10) === value;
  if (!valid(startDate) || !valid(endDate) || startDate > endDate) return null;
  const days =
    (Date.parse(`${endDate}T00:00:00.000Z`) -
      Date.parse(`${startDate}T00:00:00.000Z`)) /
    86400000;
  return days <= 366 ? { startDate, endDate } : null;
}

router.get("/", async (req, res, next) => {
  const range = readRange(req.query as Record<string, unknown>);
  if (!range) {
    res.status(400).json({
      success: false,
      message: "Choose a valid date range of up to 367 days.",
    });
    return;
  }
  try {
    const report = await getShopReport(req.activeOrganization!.id, range);
    res.status(200).json({ success: true, report });
  } catch (error) {
    next(error);
  }
});

router.get("/sales.csv", async (req, res, next) => {
  const range = readRange(req.query as Record<string, unknown>);
  if (!range) {
    res.status(400).json({
      success: false,
      message: "Choose a valid date range of up to 367 days.",
    });
    return;
  }
  try {
    const report = await getShopReport(req.activeOrganization!.id, range);
    res
      .status(200)
      .type("text/csv")
      .set(
        "Content-Disposition",
        `attachment; filename="stockflow-sales-${range.startDate}-to-${range.endDate}.csv"`,
      )
      .send(salesReportCsv(report.sales));
  } catch (error) {
    next(error);
  }
});

router.get("/sales.pdf", async (req, res, next) => {
  const range = readRange(req.query as Record<string, unknown>);
  if (!range) {
    res.status(400).json({
      success: false,
      message: "Choose a valid date range of up to 367 days.",
    });
    return;
  }
  try {
    const report = await getShopReport(req.activeOrganization!.id, range);
    const pdf = salesReportPdf(report);
    res
      .status(200)
      .type("application/pdf")
      .set(
        "Content-Disposition",
        `attachment; filename="stockflow-report-${range.startDate}-to-${range.endDate}.pdf"`,
      )
      .send(pdf);
  } catch (error) {
    next(error);
  }
});

export default router;
