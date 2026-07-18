import { Express, Router } from "express";

import { authRouter } from "./modules/auth/auth.routes";
import { userRouter } from "./modules/user/user.routes";
import { transactionRouter } from "./modules/transaction/transaction.routes";
import { accountRouter } from "./modules/account";
import { categoryRouter } from "./modules/category";
import { budgetRouter } from "./modules/budget";

import {
  errorMiddleware,
  notFoundMiddleware,
} from "./middlewares/error-middleware";
import { sendSuccess } from "./utils";

/**
 * API route mounts — the single source of truth for which router serves which
 * base path. Consumed both by `registerRoutes` (to wire the app) and by the
 * OpenAPI generator (to introspect each router's schemas). `tag` groups the
 * router's endpoints in the generated spec / Postman collection.
 */
export const API_ROUTES = [
  { path: "/api/auth", router: authRouter, tag: "Auth" },
  { path: "/api/users", router: userRouter, tag: "Users" },
  { path: "/api/transactions", router: transactionRouter, tag: "Transactions" },
  { path: "/api/accounts", router: accountRouter, tag: "Accounts" },
  { path: "/api/categories", router: categoryRouter, tag: "Categories" },
  { path: "/api/budgets", router: budgetRouter, tag: "Budgets" },
] as const satisfies ReadonlyArray<{ path: string; router: Router; tag: string }>;

export const registerRoutes = (app: Express) => {
  app.get("/api/health", (_req, res) => {
    sendSuccess(
      res,
      { status: "ok", uptime: process.uptime(), timestamp: new Date().toISOString() },
      "Server is healthy",
    );
  });

  // API routes
  for (const { path, router } of API_ROUTES) {
    app.use(path, router);
  }

  // 404 handler for undefined routes (BEFORE error handler)
  app.use(notFoundMiddleware);

  // Global error handler (ALWAYS LAST)
  app.use(errorMiddleware);
};
