export type AccountType = "cash" | "bank" | "ewallet" | "credit_card";

export interface AccountDatabaseRow {
  id: string;
  user_id: string;
  name: string;
  type: AccountType;
  initial_balance: string; // node-postgres returns DECIMAL as string
  is_archived: boolean;
  created_at: Date;
  updated_at: Date;
}

/**
 * An account row from a query that also derives the current balance.
 * The balance is cast to float in SQL, so it arrives as a number.
 */
export interface AccountWithBalanceRow extends AccountDatabaseRow {
  balance: number;
}

export interface AccountResponse {
  id: string;
  name: string;
  type: AccountType;
  initialBalance: number;
  balance: number; // initial_balance + every movement in or out
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateAccountRequest {
  name: string;
  type: AccountType;
  initialBalance?: number;
}

export interface UpdateAccountRequest {
  name?: string;
  type?: AccountType;
  initialBalance?: number;
  isArchived?: boolean; // false un-archives
}

export interface AccountFilters {
  includeArchived: boolean;
}
