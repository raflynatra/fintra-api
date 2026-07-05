import { Pool } from "pg";
import { logInfo, logError, logWarn } from "./logger";

const DATABASE_URL = process.env.DATABASE_URL;

const NODE_ENV = process.env.NODE_ENV || "development";

const sslRejectUnauthorized = process.env.DB_SSL_REJECT_UNAUTHORIZED !== "false";

if (NODE_ENV === "production" && !sslRejectUnauthorized) {
  logWarn("DB_SSL_REJECT_UNAUTHORIZED is disabled — SSL certificate validation is off");
}

export const pool = new Pool({
  connectionString: DATABASE_URL,
  ssl:
    NODE_ENV === "production"
      ? { rejectUnauthorized: sslRejectUnauthorized }
      : false,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

pool.on("error", (err) => {
  logError("Unexpected error on idle database client", err);
});

pool.on("connect", () => {
  if (NODE_ENV === "development") {
    logInfo("Database connection established");
  }
});

pool.on("remove", () => {
  if (NODE_ENV === "development") {
    logInfo("Database connection removed from pool");
  }
});

/**
 * Test database connection
 *
 * Use this to verify the database is accessible before starting the server
 * @returns Promise that resolves if connection is successful
 * @throws Error if connection fails
 */
export async function testConnection(): Promise<void> {
  try {
    const client = await pool.connect();
    await client.query("SELECT NOW()");
    client.release();
    logInfo("Database connection test successful");
  } catch (error) {
    logError("Database connection test failed", error);
    throw error;
  }
}

/**
 * Close all database connections
 *
 * Call this when shutting down the application gracefully
 * Ensures all database connections are properly closed
 */
export async function closeConnection(): Promise<void> {
  try {
    await pool.end();
    logInfo("All database connections closed");
  } catch (error) {
    logError("Error closing database connections", error);
    throw error;
  }
}

export default pool;
