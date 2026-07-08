import { Request, Response } from "express";
import { AuthService } from "./auth.service";
import { logWarn } from "@/configs";
import { asyncHandler, sendSuccess, sendNoContent } from "@/utils";
import {
  RegisterBody,
  LoginBody,
  ChangePasswordBody,
  GoogleLoginBody,
} from "./auth.validation";
import { REFRESH_TOKEN_COOKIE } from "./auth.types";
import { REFRESH_COOKIE_OPTIONS } from "@/constants";

/**
 * Auth Controller Class
 * Handles all HTTP requests for authentication
 */
export class AuthController {
  private authService: AuthService;

  constructor() {
    this.authService = new AuthService();
  }

  /**
   * Handle user registration
   *
   * Endpoint: POST /api/auth/register
   * Body: { email, name, password }
   * Response: 201 Created with user data and token
   */
  register = asyncHandler(async (req: Request, res: Response) => {
    const registrationData = req.body as RegisterBody;

    await this.authService.register(registrationData);

    return sendNoContent(res);
  });

  /**
   * Handle user login
   *
   * Endpoint: POST /api/auth/login
   * Body: { email, password }
   * Response: 200 OK with user data and token
   */
  login = asyncHandler(async (req: Request, res: Response) => {
    const credentials = req.body as LoginBody;

    const { token, refreshToken, user } =
      await this.authService.login(credentials);

    res.cookie(REFRESH_TOKEN_COOKIE, refreshToken, REFRESH_COOKIE_OPTIONS);

    return sendSuccess(res, { user, token });
  });

  /**
   * Handle Google OAuth login
   *
   * Endpoint: POST /api/auth/google
   * Body: { idToken }  (Google ID token obtained by the frontend)
   * Response: 200 OK with user data and access token; sets the refresh cookie.
   */
  googleLogin = asyncHandler(async (req: Request, res: Response) => {
    const { idToken } = req.body as GoogleLoginBody;

    const { token, refreshToken, user } =
      await this.authService.loginWithGoogle(idToken);

    res.cookie(REFRESH_TOKEN_COOKIE, refreshToken, REFRESH_COOKIE_OPTIONS);

    return sendSuccess(res, { user, token });
  });

  /**
   * POST /api/auth/refresh
   * Reads the refresh token from the HttpOnly cookie.
   *
   * Response:
   * - Rotates the refresh token cookie
   * - Body: { token: <new_access_token> }
   */
  refresh = asyncHandler(async (req: Request, res: Response) => {
    const rawRefreshToken = req.cookies?.[REFRESH_TOKEN_COOKIE];

    const { token, refreshToken } =
      await this.authService.refresh(rawRefreshToken);

    res.cookie(REFRESH_TOKEN_COOKIE, refreshToken, REFRESH_COOKIE_OPTIONS);

    return sendSuccess(res, { token: token });
  });

  /**
   * POST /api/auth/logout
   * Reads and revokes the refresh token from the HttpOnly cookie.
   *
   * Response: 204 No Content
   * The cookie is cleared regardless of whether the token was valid.
   */
  logout = asyncHandler(async (req: Request, res: Response) => {
    const rawRefreshToken: string | undefined =
      req.cookies?.[REFRESH_TOKEN_COOKIE];

    if (rawRefreshToken) {
      // Best-effort revoke: still clear the cookie even if the DB write fails,
      // but log the failure instead of silently swallowing it.
      try {
        await this.authService.logout(rawRefreshToken);
      } catch (error) {
        logWarn("Logout: failed to revoke refresh token; clearing cookie anyway", {
          error,
        });
      }
    }

    res.clearCookie(REFRESH_TOKEN_COOKIE, REFRESH_COOKIE_OPTIONS);

    return sendNoContent(res);
  });

  /**
   * PATCH /api/auth/password
   * Changes the authenticated user's password and revokes all refresh tokens.
   * The client must re-login after this operation.
   */
  changePassword = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;
    const data = req.body as ChangePasswordBody;

    await this.authService.changePassword(userId, data);

    res.clearCookie(REFRESH_TOKEN_COOKIE, REFRESH_COOKIE_OPTIONS);

    return sendNoContent(res);
  });
}
