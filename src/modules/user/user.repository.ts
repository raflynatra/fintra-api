import { pool } from "@/configs";
import { ValidationError } from "@/error";
import {
  CreateUserRequest,
  UpdateUserRequest,
  UserDatabaseRow,
} from "./user.types";

export class UserRepository {
  async findById(id: string): Promise<Omit<UserDatabaseRow, "password"> | null> {
    const query = `
      SELECT id, email, name, created_at, updated_at
      FROM users
      WHERE id = $1 AND is_deleted = FALSE
    `;

    const { rows } = await pool.query<Omit<UserDatabaseRow, "password">>(
      query,
      [id],
    );
    return rows[0] ?? null;
  }

  /**
   * Find a user with password for authentication.
   *
   * @param email - User's email address
   * @returns User data including password, or null if not found
   */
  async findByEmailWithPassword(
    email: string,
  ): Promise<UserDatabaseRow | null> {
    const query = `
      SELECT id, email, name, password, oauth_provider, oauth_provider_id, created_at, updated_at
      FROM users
      WHERE email = $1 AND is_deleted = FALSE
    `;

    const result = await pool.query<UserDatabaseRow>(query, [email]);

    return result.rows[0] ?? null;
  }

  async findByIdWithPassword(id: string): Promise<UserDatabaseRow | null> {
    const query = `
      SELECT id, email, name, password, oauth_provider, oauth_provider_id, created_at, updated_at
      FROM users
      WHERE id = $1 AND is_deleted = FALSE
    `;

    const result = await pool.query<UserDatabaseRow>(query, [id]);

    return result.rows[0] ?? null;
  }

  /**
   * Find a user by their linked OAuth identity.
   */
  async findByOAuth(
    provider: string,
    providerId: string,
  ): Promise<Omit<UserDatabaseRow, "password"> | null> {
    const query = `
      SELECT id, email, name, oauth_provider, oauth_provider_id, created_at, updated_at
      FROM users
      WHERE oauth_provider = $1 AND oauth_provider_id = $2 AND is_deleted = FALSE
    `;

    const { rows } = await pool.query<Omit<UserDatabaseRow, "password">>(query, [
      provider,
      providerId,
    ]);

    return rows[0] ?? null;
  }

  /**
   * Create an OAuth-only user (no password).
   */
  async createOAuthUser(payload: {
    email: string;
    name: string;
    provider: string;
    providerId: string;
  }): Promise<Omit<UserDatabaseRow, "password">> {
    const query = `
      INSERT INTO users (email, name, password, oauth_provider, oauth_provider_id, created_at, updated_at)
      VALUES ($1, $2, NULL, $3, $4, NOW(), NOW())
      RETURNING id, email, name, oauth_provider, oauth_provider_id, created_at, updated_at
    `;

    const { rows } = await pool.query<Omit<UserDatabaseRow, "password">>(query, [
      payload.email,
      payload.name,
      payload.provider,
      payload.providerId,
    ]);

    return rows[0];
  }

  /**
   * Link an OAuth identity to an existing (password) account.
   */
  async linkOAuth(
    userId: string,
    provider: string,
    providerId: string,
  ): Promise<void> {
    const query = `
      UPDATE users
      SET oauth_provider = $1, oauth_provider_id = $2, updated_at = NOW()
      WHERE id = $3
    `;

    await pool.query(query, [provider, providerId, userId]);
  }

  /**
   * Check if a user exists with the given email.
   *
   * @param email - Email to check
   * @returns true if user exists, false otherwise
   */
  async checkEmailExists(email: string): Promise<boolean> {
    const query = `
      SELECT EXISTS(
        SELECT 1 FROM users WHERE email = $1
      ) as exists
    `;

    const result = await pool.query<{ exists: boolean }>(query, [email]);

    return result.rows[0].exists;
  }

  /**
   * Create a new user in the database.
   *
   * @param payload - User registration data (email, name, hashed password)
   * @returns The newly created user data (without password)
   */
  async create(
    payload: CreateUserRequest & { password: string },
  ): Promise<Omit<UserDatabaseRow, "password">> {
    const query = `
      INSERT INTO users (email, name, password, created_at, updated_at)
      VALUES ($1, $2, $3, NOW(), NOW())
      RETURNING id, email, name, created_at, updated_at
    `;

    const { rows } = await pool.query<Omit<UserDatabaseRow, "password">>(
      query,
      [payload.email, payload.name, payload.password],
    );

    return rows[0];
  }

  async updatePassword(id: string, hashedPassword: string): Promise<void> {
    const query = `
      UPDATE users SET password = $1, updated_at = NOW()
      WHERE id = $2
    `;

    await pool.query(query, [hashedPassword, id]);
  }

  async updateById(
    id: string,
    payload: UpdateUserRequest,
  ): Promise<Omit<UserDatabaseRow, "password"> | null> {
    const fields: string[] = [];
    const values: unknown[] = [];
    let index = 1;

    if (payload.name) {
      fields.push(`name = $${index++}`);
      values.push(payload.name);
    }

    if (fields.length === 0) {
      throw new ValidationError("No fields provided for update");
    }

    const query = `
      UPDATE users
      SET ${fields.join(", ")}, updated_at = NOW()
      WHERE id = $${index} AND is_deleted = FALSE
      RETURNING id, email, name, created_at, updated_at
    `;

    const { rows } = await pool.query<Omit<UserDatabaseRow, "password">>(
      query,
      [...values, id],
    );

    return rows[0] ?? null;
  }

  /**
   * Soft-delete a user account by setting is_deleted = TRUE.
   */
  async delete(id: string): Promise<Omit<UserDatabaseRow, "password"> | null> {
    const query = `
      UPDATE users
      SET is_deleted = TRUE, updated_at = NOW()
      WHERE id = $1 AND is_deleted = FALSE
      RETURNING id, email, name, created_at, updated_at
    `;

    const { rows } = await pool.query<Omit<UserDatabaseRow, "password">>(
      query,
      [id],
    );

    return rows[0] ?? null;
  }
}
