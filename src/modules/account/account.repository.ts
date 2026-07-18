import { pool } from "@/configs";
import { ValidationError } from "@/error";
import {
  AccountDatabaseRow,
  AccountWithBalanceRow,
  AccountFilters,
  CreateAccountRequest,
  UpdateAccountRequest,
} from "./account.types";

const BASE_COLUMNS = `
  id, user_id, name, type, initial_balance, is_archived, created_at, updated_at
`;

/**
 * Current balance of a single account, as a correlated subquery: income adds,
 * expense subtracts, and a transfer subtracts from its source while adding to
 * its destination. Used where the query yields one row — findById and the
 * RETURNING clause of mutations — so those need no join or CTE. List reads use
 * the pre-aggregated `movements` CTE in findAllForUser instead.
 */
const BALANCE_EXPRESSION = `(
  initial_balance + COALESCE((
    SELECT SUM(CASE
      WHEN t.type = 'income' THEN t.amount
      WHEN t.type = 'transfer' AND t.to_account_id = accounts.id THEN t.amount
      ELSE -t.amount
    END)
    FROM transactions t
    WHERE t.user_id = accounts.user_id
      AND (t.account_id = accounts.id OR t.to_account_id = accounts.id)
  ), 0)
)::float AS balance`;

const RETURNING_COLUMNS = `${BASE_COLUMNS}, ${BALANCE_EXPRESSION}`;

/**
 * Account Repository
 * Every query is scoped to a user_id. Balances are derived on read — there is
 * no stored balance column, so they can never drift from the transactions.
 */
export class AccountRepository {
  async findAllForUser(
    userId: string,
    filters: AccountFilters,
  ): Promise<AccountWithBalanceRow[]> {
    // Derived from a boolean, never user text — safe to interpolate.
    const archivedCondition = filters.includeArchived
      ? ""
      : " AND a.is_archived = FALSE";

    const query = `
      WITH movements AS (
        -- Money leaving or entering the transaction's own account. A transfer
        -- falls into the ELSE branch, so its source is debited here.
        SELECT account_id AS acct,
               CASE WHEN type = 'income' THEN amount ELSE -amount END AS delta
        FROM transactions
        WHERE user_id = $1
        UNION ALL
        -- The credit side of each transfer.
        SELECT to_account_id AS acct, amount AS delta
        FROM transactions
        WHERE user_id = $1 AND type = 'transfer'
      ),
      balances AS (
        SELECT acct, SUM(delta) AS delta
        FROM movements
        GROUP BY acct
      )
      SELECT a.id, a.user_id, a.name, a.type, a.initial_balance, a.is_archived,
             a.created_at, a.updated_at,
             (a.initial_balance + COALESCE(b.delta, 0))::float AS balance
      FROM accounts a
      LEFT JOIN balances b ON b.acct = a.id
      WHERE a.user_id = $1${archivedCondition}
      ORDER BY a.is_archived ASC, a.name ASC
    `;

    const { rows } = await pool.query<AccountWithBalanceRow>(query, [userId]);
    return rows;
  }

  async findById(
    id: string,
    userId: string,
  ): Promise<AccountWithBalanceRow | null> {
    const query = `
      SELECT ${BASE_COLUMNS}, ${BALANCE_EXPRESSION}
      FROM accounts
      WHERE id = $1 AND user_id = $2
    `;
    const { rows } = await pool.query<AccountWithBalanceRow>(query, [
      id,
      userId,
    ]);
    return rows[0] ?? null;
  }

  /**
   * The archived flag of an account the user owns, or null when they have no
   * such account. Deliberately skips the balance: this is the hot guard on
   * every transaction write, and it lets the caller tell "not found" (404)
   * apart from "archived" (409).
   */
  async findArchivedStatus(userId: string, id: string): Promise<boolean | null> {
    const query = `
      SELECT is_archived FROM accounts WHERE id = $1 AND user_id = $2
    `;
    const { rows } = await pool.query<{ is_archived: boolean }>(query, [
      id,
      userId,
    ]);
    return rows[0]?.is_archived ?? null;
  }

  /**
   * Whether an ACTIVE account with this name already exists for the user.
   * `excludeId` skips the row being updated. Mirrors the partial unique index,
   * which only covers non-archived rows.
   */
  async existsActiveByNameForUser(
    userId: string,
    name: string,
    excludeId: string | null = null,
  ): Promise<boolean> {
    const query = `
      SELECT EXISTS(
        SELECT 1 FROM accounts
        WHERE user_id = $1
          AND LOWER(name) = LOWER($2)
          AND is_archived = FALSE
          AND ($3::uuid IS NULL OR id <> $3)
      ) AS exists
    `;
    const { rows } = await pool.query<{ exists: boolean }>(query, [
      userId,
      name,
      excludeId,
    ]);
    return rows[0].exists;
  }

  async create(
    userId: string,
    payload: CreateAccountRequest,
  ): Promise<AccountWithBalanceRow> {
    const query = `
      INSERT INTO accounts (user_id, name, type, initial_balance, created_at, updated_at)
      VALUES ($1, $2, $3, $4, NOW(), NOW())
      RETURNING ${RETURNING_COLUMNS}
    `;
    const { rows } = await pool.query<AccountWithBalanceRow>(query, [
      userId,
      payload.name,
      payload.type,
      payload.initialBalance ?? 0,
    ]);
    return rows[0];
  }

  async updateById(
    id: string,
    userId: string,
    payload: UpdateAccountRequest,
  ): Promise<AccountWithBalanceRow | null> {
    const fields: string[] = [];
    const values: unknown[] = [];

    if (payload.name !== undefined) {
      values.push(payload.name);
      fields.push(`name = $${values.length}`);
    }

    if (payload.type !== undefined) {
      values.push(payload.type);
      fields.push(`type = $${values.length}`);
    }

    if (payload.initialBalance !== undefined) {
      values.push(payload.initialBalance);
      fields.push(`initial_balance = $${values.length}`);
    }

    if (payload.isArchived !== undefined) {
      values.push(payload.isArchived);
      fields.push(`is_archived = $${values.length}`);
    }

    if (fields.length === 0) {
      throw new ValidationError("No fields provided for update");
    }

    const query = `
      UPDATE accounts
      SET ${fields.join(", ")}, updated_at = NOW()
      WHERE id = $${values.length + 1} AND user_id = $${values.length + 2}
      RETURNING ${RETURNING_COLUMNS}
    `;

    const { rows } = await pool.query<AccountWithBalanceRow>(query, [
      ...values,
      id,
      userId,
    ]);
    return rows[0] ?? null;
  }

  /**
   * Soft delete. Intentionally has no `AND is_archived = FALSE`: with it,
   * re-archiving would return null and surface as a misleading 404.
   */
  async archiveById(
    id: string,
    userId: string,
  ): Promise<AccountDatabaseRow | null> {
    const query = `
      UPDATE accounts
      SET is_archived = TRUE, updated_at = NOW()
      WHERE id = $1 AND user_id = $2
      RETURNING ${BASE_COLUMNS}
    `;
    const { rows } = await pool.query<AccountDatabaseRow>(query, [id, userId]);
    return rows[0] ?? null;
  }
}
