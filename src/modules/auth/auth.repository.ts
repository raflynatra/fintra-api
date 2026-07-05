import { pool } from "@/configs";
import crypto from "crypto";
import { RefreshTokenRow } from "./auth.types";

/**
 * AuthRepository
 * Handles all DB operations for auth.
 * Tokens are stored as SHA-256 hashes — the raw token is never persisted.
 */
export class AuthRepository {
  /**
   * Hash a raw token with SHA-256.
   * Used before storing or querying — never store the raw token.
   */
  private hash(rawToken: string): string {
    return crypto.createHash("sha256").update(rawToken).digest("hex");
  }

  /**
   * Persist a new refresh token for a user.
   *
   * @param userId   - Owner of the token
   * @param rawToken - The plaintext token (will be hashed before storing)
   * @param expiresAt - Expiry date
   */
  async createRefreshToken(
    userId: string,
    rawToken: string,
    expiresAt: Date,
  ): Promise<void> {
    const tokenHash = this.hash(rawToken);
    const query = `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
       VALUES ($1, $2, $3)`;

    await pool.query(query, [userId, tokenHash, expiresAt]);
  }

  /**
   * Find a refresh token row by its raw value, regardless of revoked/expired
   * state. Returns null only if the token was never issued.
   *
   * The caller inspects `revoked`/`expires_at` so it can distinguish a normal
   * expired/invalid token from reuse of an already-revoked token (theft signal).
   *
   * @param rawToken - Plaintext token from the client cookie
   */
  async findRefreshTokenByRawValue(
    rawToken: string,
  ): Promise<RefreshTokenRow | null> {
    const tokenHash = this.hash(rawToken);
    const query = `SELECT * FROM refresh_tokens WHERE token_hash = $1`;

    const result = await pool.query<RefreshTokenRow>(query, [tokenHash]);
    return result.rows[0] ?? null;
  }

  /**
   * Revoke a single token (logout current device).
   *
   * @param rawToken - Plaintext token from the client cookie
   */
  async revokeOneRefreshToken(rawToken: string): Promise<void> {
    const tokenHash = this.hash(rawToken);
    const query = `UPDATE refresh_tokens SET revoked = TRUE WHERE token_hash = $1`;

    await pool.query(query, [tokenHash]);
  }

  /**
   * Revoke all tokens for a user (logout all devices).
   * Not used in the current setup but available for future use.
   *
   * @param userId - Target user
   */
  async revokeAllRefreshToken(userId: string): Promise<void> {
    const query = `UPDATE refresh_tokens SET revoked = TRUE WHERE user_id = $1`;

    await pool.query(query, [userId]);
  }

  /**
   * Delete expired refresh token.
   *
   * @param userId - Target user
   */
  async deleteExpired(userId: string): Promise<void> {
    const query = `DELETE FROM refresh_tokens 
     WHERE user_id = $1 AND (revoked = TRUE OR expires_at < NOW())`;

    await pool.query(query, [userId]);
  }
}
