import { TransactionRepository } from "./transaction.repository";
import { CategoryRepository } from "@/modules/category";
import { AccountRepository } from "@/modules/account";
import {
  BaseError,
  TransactionNotFoundError,
  CategoryNotFoundError,
  AccountNotFoundError,
  AccountArchivedError,
  TransferSameAccountError,
  TransferTypeImmutableError,
  ValidationError,
} from "@/error";
import { logError, logWarn } from "@/configs";
import { calculatePagination, PaginationMetadata } from "@/utils";
import { mapToResponse } from "./transaction.utils";
import {
  TransactionResponse,
  TransactionType,
  TransactionDatabaseRow,
  CreateTransactionRequest,
  UpdateTransactionRequest,
  TransactionFilters,
  TransactionSummary,
  CategorySummary,
  MonthlyTrend,
} from "./transaction.types";

/**
 * Transaction Service
 * Handles all business logic for income, expense and transfer transactions
 */
export class TransactionService {
  private transactionRepo: TransactionRepository;
  private categoryRepo: CategoryRepository;
  private accountRepo: AccountRepository;

  constructor() {
    this.transactionRepo = new TransactionRepository();
    this.categoryRepo = new CategoryRepository();
    this.accountRepo = new AccountRepository();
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
   * Ensure a referenced account exists, belongs to the user, and is still
   * active. Uses findArchivedStatus (a plain PK lookup) rather than a full read
   * so a write never pays for a balance computation.
   */
  private async assertAccount(userId: string, accountId: string): Promise<void> {
    const isArchived = await this.accountRepo.findArchivedStatus(
      userId,
      accountId,
    );

    if (isArchived === null) {
      logWarn("Transaction account not found", { userId, accountId });
      throw new AccountNotFoundError("Transaction account does not exist");
    }

    if (isArchived) {
      logWarn("Transaction account archived", { userId, accountId });
      throw new AccountArchivedError(
        "Cannot book a transaction against an archived account",
      );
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
   * Create a new transaction for a user.
   * A transfer must name two distinct, active accounts and carries no category.
   *
   * @returns The newly created transaction
   */
  async create(
    userId: string,
    payload: CreateTransactionRequest,
  ): Promise<TransactionResponse> {
    try {
      await this.assertAccount(userId, payload.accountId);

      if (payload.type === "transfer") {
        if (payload.toAccountId === payload.accountId) {
          logWarn("Create transfer failed - same account", { userId });
          throw new TransferSameAccountError();
        }
        await this.assertAccount(userId, payload.toAccountId);
      } else {
        await this.assertCategory(userId, payload.categoryId);
      }

      const transaction = await this.transactionRepo.create(userId, payload);
      return mapToResponse(transaction);
    } catch (error) {
      // Every typed error in @/error extends BaseError and is already
      // operational — only unexpected failures deserve an error log.
      if (error instanceof BaseError) throw error;
      logError("Create transaction failed", error, { userId });
      throw error;
    }
  }

  /**
   * Update an existing transaction. A transaction cannot be converted into or
   * out of a transfer — the shapes differ, so the conversion is ambiguous.
   *
   * @throws TransactionNotFoundError if the transaction does not exist or belongs to another user
   * @throws TransferTypeImmutableError if the update would change a transfer into another type, or vice versa
   */
  async update(
    id: string,
    userId: string,
    payload: UpdateTransactionRequest,
  ): Promise<TransactionResponse> {
    try {
      const existing = await this.transactionRepo.findById(id, userId);

      if (!existing) {
        logWarn("Update transaction failed - not found", { id, userId });
        throw new TransactionNotFoundError("Transaction not found");
      }

      this.assertTransferTypeUnchanged(existing.type, payload.type, {
        id,
        userId,
      });

      if (payload.accountId !== undefined) {
        await this.assertAccount(userId, payload.accountId);
      }

      const nextType = payload.type ?? existing.type;

      if (nextType === "transfer") {
        await this.assertTransferShape(id, userId, payload, existing);
      } else {
        if (payload.toAccountId !== undefined) {
          throw new ValidationError("Validation failed", [
            {
              field: "body.toAccountId",
              message: "toAccountId is only allowed on a transfer",
            },
          ]);
        }
        await this.assertCategory(userId, payload.categoryId);
      }

      const updated = await this.transactionRepo.updateById(id, userId, payload);

      if (!updated) {
        logWarn("Update transaction failed - not found", { id, userId });
        throw new TransactionNotFoundError("Transaction not found");
      }

      return mapToResponse(updated);
    } catch (error) {
      if (error instanceof BaseError) throw error;
      logError("Update transaction failed - unexpected error", error, {
        id,
        userId,
      });
      throw error;
    }
  }

  /**
   * A transfer and an income/expense are different shapes, so converting
   * between them is ambiguous (which account? which category?) and rejected.
   * Changing income to expense, or back, stays allowed.
   */
  private assertTransferTypeUnchanged(
    existingType: TransactionType,
    nextType: TransactionType | undefined,
    context: { id: string; userId: string },
  ): void {
    if (nextType === undefined || nextType === existingType) return;

    if (nextType === "transfer" || existingType === "transfer") {
      logWarn("Update transaction failed - transfer type is immutable", context);
      throw new TransferTypeImmutableError();
    }
  }

  /**
   * Validate the fields an update may touch on a transfer: no category, and a
   * destination that is owned, active, and distinct from the source.
   */
  private async assertTransferShape(
    id: string,
    userId: string,
    payload: UpdateTransactionRequest,
    existing: TransactionDatabaseRow,
  ): Promise<void> {
    if (payload.categoryId) {
      throw new ValidationError("Validation failed", [
        {
          field: "body.categoryId",
          message: "categoryId is not allowed on a transfer",
        },
      ]);
    }

    if (payload.toAccountId !== undefined) {
      await this.assertAccount(userId, payload.toAccountId);
    }

    const nextAccountId = payload.accountId ?? existing.account_id;
    const nextToAccountId = payload.toAccountId ?? existing.to_account_id;

    if (nextToAccountId === nextAccountId) {
      logWarn("Update transfer failed - same account", { id, userId });
      throw new TransferSameAccountError();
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
