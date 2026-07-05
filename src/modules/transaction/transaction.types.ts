export type TransactionType = "income" | "expense";

export interface TransactionDatabaseRow {
  id: string;
  user_id: string;
  type: TransactionType;
  amount: string; // node-postgres returns DECIMAL as string
  category: string;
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
  category: string;
  description: string | null;
  date: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTransactionRequest {
  type: TransactionType;
  amount: number;
  category: string;
  description?: string;
  date?: string;
}

export interface UpdateTransactionRequest {
  type?: TransactionType;
  amount?: number;
  category?: string;
  description?: string;
  date?: string;
}

export interface ListTransactionsQuery {
  page?: string;
  size?: string;
  type?: TransactionType;
  category?: string;
  dateFrom?: string;
  dateTo?: string;
  amountMin?: string;
  amountMax?: string;
}

export interface TransactionFilters {
  type?: TransactionType;
  category?: string;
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
  category: string;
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
