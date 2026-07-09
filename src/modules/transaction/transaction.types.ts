export type TransactionType = "income" | "expense";

export interface TransactionDatabaseRow {
  id: string;
  user_id: string;
  type: TransactionType;
  amount: string; // node-postgres returns DECIMAL as string
  category_id: string | null;
  category_name: string | null; // from LEFT JOIN categories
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
  description: string | null;
  date: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTransactionRequest {
  type: TransactionType;
  amount: number;
  categoryId?: string | null;
  description?: string;
  date?: string;
}

export interface UpdateTransactionRequest {
  type?: TransactionType;
  amount?: number;
  categoryId?: string | null;
  description?: string;
  date?: string;
}

export interface ListTransactionsQuery {
  page?: string;
  size?: string;
  type?: TransactionType;
  categoryId?: string;
  dateFrom?: string;
  dateTo?: string;
  amountMin?: string;
  amountMax?: string;
}

export interface TransactionFilters {
  type?: TransactionType;
  categoryId?: string;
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
  type: TransactionType;
  total: number;
  count: number;
}

export interface MonthlyTrend {
  month: string;
  income: number;
  expense: number;
  balance: number;
}
