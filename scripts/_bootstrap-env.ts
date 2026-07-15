import "dotenv/config";

/**
 * The OpenAPI generator only introspects route schemas — it never opens a DB
 * connection or verifies a real JWT. The app's constants fail-fast when JWT
 * secrets are missing (OWASP A07), so provide harmless placeholders when a
 * `.env` isn't present (e.g. in CI). Real values from `.env` always win.
 */
const PLACEHOLDER_SECRET = "openapi-generator-placeholder-not-a-real-secret";

process.env.JWT_SECRET_KEY ||= PLACEHOLDER_SECRET;
process.env.JWT_REFRESH_SECRET_KEY ||= PLACEHOLDER_SECRET;
process.env.NODE_ENV ||= "development";
