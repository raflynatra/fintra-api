import { BudgetRepository } from "./budget.repository";
import { CategoryRepository } from "@/modules/category";
import {
  BudgetNotFoundError,
  BudgetAlreadyExistsError,
  CategoryNotFoundError,
} from "@/error";
import { logError, logWarn } from "@/configs";
import { mapToResponse, getPeriodBounds, firstOfMonth } from "./budget.utils";
import {
  BudgetResponse,
  BudgetProgress,
  BudgetDatabaseRow,
  CreateBudgetRequest,
  BudgetFilters,
} from "./budget.types";

/**
 * Budget Service
 * CRUD plus spend-vs-limit progress. Composes CategoryRepository to validate
 * that a budget's category actually exists before creating it.
 */
export class BudgetService {
  private budgetRepo: BudgetRepository;
  private categoryRepo: CategoryRepository;

  constructor() {
    this.budgetRepo = new BudgetRepository();
    this.categoryRepo = new CategoryRepository();
  }

  async list(
    userId: string,
    filters: BudgetFilters,
  ): Promise<BudgetResponse[]> {
    try {
      const rows = await this.budgetRepo.findAll(userId, filters);
      return rows.map(mapToResponse);
    } catch (error) {
      logError("Failed to list budgets", error, { userId });
      throw error;
    }
  }

  async get(id: string, userId: string): Promise<BudgetResponse> {
    return mapToResponse(await this.getRow(id, userId));
  }

  async create(
    userId: string,
    payload: CreateBudgetRequest,
  ): Promise<BudgetResponse> {
    try {
      const categoryId = payload.categoryId ?? null;
      const periodStart = firstOfMonth(payload.periodStart);

      if (categoryId !== null) {
        const categoryExists = await this.categoryRepo.existsByIdForUser(
          userId,
          categoryId,
        );
        if (!categoryExists) {
          logWarn("Create budget failed - unknown category", {
            userId,
            categoryId,
          });
          throw new CategoryNotFoundError("Budget category does not exist");
        }
      }

      const duplicate = await this.budgetRepo.existsForPeriod(
        userId,
        categoryId,
        periodStart,
      );
      if (duplicate) {
        logWarn("Create budget failed - duplicate period", {
          userId,
          categoryId,
          periodStart,
        });
        throw new BudgetAlreadyExistsError();
      }

      const row = await this.budgetRepo.create(userId, {
        categoryId,
        amount: payload.amount,
        periodStart,
      });
      return mapToResponse(row);
    } catch (error) {
      if (
        error instanceof CategoryNotFoundError ||
        error instanceof BudgetAlreadyExistsError
      ) {
        throw error;
      }
      logError("Create budget failed", error, { userId });
      throw error;
    }
  }

  async update(
    id: string,
    userId: string,
    amount: number,
  ): Promise<BudgetResponse> {
    try {
      const updated = await this.budgetRepo.updateAmount(id, userId, amount);
      if (!updated) {
        logWarn("Update budget failed - not found", { id, userId });
        throw new BudgetNotFoundError();
      }
      return mapToResponse(updated);
    } catch (error) {
      if (error instanceof BudgetNotFoundError) throw error;
      logError("Update budget failed", error, { id, userId });
      throw error;
    }
  }

  async delete(id: string, userId: string): Promise<void> {
    try {
      const deleted = await this.budgetRepo.deleteById(id, userId);
      if (!deleted) {
        logWarn("Delete budget failed - not found", { id, userId });
        throw new BudgetNotFoundError();
      }
    } catch (error) {
      if (error instanceof BudgetNotFoundError) throw error;
      logError("Delete budget failed", error, { id, userId });
      throw error;
    }
  }

  /**
   * Progress for a single budget.
   */
  async getProgress(id: string, userId: string): Promise<BudgetProgress> {
    const row = await this.getRow(id, userId);
    return this.computeProgress(userId, row);
  }

  /**
   * Progress for every budget matching the filters.
   */
  async listProgress(
    userId: string,
    filters: BudgetFilters,
  ): Promise<BudgetProgress[]> {
    try {
      const rows = await this.budgetRepo.findAll(userId, filters);
      return Promise.all(rows.map((row) => this.computeProgress(userId, row)));
    } catch (error) {
      logError("Failed to compute budget progress", error, { userId });
      throw error;
    }
  }

  private async getRow(
    id: string,
    userId: string,
  ): Promise<BudgetDatabaseRow> {
    const row = await this.budgetRepo.findById(id, userId);
    if (!row) {
      logWarn("Budget not found", { id, userId });
      throw new BudgetNotFoundError();
    }
    return row;
  }

  private async computeProgress(
    userId: string,
    row: BudgetDatabaseRow,
  ): Promise<BudgetProgress> {
    const budget = mapToResponse(row);
    const { start, end } = getPeriodBounds(budget.periodStart, budget.periodType);
    const spent = await this.budgetRepo.getSpend(
      userId,
      budget.categoryId,
      start,
      end,
    );

    const remaining = Math.round((budget.amount - spent) * 100) / 100;
    const percentUsed =
      budget.amount > 0
        ? Math.round((spent / budget.amount) * 10000) / 100
        : 0;

    return {
      ...budget,
      spent,
      remaining,
      percentUsed,
      isOverBudget: spent > budget.amount,
    };
  }
}
