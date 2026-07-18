import { AccountWithBalanceRow, AccountResponse } from "./account.types";

/**
 * Map a raw account row (with its derived balance) to the API response shape.
 */
export function mapToResponse(row: AccountWithBalanceRow): AccountResponse {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    initialBalance: parseFloat(row.initial_balance),
    balance: row.balance,
    isArchived: row.is_archived,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}
