import { Router } from "express";
import {
  getHealth,
  getReadiness,
} from "../controllers/health.controller.js";

const healthRouter: ReturnType<typeof Router> = Router();

healthRouter.get("/ready", getReadiness);
healthRouter.get("/", getHealth);

export default healthRouter;
