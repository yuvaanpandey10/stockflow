import { Router } from "express";
import { getHealth } from "../controllers/health.controller.js";

const healthRouter: ReturnType<typeof Router> = Router();

healthRouter.get("/", getHealth);

export default healthRouter;
