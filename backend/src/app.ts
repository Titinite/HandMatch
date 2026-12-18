import cookieParser from "cookie-parser";
import express from "express";
import helmet from "helmet";

import { config } from "./config/env.js";
import { createCors } from "./middlewares/cors.js";
import { createCrossSiteGuard } from "./middlewares/cross-site.js";
import { errorHandler, notFoundHandler } from "./middlewares/error-handler.js";
import type { RateLimitRules } from "./middlewares/rate-limit.js";
import { createRateLimits } from "./middlewares/rate-limit.js";
import { requestLogger } from "./middlewares/request-logger.js";
import { apiRouter } from "./routes/index.js";

export interface AppOptions {
  /** Remplace les limites par défaut (utile aux tests). */
  rateLimits?: Partial<RateLimitRules>;
  /** Remplace les origines CORS de la configuration (utile aux tests). */
  corsOrigins?: readonly string[];
}

/** Construit l'application Express (sans l'écouter) pour pouvoir la tester. */
export function createApp(options: AppOptions = {}): express.Express {
  const app = express();
  const limits = createRateLimits(options.rateLimits);

  app.disable("x-powered-by");
  app.set("trust proxy", config.TRUST_PROXY_HOPS);

  app.use(helmet());
  app.use(createCors(options.corsOrigins ?? config.CORS_ORIGINS));
  app.use(requestLogger);
  app.use("/api/v1", createCrossSiteGuard(options.corsOrigins ?? config.CORS_ORIGINS));
  app.use("/api/v1", limits.global);
  app.use(express.json({ limit: "100kb" }));
  app.use(cookieParser());

  app.use("/api/v1/auth/login", limits.login);
  app.use("/api/v1/auth/register", limits.register);
  app.use("/api/v1/clubs/register", limits.register);
  app.use("/api/v1/profiles/register", limits.register);
  app.use("/api/v1", apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
