import { pool } from "@/configs";
import { CategoryDatabaseRow, CategoryType } from "./category.types";

/**
 * Category Repository
 * System categories (user_id IS NULL) are visible to everyone; user rows are
 * scoped to their owner. Only user-owned rows can be created or deleted.
 */
export class CategoryRepository {
  async findAllForUser(
    userId: string,
    type?: CategoryType,
  ): Promise<CategoryDatabaseRow[]> {
    const values: unknown[] = [userId];
    let typeCondition = "";

    if (type) {
      values.push(type);
      typeCondition = ` AND type = $${values.length}`;
    }

    const query = `
      SELECT id, user_id, name, type, is_system, created_at, updated_at
      FROM categories
      WHERE (user_id = $1 OR user_id IS NULL)${typeCondition}
      ORDER BY type ASC, name ASC
    `;

    const { rows } = await pool.query<CategoryDatabaseRow>(query, values);
    return rows;
  }

  /**
   * Whether a category with this name+type is already visible to the user
   * (their own or a system default).
   */
  async existsForUser(
    userId: string,
    name: string,
    type: CategoryType,
  ): Promise<boolean> {
    const query = `
      SELECT EXISTS(
        SELECT 1 FROM categories
        WHERE (user_id = $1 OR user_id IS NULL)
          AND LOWER(name) = LOWER($2)
          AND type = $3
      ) AS exists
    `;
    const { rows } = await pool.query<{ exists: boolean }>(query, [
      userId,
      name,
      type,
    ]);
    return rows[0].exists;
  }

  /**
   * Whether a category id is visible to the user (their own or a system
   * default). Used to validate a category reference on transactions/budgets.
   */
  async existsByIdForUser(userId: string, id: string): Promise<boolean> {
    const query = `
      SELECT EXISTS(
        SELECT 1 FROM categories
        WHERE id = $1 AND (user_id = $2 OR user_id IS NULL)
      ) AS exists
    `;
    const { rows } = await pool.query<{ exists: boolean }>(query, [id, userId]);
    return rows[0].exists;
  }

  async create(
    userId: string,
    name: string,
    type: CategoryType,
  ): Promise<CategoryDatabaseRow> {
    const query = `
      INSERT INTO categories (user_id, name, type, is_system, created_at, updated_at)
      VALUES ($1, $2, $3, FALSE, NOW(), NOW())
      RETURNING id, user_id, name, type, is_system, created_at, updated_at
    `;
    const { rows } = await pool.query<CategoryDatabaseRow>(query, [
      userId,
      name,
      type,
    ]);
    return rows[0];
  }

  async deleteById(
    id: string,
    userId: string,
  ): Promise<CategoryDatabaseRow | null> {
    const query = `
      DELETE FROM categories
      WHERE id = $1 AND user_id = $2
      RETURNING id, user_id, name, type, is_system, created_at, updated_at
    `;
    const { rows } = await pool.query<CategoryDatabaseRow>(query, [id, userId]);
    return rows[0] ?? null;
  }
}
