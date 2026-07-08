export { HttpStatus, HttpStatusCode } from "./http-status";
export { ErrorCode, ErrorCodeType } from "./error-codes";

export const PORT = process.env.API_PORT || "3000";
export const COOKIE_SECURE = process.env.NODE_ENV === "production";

/**
 * Read a required environment variable, throwing at module load if it is
 * missing or empty. This guarantees JWT secrets are never an empty string —
 * an empty signing key would let anyone forge a valid token (OWASP A07).
 */
function requireEnv(key: string): string {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

export const JWT_SECRET = requireEnv("JWT_SECRET_KEY");
export const JWT_REFRESH_SECRET = requireEnv("JWT_REFRESH_SECRET_KEY");

export const JWT_ACCESS_EXPIRY = Number(process.env.JWT_ACCESS_EXPIRY) || 900;
export const JWT_REFRESH_EXPIRY =
  Number(process.env.JWT_REFRESH_EXPIRY) || 604800;
export const JWT_REFRESH_EXPIRY_MS =
  (Number(process.env.JWT_REFRESH_EXPIRY) || 604800) * 1000;

// Optional: Google OAuth login only works when this is configured. Empty when
// unset — the /api/auth/google endpoint rejects requests until it's provided.
export const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID ?? "";

export const RATE_LIMIT = {
  LOGIN: {
    WINDOW_MS: 15 * 60 * 1000, // 15 minutes
    MAX_ATTEMPTS: 5,
  },
  REGISTER: {
    WINDOW_MS: 60 * 60 * 1000, // 1 hour
    MAX_ATTEMPTS: 3,
  },
  REFRESH: {
    WINDOW_MS: 15 * 60 * 1000, // 15 minutes
    MAX_ATTEMPTS: 100,
  },
  OAUTH: {
    WINDOW_MS: 15 * 60 * 1000, // 15 minutes
    MAX_ATTEMPTS: 10,
  },
};

export const CORS_OPTIONS = {
  origin: process.env.ALLOWED_ORIGINS?.split(",") || [
    "http://localhost:3000", // React/Next.js default
    "http://localhost:5173", // Vite default
  ],
  credentials: true,
  optionsSuccessStatus: 200,
  methods: ["GET", "POST", "PUT", "DELETE", "PATCH"],
  allowedHeaders: ["Content-Type", "Authorization"],
};

/**
 * Shared cookie options for the HttpOnly refresh token cookie.
 *
 * - httpOnly  → JS cannot read it (XSS protection)
 * - secure    → HTTPS only in production
 * - sameSite  → "strict" blocks cross-site requests (CSRF protection)
 * - maxAge    → matches the DB token expiry (7 days)
 */
export const REFRESH_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: COOKIE_SECURE,
  sameSite: "strict" as const,
  maxAge: JWT_REFRESH_EXPIRY_MS,
};

export const PAGINATION = {
  DEFAULT_PAGE: 1,
  DEFAULT_LIMIT: 10,
  MAX_LIMIT: 100,
};

export const APP = {
  NAME: "Fintra API",
  VERSION: "1.0.0",
  DESCRIPTION: "Personal Finance Tracker API",
};
