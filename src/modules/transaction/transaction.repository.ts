import { pool } from "@/configs";
import { ValidationError } from "@/error";
import {
  TransactionDatabaseRow,
  CreateTransactionRequest,
  UpdateTransactionRequest,
  TransactionFilters,
  TransactionSummary,
  CategorySummary,
  MonthlyTrend,
} from "./transaction.types";

// Columns for a transaction joined with its category and account names.
const SELECT_COLUMNS = `
  t.id, t.user_id, t.type, t.amount, t.category_id,
  c.name AS category_name,
  t.account_id, a.name AS account_name,
  t.to_account_id, ta.name AS to_account_name,
  t.description, t.date, t.created_at, t.updated_at
`;

// Joins that resolve the names selected above. Paired with SELECT_COLUMNS.
const SELECT_JOINS = `
  LEFT JOIN categories c ON c.id = t.category_id
  LEFT JOIN accounts a ON a.id = t.account_id
  LEFT JOIN accounts ta ON ta.id = t.to_account_id
`;

// RETURNING clause for mutations; resolves the names via subqueries so we
// don't need a join on INSERT/UPDATE/DELETE.
const RETURNING_COLUMNS = `
  id, user_id, type, amount, category_id,
  (SELECT name FROM categories WHERE id = category_id) AS category_name,
  account_id,
  (SELECT name FROM accounts WHERE id = account_id) AS account_name,
  to_account_id,
  (SELECT name FROM accounts WHERE id = to_account_id) AS to_account_name,
  description, date, created_at, updated_at
`;

/**
 * Transaction Repository
 * Every query is scoped to a user_id so users can never access each other's data.
 */
export class TransactionRepository {
  async findById(
    id: string,
    userId: string,
  ): Promise<TransactionDatabaseRow | null> {
    const query = `
      SELECT ${SELECT_COLUMNS}
      FROM transactions t
      ${SELECT_JOINS}
      WHERE t.id = $1 AND t.user_id = $2
    `;
    const { rows } = await pool.query<TransactionDatabaseRow>(query, [
      id,
      userId,
    ]);
    return rows[0] ?? null;
  }

  async findAll(
    userId: string,
    filters: TransactionFilters,
  ): Promise<{ rows: TransactionDatabaseRow[]; total: number }> {
    const conditions: string[] = ["t.user_id = $1"];
    const values: unknown[] = [userId];

    if (filters.type) {
      values.push(filters.type);
      conditions.push(`t.type = $${values.length}`);
    }

    if (filters.categoryId) {
      values.push(filters.categoryId);
      conditions.push(`t.category_id = $${values.length}`);
    }

    // Match both sides so an account's ledger includes transfers *into* it.
    if (filters.accountId) {
      values.push(filters.accountId);
      conditions.push(
        `(t.account_id = $${values.length} OR t.to_account_id = $${values.length})`,
      );
    }

    if (filters.dateFrom) {
      values.push(filters.dateFrom);
      conditions.push(`t.date >= $${values.length}`);
    }

    if (filters.dateTo) {
      values.push(filters.dateTo);
      conditions.push(`t.date <= $${values.length}`);
    }

    if (filters.amountMin !== undefined) {
      values.push(filters.amountMin);
      conditions.push(`t.amount >= $${values.length}`);
    }

    if (filters.amountMax !== undefined) {
      values.push(filters.amountMax);
      conditions.push(`t.amount <= $${values.length}`);
    }

    const where = conditions.join(" AND ");
    const offset = (filters.page - 1) * filters.size;

    const countQuery = `
      SELECT COUNT(*)::int AS total
      FROM transactions t
      WHERE ${where}
    `;

    const dataQuery = `
      SELECT ${SELECT_COLUMNS}
      FROM transactions t
      ${SELECT_JOINS}
      WHERE ${where}
      ORDER BY t.date DESC, t.created_at DESC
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

  async create(
    userId: string,
    payload: CreateTransactionRequest,
  ): Promise<TransactionDatabaseRow> {
    const query = `
      INSERT INTO transactions (user_id, type, amount, category_id, account_id, to_account_id, description, date, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW())
      RETURNING ${RETURNING_COLUMNS}
    `;
    const { rows } = await pool.query<TransactionDatabaseRow>(query, [
      userId,
      payload.type,
      payload.amount,
      payload.categoryId ?? null,
      payload.accountId,
      payload.toAccountId ?? null,
      payload.description ?? null,
      payload.date ?? new Date().toISOString().split("T")[0],
    ]);
    return rows[0];
  }

  async updateById(
    id: string,
    userId: string,
    payload: UpdateTransactionRequest,
  ): Promise<TransactionDatabaseRow | null> {
    const fields: string[] = [];
    const values: unknown[] = [];

    if (payload.type !== undefined) {
      values.push(payload.type);
      fields.push(`type = $${values.length}`);
    }

    if (payload.amount !== undefined) {
      values.push(payload.amount);
      fields.push(`amount = $${values.length}`);
    }

    if (payload.categoryId !== undefined) {
      values.push(payload.categoryId);
      fields.push(`category_id = $${values.length}`);
    }

    if (payload.accountId !== undefined) {
      values.push(payload.accountId);
      fields.push(`account_id = $${values.length}`);
    }

    if (payload.toAccountId !== undefined) {
      values.push(payload.toAccountId);
      fields.push(`to_account_id = $${values.length}`);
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
      throw new ValidationError("No fields provided for update");
    }

    const query = `
      UPDATE transactions
      SET ${fields.join(", ")}, updated_at = NOW()
      WHERE id = $${values.length + 1} AND user_id = $${values.length + 2}
      RETURNING ${RETURNING_COLUMNS}
    `;

    const { rows } = await pool.query<TransactionDatabaseRow>(query, [
      ...values,
      id,
      userId,
    ]);
    return rows[0] ?? null;
  }

  async deleteById(
    id: string,
    userId: string,
  ): Promise<TransactionDatabaseRow | null> {
    const query = `
      DELETE FROM transactions
      WHERE id = $1 AND user_id = $2
      RETURNING ${RETURNING_COLUMNS}
    `;
    const { rows } = await pool.query<TransactionDatabaseRow>(query, [
      id,
      userId,
    ]);
    return rows[0] ?? null;
  }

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
   * Totals and counts grouped by category and type, ordered by total descending.
   * Transfers are excluded: they are neither income nor spend, and would form a
   * meaningless uncategorized bucket of their own.
   */
  async getCategorySummary(userId: string): Promise<CategorySummary[]> {
    const query = `
      SELECT
        t.category_id AS "categoryId",
        c.name AS category,
        t.type,
        COALESCE(SUM(t.amount), 0)::float AS total,
        COUNT(*)::int AS count
      FROM transactions t
      LEFT JOIN categories c ON c.id = t.category_id
      WHERE t.user_id = $1
        AND t.type <> 'transfer'
      GROUP BY t.category_id, c.name, t.type
      ORDER BY total DESC
    `;
    const { rows } = await pool.query<CategorySummary>(query, [userId]);
    return rows;
  }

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
    const { rows } = await pool.query<MonthlyTrend>(query, [userId, months - 1]);
    return rows;
  }
}
