export type BudgetPeriodType = "monthly";

export interface BudgetDatabaseRow {
  id: string;
  user_id: string;
  category_id: string | null; // null = overall budget
  category_name: string | null; // from LEFT JOIN categories
  amount: string; // node-postgres returns DECIMAL as string
  period_type: BudgetPeriodType;
  period_start: Date;
  created_at: Date;
  updated_at: Date;
}

export interface BudgetResponse {
  id: string;
  categoryId: string | null;
  category: string | null; // resolved category name
  amount: number;
  periodType: BudgetPeriodType;
  periodStart: string; // YYYY-MM-DD
  createdAt: string;
  updatedAt: string;
}

export interface CreateBudgetRequest {
  categoryId?: string | null;
  amount: number;
  periodStart: string; // any day in the target month; normalized to the 1st
}

export interface UpdateBudgetRequest {
  amount: number;
}

export interface BudgetFilters {
  periodStart?: string;
}

export interface BudgetProgress extends BudgetResponse {
  spent: number;
  remaining: number;
  percentUsed: number;
  isOverBudget: boolean;
}
