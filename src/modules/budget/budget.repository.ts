import { pool } from "@/configs";
import { BudgetDatabaseRow, BudgetFilters } from "./budget.types";

// Columns for a budget joined with its category name.
const SELECT_COLUMNS = `
  b.id, b.user_id, b.category_id, c.name AS category_name,
  b.amount, b.period_type, b.period_start, b.created_at, b.updated_at
`;

const RETURNING_COLUMNS = `
  id, user_id, category_id,
  (SELECT name FROM categories WHERE id = category_id) AS category_name,
  amount, period_type, period_start, created_at, updated_at
`;

/**
 * Budget Repository
 * Every query is scoped to a user_id. `category_id = NULL` denotes an overall budget.
 */
export class BudgetRepository {
  async findById(
    id: string,
    userId: string,
  ): Promise<BudgetDatabaseRow | null> {
    const query = `
      SELECT ${SELECT_COLUMNS}
      FROM budgets b
      LEFT JOIN categories c ON c.id = b.category_id
      WHERE b.id = $1 AND b.user_id = $2
    `;
    const { rows } = await pool.query<BudgetDatabaseRow>(query, [id, userId]);
    return rows[0] ?? null;
  }

  async findAll(
    userId: string,
    filters: BudgetFilters,
  ): Promise<BudgetDatabaseRow[]> {
    const values: unknown[] = [userId];
    let periodCondition = "";

    if (filters.periodStart) {
      values.push(filters.periodStart);
      periodCondition = ` AND b.period_start = $${values.length}`;
    }

    const query = `
      SELECT ${SELECT_COLUMNS}
      FROM budgets b
      LEFT JOIN categories c ON c.id = b.category_id
      WHERE b.user_id = $1${periodCondition}
      ORDER BY b.period_start DESC, c.name ASC NULLS FIRST
    `;
    const { rows } = await pool.query<BudgetDatabaseRow>(query, values);
    return rows;
  }

  /**
   * Whether a budget already exists for this category (or overall) and period.
   * `IS NOT DISTINCT FROM` treats NULL = NULL as true, covering overall budgets.
   */
  async existsForPeriod(
    userId: string,
    categoryId: string | null,
    periodStart: string,
  ): Promise<boolean> {
    const query = `
      SELECT EXISTS(
        SELECT 1 FROM budgets
        WHERE user_id = $1
          AND category_id IS NOT DISTINCT FROM $2
          AND period_type = 'monthly'
          AND period_start = $3
      ) AS exists
    `;
    const { rows } = await pool.query<{ exists: boolean }>(query, [
      userId,
      categoryId,
      periodStart,
    ]);
    return rows[0].exists;
  }

  async create(
    userId: string,
    payload: { categoryId: string | null; amount: number; periodStart: string },
  ): Promise<BudgetDatabaseRow> {
    const query = `
      INSERT INTO budgets (user_id, category_id, amount, period_type, period_start, created_at, updated_at)
      VALUES ($1, $2, $3, 'monthly', $4, NOW(), NOW())
      RETURNING ${RETURNING_COLUMNS}
    `;
    const { rows } = await pool.query<BudgetDatabaseRow>(query, [
      userId,
      payload.categoryId,
      payload.amount,
      payload.periodStart,
    ]);
    return rows[0];
  }

  async updateAmount(
    id: string,
    userId: string,
    amount: number,
  ): Promise<BudgetDatabaseRow | null> {
    const query = `
      UPDATE budgets
      SET amount = $1, updated_at = NOW()
      WHERE id = $2 AND user_id = $3
      RETURNING ${RETURNING_COLUMNS}
    `;
    const { rows } = await pool.query<BudgetDatabaseRow>(query, [
      amount,
      id,
      userId,
    ]);
    return rows[0] ?? null;
  }

  async deleteById(
    id: string,
    userId: string,
  ): Promise<BudgetDatabaseRow | null> {
    const query = `
      DELETE FROM budgets
      WHERE id = $1 AND user_id = $2
      RETURNING ${RETURNING_COLUMNS}
    `;
    const { rows } = await pool.query<BudgetDatabaseRow>(query, [id, userId]);
    return rows[0] ?? null;
  }

  /**
   * Total expense spend for a user in [start, end], optionally scoped to a
   * category. A null categoryId (overall budget) sums every expense.
   */
  async getSpend(
    userId: string,
    categoryId: string | null,
    start: string,
    end: string,
  ): Promise<number> {
    const values: unknown[] = [userId, start, end];
    let categoryCondition = "";

    if (categoryId !== null) {
      values.push(categoryId);
      categoryCondition = ` AND category_id = $${values.length}`;
    }

    const query = `
      SELECT COALESCE(SUM(amount), 0)::float AS spent
      FROM transactions
      WHERE user_id = $1
        AND type = 'expense'
        AND date >= $2
        AND date <= $3${categoryCondition}
    `;
    const { rows } = await pool.query<{ spent: number }>(query, values);
    return rows[0].spent;
  }
}
