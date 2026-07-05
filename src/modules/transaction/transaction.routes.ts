import { Router } from "express";
import { TransactionController } from "./transaction.controller";
import { authenticate } from "@/middlewares/auth-middleware";
import { validate } from "@/middlewares/validate-middleware";
import {
  createTransactionSchema,
  updateTransactionSchema,
  getTransactionSchema,
  deleteTransactionSchema,
  listTransactionsSchema,
  dateRangeSummarySchema,
  monthlyTrendSchema,
} from "./transaction.validation";

const router = Router();
const transactionController = new TransactionController();

// Analytics routes must be registered before /:id to avoid param conflicts
router.get("/summary", authenticate, transactionController.getSummary);

router.get(
  "/summary/date-range",
  authenticate,
  validate(dateRangeSummarySchema),
  transactionController.getSummaryByDateRange,
);

router.get(
  "/summary/categories",
  authenticate,
  transactionController.getCategorySummary,
);

router.get(
  "/trend/monthly",
  authenticate,
  validate(monthlyTrendSchema),
  transactionController.getMonthlyTrend,
);

router.get("/categories", authenticate, transactionController.getCategories);

// CRUD routes
router.get(
  "/",
  authenticate,
  validate(listTransactionsSchema),
  transactionController.getAll,
);

router.post(
  "/",
  authenticate,
  validate(createTransactionSchema),
  transactionController.create,
);

router.get(
  "/:id",
  authenticate,
  validate(getTransactionSchema),
  transactionController.get,
);

router.put(
  "/:id",
  authenticate,
  validate(updateTransactionSchema),
  transactionController.update,
);

router.delete(
  "/:id",
  authenticate,
  validate(deleteTransactionSchema),
  transactionController.delete,
);

export { router as transactionRouter };
