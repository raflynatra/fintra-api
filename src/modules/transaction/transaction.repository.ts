import { pool } from "@/configs";
import {
  TransactionDatabaseRow,
  CreateTransactionRequest,
  UpdateTransactionRequest,
  TransactionFilters,
  TransactionSummary,
  CategorySummary,
  MonthlyTrend,
} from "./transaction.types";

/**
 * Transaction Repository
 * Handles all DB operations for transactions.
 * Every query is scoped to a user_id so users can never access each other's data.
 */
export class TransactionRepository {
  /**
   * Find a transaction by ID scoped to a user
   *
   * @returns The transaction row, or null if not found or belongs to another user
   */
  async findById(
    id: string,
    userId: string,
  ): Promise<TransactionDatabaseRow | null> {
    const query = `
      SELECT id, user_id, type, amount, category, description, date, created_at, updated_at
      FROM transactions
      WHERE id = $1 AND user_id = $2
    `;
    const { rows } = await pool.query<TransactionDatabaseRow>(query, [
      id,
      userId,
    ]);
    return rows[0] ?? null;
  }

  /**
   * Find paginated transactions for a user with optional filters
   *
   * @param filters - Filter and pagination options
   * @returns Matching rows for the current page and the total count across all pages
   */
  async findAll(
    userId: string,
    filters: TransactionFilters,
  ): Promise<{ rows: TransactionDatabaseRow[]; total: number }> {
    const conditions: string[] = ["user_id = $1"];
    const values: any[] = [userId];

    if (filters.type) {
      values.push(filters.type);
      conditions.push(`type = $${values.length}`);
    }

    if (filters.category) {
      values.push(filters.category);
      conditions.push(`LOWER(category) = LOWER($${values.length})`);
    }

    if (filters.dateFrom) {
      values.push(filters.dateFrom);
      conditions.push(`date >= $${values.length}`);
    }

    if (filters.dateTo) {
      values.push(filters.dateTo);
      conditions.push(`date <= $${values.length}`);
    }

    if (filters.amountMin !== undefined) {
      values.push(filters.amountMin);
      conditions.push(`amount >= $${values.length}`);
    }

    if (filters.amountMax !== undefined) {
      values.push(filters.amountMax);
      conditions.push(`amount <= $${values.length}`);
    }

    const where = conditions.join(" AND ");
    const offset = (filters.page - 1) * filters.size;

    const countQuery = `
      SELECT COUNT(*)::int AS total
      FROM transactions
      WHERE ${where}
    `;

    const dataQuery = `
      SELECT id, user_id, type, amount, category, description, date, created_at, updated_at
      FROM transactions
      WHERE ${where}
      ORDER BY date DESC, created_at DESC
      LIMIT $${values.length + 1} OFFSET $${values.length + 2}
    `;

    const [countResult, dataResult] = await Promise.all([
      pool.query<{ total: number }>(countQuery, values),
      pool.query<TransactionDatabaseRow>(dataQuery, [
        ...values,
        filters.size,
        offset,
      ]),
    ]);

    return {
      rows: dataResult.rows,
      total: countResult.rows[0].total,
    };
  }

  /**
   * Insert a new transaction for a user
   *
   * @param payload - Transaction data; date defaults to today if not provided
   * @returns The newly created transaction row
   */
  async create(
    userId: string,
    payload: CreateTransactionRequest,
  ): Promise<TransactionDatabaseRow> {
    const query = `
      INSERT INTO transactions (user_id, type, amount, category, description, date, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
      RETURNING id, user_id, type, amount, category, description, date, created_at, updated_at
    `;
    const { rows } = await pool.query<TransactionDatabaseRow>(query, [
      userId,
      payload.type,
      payload.amount,
      payload.category,
      payload.description ?? null,
      payload.date ?? new Date().toISOString().split("T")[0],
    ]);
    return rows[0];
  }

  /**
   * Partially update a transaction by ID scoped to a user.
   * Only fields present in the payload are updated.
   *
   * @returns The updated row, or null if not found
   */
  async updateById(
    id: string,
    userId: string,
    payload: UpdateTransactionRequest,
  ): Promise<TransactionDatabaseRow | null> {
    const fields: string[] = [];
    const values: any[] = [];

    if (payload.type !== undefined) {
      values.push(payload.type);
      fields.push(`type = $${values.length}`);
    }

    if (payload.amount !== undefined) {
      values.push(payload.amount);
      fields.push(`amount = $${values.length}`);
    }

    if (payload.category !== undefined) {
      values.push(payload.category);
      fields.push(`category = $${values.length}`);
    }

    if (payload.description !== undefined) {
      values.push(payload.description);
      fields.push(`description = $${values.length}`);
    }

    if (payload.date !== undefined) {
      values.push(payload.date);
      fields.push(`date = $${values.length}`);
    }

    if (fields.length === 0) {
      throw new Error("No fields to update");
    }

    const query = `
      UPDATE transactions
      SET ${fields.join(", ")}, updated_at = NOW()
      WHERE id = $${values.length + 1} AND user_id = $${values.length + 2}
      RETURNING id, user_id, type, amount, category, description, date, created_at, updated_at
    `;

    const { rows } = await pool.query<TransactionDatabaseRow>(query, [
      ...values,
      id,
      userId,
    ]);
    return rows[0] ?? null;
  }

  /**
   * Delete a transaction by ID scoped to a user
   *
   * @returns The deleted row, or null if not found
   */
  async deleteById(
    id: string,
    userId: string,
  ): Promise<TransactionDatabaseRow | null> {
    const query = `
      DELETE FROM transactions
      WHERE id = $1 AND user_id = $2
      RETURNING id, user_id, type, amount, category, description, date, created_at, updated_at
    `;
    const { rows } = await pool.query<TransactionDatabaseRow>(query, [
      id,
      userId,
    ]);
    return rows[0] ?? null;
  }

  /**
   * Get all-time income and expense totals for a user
   */
  async getSummary(userId: string): Promise<TransactionSummary> {
    const query = `
      SELECT
        COALESCE(SUM(amount) FILTER (WHERE type = 'income'), 0)::float AS "totalIncome",
        COALESCE(SUM(amount) FILTER (WHERE type = 'expense'), 0)::float AS "totalExpense"
      FROM transactions
      WHERE user_id = $1
    `;
    const { rows } = await pool.query<{
      totalIncome: number;
      totalExpense: number;
    }>(query, [userId]);
    const { totalIncome, totalExpense } = rows[0];
    return {
      totalIncome,
      totalExpense,
      balance: totalIncome - totalExpense,
    };
  }

  /**
   * Get income and expense totals for a user within a date range
   *
   * @param dateFrom - Start date in YYYY-MM-DD format (inclusive)
   * @param dateTo - End date in YYYY-MM-DD format (inclusive)
   */
  async getSummaryByDateRange(
    userId: string,
    dateFrom: string,
    dateTo: string,
  ): Promise<TransactionSummary> {
    const query = `
      SELECT
        COALESCE(SUM(amount) FILTER (WHERE type = 'income'), 0)::float AS "totalIncome",
        COALESCE(SUM(amount) FILTER (WHERE type = 'expense'), 0)::float AS "totalExpense"
      FROM transactions
      WHERE user_id = $1 AND date >= $2 AND date <= $3
    `;
    const { rows } = await pool.query<{
      totalIncome: number;
      totalExpense: number;
    }>(query, [userId, dateFrom, dateTo]);
    const { totalIncome, totalExpense } = rows[0];
    return {
      totalIncome,
      totalExpense,
      balance: totalIncome - totalExpense,
    };
  }

  /**
   * Get totals and counts grouped by category and type, ordered by total descending
   */
  async getCategorySummary(userId: string): Promise<CategorySummary[]> {
    const query = `
      SELECT
        category,
        type,
        COALESCE(SUM(amount), 0)::float AS total,
        COUNT(*)::int AS count
      FROM transactions
      WHERE user_id = $1
      GROUP BY category, type
      ORDER BY total DESC
    `;
    const { rows } = await pool.query<CategorySummary>(query, [userId]);
    return rows;
  }

  /**
   * Get monthly income, expense and balance aggregates
   *
   * @param months - Number of calendar months to include, counting back from the current month
   * @returns Rows ordered ascending by month; uses make_interval so the bound is fully parameterized
   */
  async getMonthlyTrend(
    userId: string,
    months: number,
  ): Promise<MonthlyTrend[]> {
    const query = `
      SELECT
        TO_CHAR(date, 'YYYY-MM') AS month,
        COALESCE(SUM(amount) FILTER (WHERE type = 'income'), 0)::float AS income,
        COALESCE(SUM(amount) FILTER (WHERE type = 'expense'), 0)::float AS expense,
        COALESCE(SUM(amount) FILTER (WHERE type = 'income'), 0)::float -
        COALESCE(SUM(amount) FILTER (WHERE type = 'expense'), 0)::float AS balance
      FROM transactions
      WHERE user_id = $1
        AND date >= DATE_TRUNC('month', NOW()) - make_interval(months => $2)
      GROUP BY TO_CHAR(date, 'YYYY-MM')
      ORDER BY month ASC
    `;
    const { rows } = await pool.query<MonthlyTrend>(query, [
      userId,
      months - 1,
    ]);
    return rows;
  }

  /**
   * Get a distinct sorted list of category names used by a user
   */
  async getCategories(userId: string): Promise<string[]> {
    const query = `
      SELECT DISTINCT category
      FROM transactions
      WHERE user_id = $1
      ORDER BY category ASC
    `;
    const { rows } = await pool.query<{ category: string }>(query, [userId]);
    return rows.map((r) => r.category);
  }
}
