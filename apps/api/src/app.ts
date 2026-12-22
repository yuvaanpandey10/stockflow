import cors from "cors";
import express, { type Express } from "express";
import helmet from "helmet";
import { env } from "./config/env.js";
import { errorHandler } from "./middleware/error.middleware.js";
import { notFoundHandler } from "./middleware/not-found.middleware.js";
import authRouter from "./modules/auth/auth.routes.js";
import organizationRouter from "./modules/organizations/organization.routes.js";
import productRouter from "./modules/products/product.routes.js";
import inventoryRouter from "./modules/products/inventory.routes.js";
import healthRouter from "./routes/health.routes.js";

const app: Express = express();

app.use(helmet());

app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
  }),
);

app.use(express.json({ limit: "1mb" }));

app.use("/api/health", healthRouter);
app.use("/api/v1/auth", authRouter);
app.use("/api/v1/organizations", organizationRouter);
app.use("/api/v1/products", productRouter);
app.use("/api/v1/products", inventoryRouter);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
