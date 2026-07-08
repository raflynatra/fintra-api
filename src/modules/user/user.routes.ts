import { Router } from "express";
import { UserController } from "./user.controller";
import { authenticate } from "@/middlewares/auth-middleware";
import { validate } from "@/middlewares/validate-middleware";
import { updateMeSchema } from "./user.validation";

const router = Router();
const userController = new UserController();

// All routes are scoped to the authenticated user (req.user.id) — no :id param,
// so one user can never read or modify another user's account.
router.get("/me", authenticate, userController.getMe);

router.put(
  "/me",
  authenticate,
  validate(updateMeSchema),
  userController.updateMe,
);

router.delete("/me", authenticate, userController.deleteMe);

export const userRouter = router;
