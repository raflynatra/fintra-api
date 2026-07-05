import { logError } from "./logger";

const REQUIRED_ENV_VARS = [
  "JWT_SECRET_KEY",
  "JWT_REFRESH_SECRET_KEY",
  "DATABASE_URL",
] as const;

export function validateEnvironment(): void {
  const missingVars = REQUIRED_ENV_VARS.filter(
    (key) => !process.env[key],
  );

  if (missingVars.length > 0) {
    const message = `Missing required environment variables: ${missingVars.join(", ")}`;
    logError(message);
    throw new Error(message);
  }
}
