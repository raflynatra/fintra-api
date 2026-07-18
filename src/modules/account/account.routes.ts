import { Router } from "express";
import { AccountController } from "./account.controller";
import { authenticate } from "@/middlewares/auth-middleware";
import { validate } from "@/middlewares/validate-middleware";
import {
  createAccountSchema,
  updateAccountSchema,
  getAccountSchema,
  deleteAccountSchema,
  listAccountsSchema,
} from "./account.validation";

const router = Router();
const accountController = new AccountController();

router.get(
  "/",
  authenticate,
  validate(listAccountsSchema),
  accountController.getAll,
);
router.post(
  "/",
  authenticate,
  validate(createAccountSchema),
  accountController.create,
);
router.get("/:id", authenticate, validate(getAccountSchema), accountController.get);
router.put(
  "/:id",
  authenticate,
  validate(updateAccountSchema),
  accountController.update,
);
router.delete(
  "/:id",
  authenticate,
  validate(deleteAccountSchema),
  accountController.delete,
);

export { router as accountRouter };
