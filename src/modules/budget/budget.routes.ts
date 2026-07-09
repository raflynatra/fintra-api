import { Router } from "express";
import { BudgetController } from "./budget.controller";
import { authenticate } from "@/middlewares/auth-middleware";
import { validate } from "@/middlewares/validate-middleware";
import {
  createBudgetSchema,
  updateBudgetSchema,
  getBudgetSchema,
  deleteBudgetSchema,
  listBudgetsSchema,
} from "./budget.validation";

const router = Router();
const budgetController = new BudgetController();

// Progress (all budgets) must be registered before /:id to avoid param conflicts
router.get(
  "/progress",
  authenticate,
  validate(listBudgetsSchema),
  budgetController.getAllProgress,
);

router.get(
  "/",
  authenticate,
  validate(listBudgetsSchema),
  budgetController.getAll,
);

router.post(
  "/",
  authenticate,
  validate(createBudgetSchema),
  budgetController.create,
);

router.get(
  "/:id/progress",
  authenticate,
  validate(getBudgetSchema),
  budgetController.getProgress,
);

router.get(
  "/:id",
  authenticate,
  validate(getBudgetSchema),
  budgetController.get,
);

router.put(
  "/:id",
  authenticate,
  validate(updateBudgetSchema),
  budgetController.update,
);

router.delete(
  "/:id",
  authenticate,
  validate(deleteBudgetSchema),
  budgetController.delete,
);

export { router as budgetRouter };
