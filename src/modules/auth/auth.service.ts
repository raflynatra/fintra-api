import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { OAuth2Client } from "google-auth-library";
import { logError, logWarn } from "@/configs";
import {
  UserAlreadyExistsError,
  AuthenticationError,
  OAuthTokenInvalidError,
  OAuthProviderMismatchError,
  PasswordNotSetError,
} from "@/error";
import {
  RegisterRequest,
  LoginRequest,
  AuthResponse,
  AppJWTPayload,
  RefreshTokenResponse,
  ChangePasswordRequest,
} from "./auth.types";
import {
  JWT_SECRET,
  JWT_ACCESS_EXPIRY,
  JWT_REFRESH_EXPIRY_MS,
  GOOGLE_CLIENT_ID,
} from "@/constants";
import { formatUserDates } from "./auth.utils";
import { UserRepository } from "../user/user.repository";
import { AuthRepository } from "./auth.repository";
import crypto from "crypto";

const GOOGLE_PROVIDER = "google";

/**
 * Auth Service Class
 * Handles all authentication business logic
 */
export class AuthService {
  private userRepo: UserRepository;
  private authRepo: AuthRepository;
  private readonly googleClient = new OAuth2Client(GOOGLE_CLIENT_ID);

  private readonly SALT_ROUNDS = 10;

  constructor() {
    this.userRepo = new UserRepository();
    this.authRepo = new AuthRepository();
  }

  /**
   * Register a new user
   *
   * @param data - Registration data (email, name, password)
   * @throws UserAlreadyExistsError if email is already registered
   */
  async register(data: RegisterRequest): Promise<AuthResponse> {
    try {
      const userExists = await this.userRepo.checkEmailExists(data.email);

      if (userExists) {
        logWarn("Registration failed: Email already exists", {
          email: data.email,
        });
        throw new UserAlreadyExistsError(
          "An account with this email already exists",
        );
      }

      const hashedPassword = await bcrypt.hash(data.password, this.SALT_ROUNDS);

      const userData: RegisterRequest = {
        email: data.email,
        name: data.name,
        password: hashedPassword,
      };

      const newUser = await this.userRepo.create(userData);

      const formattedUser = formatUserDates(newUser);

      return {
        user: {
          email: formattedUser.email,
          name: formattedUser.name,
        },
      };
    } catch (error) {
      logError("Registration failed", error, { email: data.email });
      throw error;
    }
  }

  /**
   * Login an existing user
   *
   * @param data - Login credentials (email, password)
   * @returns User information and authentication token
   * @throws AuthenticationError if credentials are invalid
   */
  async login(data: LoginRequest): Promise<AuthResponse> {
    try {
      const user = await this.userRepo.findByEmailWithPassword(data.email);

      if (!user) {
        logWarn("Login failed: User not found", { email: data.email });
        throw new AuthenticationError("Invalid email or password");
      }

      // OAuth-only accounts have no password — treat as invalid credentials
      // (don't reveal that the account exists via a different provider).
      const isPasswordValid = user.password
        ? await bcrypt.compare(data.password, user.password)
        : false;

      if (!isPasswordValid) {
        logWarn("Login failed: Invalid password", { email: data.email });
        throw new AuthenticationError("Invalid email or password");
      }

      await this.authRepo.deleteExpired(user.id);

      const token = this.generateToken({
        id: user.id,
        email: user.email,
      });
      const refreshToken = await this.createRefreshToken(user.id);

      return {
        user: {
          email: user.email,
          name: user.name,
        },
        token,
        refreshToken,
      };
    } catch (error) {
      logError("Login failed", error, { email: data.email });
      throw error;
    }
  }

  /**
   * Rotate a refresh token.
   *
   * Why rotate? If a refresh token is stolen and used, the legitimate client's
   * next refresh will fail (token already revoked), alerting to a possible breach.
   *
   * @param rawRefreshToken - Token from the HttpOnly cookie
   * @returns New authentication token and refresh token
   * @throws AuthenticationError if credentials are invalid
   */
  async refresh(rawRefreshToken: string): Promise<RefreshTokenResponse> {
    try {
      const tokenRow =
        await this.authRepo.findRefreshTokenByRawValue(rawRefreshToken);

      if (!tokenRow) {
        logWarn("Refresh failed: token not found");
        throw new AuthenticationError("Invalid or expired refresh token");
      }

      // Reuse detection: presenting an already-revoked token means two parties
      // hold the same refresh token — a strong theft signal. Revoke every token
      // for this user so both the attacker and the victim must re-authenticate.
      if (tokenRow.revoked) {
        logWarn(
          "Refresh failed: revoked-token reuse detected, revoking all sessions",
          { userId: tokenRow.user_id },
        );
        await this.authRepo.revokeAllRefreshToken(tokenRow.user_id);
        throw new AuthenticationError("Invalid or expired refresh token");
      }

      if (tokenRow.expires_at.getTime() <= Date.now()) {
        logWarn("Refresh failed: token expired");
        throw new AuthenticationError("Invalid or expired refresh token");
      }

      await this.authRepo.revokeOneRefreshToken(rawRefreshToken);

      const user = await this.userRepo.findById(tokenRow.user_id);
      if (!user) {
        throw new AuthenticationError("User no longer exists");
      }

      const token = this.generateToken({
        id: user.id,
        email: user.email,
      });

      const refreshToken = await this.createRefreshToken(user.id);

      return { token, refreshToken };
    } catch (error) {
      logError("Token refresh failed", error);
      throw error;
    }
  }

  /**
   * Log in (or sign up) with a Google ID token.
   *
   * The frontend obtains the ID token via Google Identity Services and POSTs it
   * here; we verify it server-side, then find/link/create the user and issue our
   * own access + refresh tokens (identical to password login).
   *
   * @param idToken - Google ID token from the client
   * @throws OAuthTokenInvalidError if the token can't be verified
   */
  async loginWithGoogle(idToken: string): Promise<AuthResponse> {
    try {
      if (!GOOGLE_CLIENT_ID) {
        throw new OAuthTokenInvalidError("Google login is not configured");
      }

      let payload;
      try {
        const ticket = await this.googleClient.verifyIdToken({
          idToken,
          audience: GOOGLE_CLIENT_ID,
        });
        payload = ticket.getPayload();
      } catch {
        throw new OAuthTokenInvalidError();
      }

      if (!payload?.sub || !payload.email || !payload.email_verified) {
        throw new OAuthTokenInvalidError(
          "Google token is missing a verified email",
        );
      }

      const user = await this.resolveGoogleUser(
        payload.email,
        payload.name ?? payload.email,
        payload.sub,
      );

      await this.authRepo.deleteExpired(user.id);
      const token = this.generateToken({ id: user.id, email: user.email });
      const refreshToken = await this.createRefreshToken(user.id);

      return {
        user: { email: user.email, name: user.name },
        token,
        refreshToken,
      };
    } catch (error) {
      logError("Google login failed", error);
      throw error;
    }
  }

  /**
   * Find the user for a verified Google identity, linking or creating as needed.
   */
  private async resolveGoogleUser(
    email: string,
    name: string,
    providerId: string,
  ): Promise<{ id: string; email: string; name: string }> {
    // 1. Already linked to this Google identity
    const linked = await this.userRepo.findByOAuth(GOOGLE_PROVIDER, providerId);
    if (linked) {
      return { id: linked.id, email: linked.email, name: linked.name };
    }

    // 2. Existing account with the same (verified) email → link Google to it
    const existing = await this.userRepo.findByEmailWithPassword(email);
    if (existing) {
      if (
        existing.oauth_provider === GOOGLE_PROVIDER &&
        existing.oauth_provider_id !== providerId
      ) {
        throw new OAuthProviderMismatchError();
      }
      if (!existing.oauth_provider) {
        await this.userRepo.linkOAuth(existing.id, GOOGLE_PROVIDER, providerId);
      }
      return { id: existing.id, email: existing.email, name: existing.name };
    }

    // 3. New OAuth-only user (no password)
    const created = await this.userRepo.createOAuthUser({
      email,
      name,
      provider: GOOGLE_PROVIDER,
      providerId,
    });
    return { id: created.id, email: created.email, name: created.name };
  }

  /**
   * Logout the current device by revoking its refresh token.
   * The access token will expire naturally (max 15 min).
   *
   * @param rawRefreshToken - Token from the HttpOnly cookie
   */
  async logout(rawRefreshToken: string): Promise<void> {
    try {
      await this.authRepo.revokeOneRefreshToken(rawRefreshToken);
    } catch (error) {
      logError("Logout failed", error);
      throw error;
    }
  }

  /**
   * Change a user's password. Revokes all refresh tokens after success
   * so every other session must re-authenticate.
   *
   * @param userId - Authenticated user's ID (from JWT)
   * @param data   - Current and new passwords
   * @throws AuthenticationError if currentPassword does not match
   */
  async changePassword(
    userId: string,
    data: ChangePasswordRequest,
  ): Promise<void> {
    try {
      const user = await this.userRepo.findByIdWithPassword(userId);

      if (!user) {
        throw new AuthenticationError("User not found");
      }

      if (!user.password) {
        logWarn("Change password failed: OAuth-only account", { userId });
        throw new PasswordNotSetError();
      }

      const isCurrentPasswordValid = await bcrypt.compare(
        data.currentPassword,
        user.password,
      );

      if (!isCurrentPasswordValid) {
        logWarn("Change password failed: incorrect current password", {
          userId,
        });
        throw new AuthenticationError("Current password is incorrect");
      }

      const hashedNewPassword = await bcrypt.hash(
        data.newPassword,
        this.SALT_ROUNDS,
      );

      await this.userRepo.updatePassword(userId, hashedNewPassword);
      await this.authRepo.revokeAllRefreshToken(userId);
    } catch (error) {
      logError("Change password failed", error, { userId });
      throw error;
    }
  }

  /**
   * Generate JWT token
   *
   * JWT (JSON Web Token) is used for stateless authentication.
   * The token contains user information and is signed with a secret key.
   *
   * @param payload - Data to include in the token (user id and email)
   * @returns Signed JWT token string
   *
   * Token structure:
   * - Header: Algorithm and token type
   * - Payload: User data (id, email)
   * - Signature: Ensures token hasn't been tampered with
   */
  private generateToken(payload: AppJWTPayload): string {
    return jwt.sign(payload, JWT_SECRET, {
      expiresIn: JWT_ACCESS_EXPIRY,
    });
  }

  /**
   * Create and persist a new opaque refresh token.
   *
   * Uses crypto.randomBytes for a cryptographically secure random value.
   * The raw token is returned to the caller; only its hash is stored in DB.
   *
   * @param userId - Owner of the token
   * @returns Raw (unhashed) refresh token string
   */
  private async createRefreshToken(userId: string): Promise<string> {
    const rawToken = crypto.randomBytes(64).toString("hex"); // 128 char hex string
    const expiresAt = new Date(Date.now() + JWT_REFRESH_EXPIRY_MS);
    await this.authRepo.createRefreshToken(userId, rawToken, expiresAt);
    return rawToken;
  }
}
