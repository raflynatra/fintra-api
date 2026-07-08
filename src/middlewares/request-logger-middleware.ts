import { Request, Response, NextFunction } from "express";
import { logHttp } from "@/configs";

/**
 * HTTP request logging middleware
 * Logs all incoming requests with relevant information
 */
export const requestLogger = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const startTime = Date.now();

  // Log once, when the response finishes, with the final status and duration.
  res.on("finish", () => {
    const duration = Date.now() - startTime;

    logHttp(`${req.method} ${req.path} ${res.statusCode} - ${duration}ms`, {
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      duration,
      ip: req.ip,
      userId: req.user?.id,
    });
  });

  next();
};

const SKIP_LOG_PATHS = ["/api/health", "/favicon.ico"];

/**
 * Skip logging for specific paths (e.g., health checks)
 */
export const shouldSkipLogging = (req: Request): boolean => {
  return SKIP_LOG_PATHS.includes(req.path);
};

/**
 * Conditional request logger that skips certain paths
 */
export const conditionalRequestLogger = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  if (shouldSkipLogging(req)) {
    return next();
  }
  return requestLogger(req, res, next);
};
