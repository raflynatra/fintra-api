import {
  TransactionDatabaseRow,
  TransactionResponse,
} from "./transaction.types";

/**
 * Map a raw database row to the API response shape.
 * Converts snake_case fields to camelCase and normalises amount/date types.
 */
export function mapToResponse(
  row: TransactionDatabaseRow,
): TransactionResponse {
  return {
    id: row.id,
    userId: row.user_id,
    type: row.type,
    amount: parseFloat(row.amount),
    categoryId: row.category_id,
    category: row.category_name,
    accountId: row.account_id,
    account: row.account_name,
    toAccountId: row.to_account_id,
    toAccount: row.to_account_name,
    description: row.description,
    date:
      row.date instanceof Date
        ? row.date.toISOString().split("T")[0]
        : String(row.date),
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}
