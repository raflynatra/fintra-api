import { Router } from "express";
import { AuthController } from "./auth.controller";
import { validate } from "@/middlewares/validate-middleware";
import {
  registerValidation,
  loginValidation,
  refreshValidation,
  logoutValidation,
  changePasswordValidation,
  googleLoginValidation,
} from "./auth.validation";
import {
  authenticate,
  loginRateLimiter,
  refreshRateLimiter,
  registerRateLimiter,
  googleLoginRateLimiter,
} from "@/middlewares/auth-middleware";

const router = Router();

const authController = new AuthController();

router.post(
  "/register",
  registerRateLimiter,
  validate(registerValidation),
  authController.register,
);

router.post(
  "/login",
  loginRateLimiter,
  validate(loginValidation),
  authController.login,
);

router.post(
  "/google",
  googleLoginRateLimiter,
  validate(googleLoginValidation),
  authController.googleLogin,
);

router.post(
  "/refresh",
  refreshRateLimiter,
  validate(refreshValidation),
  authController.refresh,
);

router.post(
  "/logout",
  authenticate,
  validate(logoutValidation),
  authController.logout,
);

router.patch(
  "/password",
  authenticate,
  validate(changePasswordValidation),
  authController.changePassword,
);

export { router as authRouter };
