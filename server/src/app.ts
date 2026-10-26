import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import { pinoHttp } from "pino-http";
import { env } from "./config/env.js";
import { logger } from "./utils/logger.js";
import { requestId } from "./middleware/requestId.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import swaggerUi from "swagger-ui-express";
import { openapi } from "./docs/openapi.js";
import { placesRouter } from "./modules/places/places.routes.js";
import { guidesRouter } from "./modules/guides/guides.routes.js";
import { authenticate } from "./middleware/auth.js";
import { originCheck } from "./middleware/originCheck.js";
import { createAuthRouter } from "./modules/auth/auth.routes.js";
import { createAdminRouter } from "./modules/admin/admin.routes.js";
import { createProviderRouter, publicListingsRouter } from "./modules/listings/listings.routes.js";
import { createEnquiriesRouter, createProviderEnquiriesRouter } from "./modules/enquiries/enquiries.routes.js";
import { createNotificationsRouter } from "./modules/notifications/notifications.routes.js";
import { createFavoritesRouter, createPlannerRouter, createTripsRouter } from "./modules/trip-planner/trips.routes.js";
import { featuresRouter } from "./modules/health/features.routes.js";
import { healthRouter } from "./modules/health/health.routes.js";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use(requestId);
  app.use(pinoHttp({ logger, genReqId: (req) => (req as express.Request).id }));
  // Swagger UI uses inline scripts, so it is mounted before Helmet's strict CSP.
  // NEEDS_CONFIRMATION: disable /docs in production?
  app.get("/api/v1/docs.json", (_req, res) => res.json(openapi));
  app.use("/api/v1/docs", swaggerUi.serve, swaggerUi.setup(openapi));
  app.use(helmet());
  // Strict allowlist: only the configured frontend origin.
  app.use(cors({ origin: [env.FRONTEND_URL], credentials: true }));
  app.use(express.json({ limit: "100kb" }));
  app.use(cookieParser());

  app.use("/api/v1", originCheck, authenticate);
  app.use("/api/v1", healthRouter);
  app.use("/api/v1", featuresRouter);
  app.use("/api/v1/auth", createAuthRouter());
  app.use("/api/v1", publicListingsRouter);
  app.use("/api/v1", createEnquiriesRouter());
  app.use("/api/v1/notifications", createNotificationsRouter());
  app.use("/api/v1", createPlannerRouter());
  app.use("/api/v1/trips", createTripsRouter());
  app.use("/api/v1/favorites", createFavoritesRouter());
  app.use("/api/v1/provider", createProviderRouter(), createProviderEnquiriesRouter());
  app.use("/api/v1/admin", createAdminRouter());
  app.use("/api/v1", placesRouter);
  app.use("/api/v1", guidesRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
