import express, { Express } from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { CORS_OPTIONS } from "./constants";
import { conditionalRequestLogger } from "./middlewares/request-logger-middleware";
import { mountApiDocs } from "./middlewares/docs-middleware";
import { registerRoutes } from "./register-routes";
import { logInfo } from "./configs/logger";

/**
 * Create and configure Express application
 *
 * This function sets up the entire Express app with all middleware and routes.
 * Using a factory function makes testing easier (we can create multiple instances).
 *
 * @returns Configured Express application
 */
export function createApp(): Express {
  const app = express();
  logInfo("Initializing Express application");

  app.use(conditionalRequestLogger);

  // Swagger UI serves inline scripts/styles that helmet's default CSP blocks,
  // so mount the docs before helmet. The docs UI is static (no secrets).
  mountApiDocs(app);

  // JSON-only API: rely on helmet's secure defaults (incl. its default CSP)
  // rather than script/style CSP directives meant for HTML-serving apps.
  app.use(
    helmet({
      hsts: {
        maxAge: 31536000, // 1 year in seconds
        includeSubDomains: true,
        preload: true,
      },
    }),
  );
  const BODY_PARSER_LIMIT = "10mb";
  app.use(cors(CORS_OPTIONS));
  app.use(express.json({ limit: BODY_PARSER_LIMIT }));
  app.use(express.urlencoded({ extended: true, limit: BODY_PARSER_LIMIT }));
  app.use(cookieParser());

  if (process.env.NODE_ENV === "production") {
    app.set("trust proxy", 1);
    logInfo("Trust proxy enabled for production");
  }

  registerRoutes(app);

  logInfo("Express application configured successfully", {
    environment: process.env.NODE_ENV || "development",
    cors: CORS_OPTIONS.origin,
  });

  return app;
}

export default createApp;
