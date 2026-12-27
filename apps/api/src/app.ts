import cors from "cors";
import express, { type Express } from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import { env } from "./config/env.js";
import { errorHandler } from "./middleware/error.middleware.js";
import { requestContextMiddleware } from "./middleware/request-context.middleware.js";
import { requireTrustedOriginForMutations } from "./middleware/trusted-origin.middleware.js";
import { notFoundHandler } from "./middleware/not-found.middleware.js";
import authRouter from "./modules/auth/auth.routes.js";
import profileRouter from "./modules/profile/profile.routes.js";
import organizationSettingsRouter from "./modules/organizations/organization-settings.routes.js";
import categoryRouter from "./modules/categories/category.routes.js";
import dashboardRouter from "./modules/dashboard/dashboard.routes.js";
import organizationRouter from "./modules/organizations/organization.routes.js";
import productRouter from "./modules/products/product.routes.js";
import salesRouter from "./modules/sales/sales.routes.js";
import reportsRouter from "./modules/reports/reports.routes.js";
import healthRouter from "./routes/health.routes.js";

const app: Express = express();

// Render terminates TLS at one trusted reverse-proxy hop in production. Do not
// trust forwarded client IP headers in local development or tests.
app.set("trust proxy", env.NODE_ENV === "production" ? 1 : false);

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many requests. Try again later.",
  },
});

app.use(requestContextMiddleware);
app.use(helmet());
app.use(cors({ origin: env.CLIENT_URL, credentials: true }));
app.use(express.json({ limit: "1mb" }));
app.use("/api/health", healthRouter);
app.use("/api/v1", apiLimiter, requireTrustedOriginForMutations);
app.use("/api/v1/auth", authRouter);
app.use("/api/v1/profile", profileRouter);
app.use("/api/v1/organizations/current", organizationSettingsRouter);
app.use("/api/v1/organizations", organizationRouter);
app.use("/api/v1/categories", categoryRouter);
app.use("/api/v1/products", productRouter);
app.use("/api/v1/sales", salesRouter);
app.use("/api/v1/dashboard", dashboardRouter);
app.use("/api/v1/reports", reportsRouter);
app.use(notFoundHandler);
app.use(errorHandler);
export default app;
