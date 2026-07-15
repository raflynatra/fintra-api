import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Express } from "express";
import swaggerUi from "swagger-ui-express";
import { logInfo, logWarn } from "@/configs/logger";

const OPENAPI_FILE = resolve(process.cwd(), "openapi.json");
const DOCS_PATH = "/api/docs";
const SPEC_PATH = "/api/docs.json";

/**
 * Mount interactive API docs (Swagger UI) at `/api/docs` and the raw spec at
 * `/api/docs.json`, served from the generated `openapi.json`.
 *
 * The spec is a build artifact produced by `npm run openapi`. If it hasn't been
 * generated yet, docs are skipped with a warning rather than crashing the app.
 */
export function mountApiDocs(app: Express): void {
  if (!existsSync(OPENAPI_FILE)) {
    logWarn(
      `OpenAPI spec not found at ${OPENAPI_FILE}; skipping ${DOCS_PATH}. Run "npm run openapi" to generate it.`,
    );
    return;
  }

  const spec = JSON.parse(readFileSync(OPENAPI_FILE, "utf-8"));

  app.get(SPEC_PATH, (_req, res) => {
    res.json(spec);
  });

  app.use(DOCS_PATH, swaggerUi.serve, swaggerUi.setup(spec));

  logInfo(`API docs available at ${DOCS_PATH}`);
}
