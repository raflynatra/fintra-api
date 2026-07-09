import {
  BudgetDatabaseRow,
  BudgetResponse,
  BudgetPeriodType,
} from "./budget.types";

function iso(date: Date): string {
  return date.toISOString().split("T")[0];
}

function toDateString(date: Date | string): string {
  return date instanceof Date ? iso(date) : String(date);
}

/**
 * Map a raw budget row to the API response shape.
 */
export function mapToResponse(row: BudgetDatabaseRow): BudgetResponse {
  return {
    id: row.id,
    categoryId: row.category_id,
    category: row.category_name,
    amount: parseFloat(row.amount),
    periodType: row.period_type,
    periodStart: toDateString(row.period_start),
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

/**
 * Normalize any date within a month to the first day of that month (YYYY-MM-DD).
 */
export function firstOfMonth(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  return iso(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)));
}

/**
 * First and last day (YYYY-MM-DD) of the period that contains periodStart.
 * Only "monthly" is supported for now.
 */
export function getPeriodBounds(
  periodStart: string,
  _periodType: BudgetPeriodType,
): { start: string; end: string } {
  const d = new Date(`${periodStart}T00:00:00Z`);
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth();
  const start = new Date(Date.UTC(year, month, 1));
  const end = new Date(Date.UTC(year, month + 1, 0)); // day 0 of next month
  return { start: iso(start), end: iso(end) };
}
