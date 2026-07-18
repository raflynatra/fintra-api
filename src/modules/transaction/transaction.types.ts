/**
 * A `transfer` moves money between two of the user's own accounts. It is
 * neither income nor spend, so aggregate queries must exclude it.
 *
 * Note CategoryType stays "income" | "expense": transfers carry no category,
 * so the two unions legitimately diverge — don't collapse them into one.
 */
export type TransactionType = "income" | "expense" | "transfer";

export interface TransactionDatabaseRow {
  id: string;
  user_id: string;
  type: TransactionType;
  amount: string; // node-postgres returns DECIMAL as string
  category_id: string | null;
  category_name: string | null; // from LEFT JOIN categories
  account_id: string;
  account_name: string | null; // from LEFT JOIN accounts
  to_account_id: string | null; // set only when type = 'transfer'
  to_account_name: string | null;
  description: string | null;
  date: Date;
  created_at: Date;
  updated_at: Date;
}

export interface TransactionResponse {
  id: string;
  userId: string;
  type: TransactionType;
  amount: number;
  categoryId: string | null;
  category: string | null; // resolved category name
  accountId: string;
  account: string | null; // resolved account name
  toAccountId: string | null;
  toAccount: string | null;
  description: string | null;
  date: string;
  createdAt: string;
  updatedAt: string;
}

interface TransactionRequestBase {
  amount: number;
  accountId: string;
  description?: string;
  date?: string;
}

export interface CreateIncomeExpenseRequest extends TransactionRequestBase {
  type: "income" | "expense";
  categoryId?: string | null;
  toAccountId?: undefined;
}

export interface CreateTransferRequest extends TransactionRequestBase {
  type: "transfer";
  toAccountId: string;
  categoryId?: undefined;
}

export type CreateTransactionRequest =
  | CreateIncomeExpenseRequest
  | CreateTransferRequest;

export interface UpdateTransactionRequest {
  type?: TransactionType;
  amount?: number;
  categoryId?: string | null;
  accountId?: string;
  toAccountId?: string;
  description?: string;
  date?: string;
}

export interface ListTransactionsQuery {
  page?: string;
  size?: string;
  type?: TransactionType;
  categoryId?: string;
  accountId?: string;
  dateFrom?: string;
  dateTo?: string;
  amountMin?: string;
  amountMax?: string;
}

export interface TransactionFilters {
  type?: TransactionType;
  categoryId?: string;
  accountId?: string;
  dateFrom?: string;
  dateTo?: string;
  amountMin?: number;
  amountMax?: number;
  page: number;
  size: number;
}

export interface TransactionSummary {
  totalIncome: number;
  totalExpense: number;
  balance: number;
}

export interface CategorySummary {
  categoryId: string | null;
  category: string | null;
  type: Exclude<TransactionType, "transfer">; // transfers are excluded by the query
  total: number;
  count: number;
}

export interface MonthlyTrend {
  month: string;
  income: number;
  expense: number;
  balance: number;
}
