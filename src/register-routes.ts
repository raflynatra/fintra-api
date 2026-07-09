import { Express } from "express";

import { authRouter } from "./modules/auth/auth.routes";
import { userRouter } from "./modules/user/user.routes";
import { transactionRouter } from "./modules/transaction/transaction.routes";
import { categoryRouter } from "./modules/category";
import { budgetRouter } from "./modules/budget";

import {
  errorMiddleware,
  notFoundMiddleware,
} from "./middlewares/error-middleware";
import { sendSuccess } from "./utils";

export const registerRoutes = (app: Express) => {
  app.get("/api/health", (_req, res) => {
    sendSuccess(
      res,
      { status: "ok", uptime: process.uptime(), timestamp: new Date().toISOString() },
      "Server is healthy",
    );
  });

  // API routes
  app.use("/api/auth", authRouter);
  app.use("/api/users", userRouter);
  app.use("/api/transactions", transactionRouter);
  app.use("/api/categories", categoryRouter);
  app.use("/api/budgets", budgetRouter);

  // 404 handler for undefined routes (BEFORE error handler)
  app.use(notFoundMiddleware);

  // Global error handler (ALWAYS LAST)
  app.use(errorMiddleware);
};
