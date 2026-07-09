import { TransactionRepository } from "./transaction.repository";
import { CategoryRepository } from "@/modules/category";
import { TransactionNotFoundError, CategoryNotFoundError } from "@/error";
import { logError, logWarn } from "@/configs";
import { calculatePagination, PaginationMetadata } from "@/utils";
import { mapToResponse } from "./transaction.utils";
import {
  TransactionResponse,
  CreateTransactionRequest,
  UpdateTransactionRequest,
  TransactionFilters,
  TransactionSummary,
  CategorySummary,
  MonthlyTrend,
} from "./transaction.types";

/**
 * Transaction Service
 * Handles all business logic for income and expense transactions
 */
export class TransactionService {
  private transactionRepo: TransactionRepository;
  private categoryRepo: CategoryRepository;

  constructor() {
    this.transactionRepo = new TransactionRepository();
    this.categoryRepo = new CategoryRepository();
  }

  /**
   * Ensure a referenced category exists and is visible to the user.
   * A null/undefined categoryId means "uncategorized" and needs no check.
   */
  private async assertCategory(
    userId: string,
    categoryId?: string | null,
  ): Promise<void> {
    if (!categoryId) return;
    const exists = await this.categoryRepo.existsByIdForUser(
      userId,
      categoryId,
    );
    if (!exists) {
      logWarn("Transaction category not found", { userId, categoryId });
      throw new CategoryNotFoundError("Transaction category does not exist");
    }
  }

  /**
   * Get paginated transactions for a user with optional filters
   *
   * @param filters - Pagination and filter options (type, category, date range, amount range)
   * @returns Matching transactions for the current page and pagination metadata
   */
  async getAll(
    userId: string,
    filters: TransactionFilters,
  ): Promise<{
    transactions: TransactionResponse[];
    pagination: PaginationMetadata;
  }> {
    try {
      const { rows, total } = await this.transactionRepo.findAll(
        userId,
        filters,
      );
      const pagination = calculatePagination(filters.page, filters.size, total);
      return {
        transactions: rows.map(mapToResponse),
        pagination,
      };
    } catch (error) {
      logError("Failed to fetch transactions", error, { userId });
      throw error;
    }
  }

  /**
   * Get a single transaction by ID
   *
   * @throws TransactionNotFoundError if the transaction does not exist or belongs to another user
   */
  async get(id: string, userId: string): Promise<TransactionResponse> {
    try {
      const transaction = await this.transactionRepo.findById(id, userId);

      if (!transaction) {
        logWarn("Get transaction failed - not found", { id, userId });
        throw new TransactionNotFoundError("Transaction not found");
      }

      return mapToResponse(transaction);
    } catch (error) {
      if (error instanceof TransactionNotFoundError) throw error;
      logError("Get transaction failed - unexpected error", error, {
        id,
        userId,
      });
      throw error;
    }
  }

  /**
   * Create a new transaction for a user
   *
   * @returns The newly created transaction
   */
  async create(
    userId: string,
    payload: CreateTransactionRequest,
  ): Promise<TransactionResponse> {
    try {
      await this.assertCategory(userId, payload.categoryId);
      const transaction = await this.transactionRepo.create(userId, payload);
      return mapToResponse(transaction);
    } catch (error) {
      if (error instanceof CategoryNotFoundError) throw error;
      logError("Create transaction failed", error, { userId });
      throw error;
    }
  }

  /**
   * Update an existing transaction
   *
   * @throws TransactionNotFoundError if the transaction does not exist or belongs to another user
   */
  async update(
    id: string,
    userId: string,
    payload: UpdateTransactionRequest,
  ): Promise<TransactionResponse> {
    try {
      await this.assertCategory(userId, payload.categoryId);
      const updated = await this.transactionRepo.updateById(id, userId, payload);

      if (!updated) {
        logWarn("Update transaction failed - not found", { id, userId });
        throw new TransactionNotFoundError("Transaction not found");
      }

      return mapToResponse(updated);
    } catch (error) {
      if (
        error instanceof TransactionNotFoundError ||
        error instanceof CategoryNotFoundError
      ) {
        throw error;
      }
      logError("Update transaction failed - unexpected error", error, {
        id,
        userId,
      });
      throw error;
    }
  }

  /**
   * Delete a transaction
   *
   * @throws TransactionNotFoundError if the transaction does not exist or belongs to another user
   */
  async delete(id: string, userId: string): Promise<void> {
    try {
      const deleted = await this.transactionRepo.deleteById(id, userId);

      if (!deleted) {
        logWarn("Delete transaction failed - not found", { id, userId });
        throw new TransactionNotFoundError("Transaction not found");
      }
    } catch (error) {
      if (error instanceof TransactionNotFoundError) throw error;
      logError("Delete transaction failed - unexpected error", error, {
        id,
        userId,
      });
      throw error;
    }
  }

  /**
   * Get all-time income, expense totals and balance for a user
   */
  async getSummary(userId: string): Promise<TransactionSummary> {
    try {
      return await this.transactionRepo.getSummary(userId);
    } catch (error) {
      logError("Get summary failed", error, { userId });
      throw error;
    }
  }

  /**
   * Get income, expense totals and balance within a date range
   *
   * @param dateFrom - Start date in YYYY-MM-DD format (inclusive)
   * @param dateTo - End date in YYYY-MM-DD format (inclusive)
   */
  async getSummaryByDateRange(
    userId: string,
    dateFrom: string,
    dateTo: string,
  ): Promise<TransactionSummary> {
    try {
      return await this.transactionRepo.getSummaryByDateRange(
        userId,
        dateFrom,
        dateTo,
      );
    } catch (error) {
      logError("Get date range summary failed", error, {
        userId,
        dateFrom,
        dateTo,
      });
      throw error;
    }
  }

  /**
   * Get per-category totals and transaction counts, ordered by total descending
   */
  async getCategorySummary(userId: string): Promise<CategorySummary[]> {
    try {
      return await this.transactionRepo.getCategorySummary(userId);
    } catch (error) {
      logError("Get category summary failed", error, { userId });
      throw error;
    }
  }

  /**
   * Get monthly income, expense and balance aggregates
   *
   * @param months - Number of months to include, counting back from the current month
   */
  async getMonthlyTrend(
    userId: string,
    months: number,
  ): Promise<MonthlyTrend[]> {
    try {
      return await this.transactionRepo.getMonthlyTrend(userId, months);
    } catch (error) {
      logError("Get monthly trend failed", error, { userId, months });
      throw error;
    }
  }
}
