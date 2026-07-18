import { AccountRepository } from "./account.repository";
import { AccountNotFoundError, AccountAlreadyExistsError } from "@/error";
import { logError, logWarn } from "@/configs";
import { mapToResponse } from "./account.utils";
import {
  AccountResponse,
  AccountFilters,
  CreateAccountRequest,
  UpdateAccountRequest,
} from "./account.types";

/**
 * Account Service
 * CRUD over the user's accounts. Balances are derived by the repository on
 * read. Deletion is an archive (is_archived = TRUE) — history is never lost.
 */
export class AccountService {
  private accountRepo: AccountRepository;

  constructor() {
    this.accountRepo = new AccountRepository();
  }

  /**
   * List the user's accounts, each with its derived current balance.
   */
  async list(
    userId: string,
    filters: AccountFilters,
  ): Promise<AccountResponse[]> {
    try {
      const rows = await this.accountRepo.findAllForUser(userId, filters);
      return rows.map(mapToResponse);
    } catch (error) {
      logError("Failed to fetch accounts", error, { userId });
      throw error;
    }
  }

  /**
   * Get a single account by ID
   *
   * @throws AccountNotFoundError if the account does not exist or belongs to another user
   */
  async get(id: string, userId: string): Promise<AccountResponse> {
    try {
      const row = await this.accountRepo.findById(id, userId);

      if (!row) {
        logWarn("Get account failed - not found", { id, userId });
        throw new AccountNotFoundError();
      }

      return mapToResponse(row);
    } catch (error) {
      if (error instanceof AccountNotFoundError) throw error;
      logError("Get account failed - unexpected error", error, { id, userId });
      throw error;
    }
  }

  /**
   * Create a new account for a user
   *
   * @throws AccountAlreadyExistsError if an active account already uses the name
   */
  async create(
    userId: string,
    payload: CreateAccountRequest,
  ): Promise<AccountResponse> {
    try {
      const exists = await this.accountRepo.existsActiveByNameForUser(
        userId,
        payload.name,
      );

      if (exists) {
        logWarn("Create account failed - already exists", {
          userId,
          name: payload.name,
        });
        throw new AccountAlreadyExistsError();
      }

      const row = await this.accountRepo.create(userId, payload);
      return mapToResponse(row);
    } catch (error) {
      if (error instanceof AccountAlreadyExistsError) throw error;
      logError("Create account failed", error, { userId });
      throw error;
    }
  }

  /**
   * Update an existing account. Passing isArchived: false un-archives it.
   *
   * @throws AccountNotFoundError if the account does not exist or belongs to another user
   * @throws AccountAlreadyExistsError if the resulting name collides with an active account
   */
  async update(
    id: string,
    userId: string,
    payload: UpdateAccountRequest,
  ): Promise<AccountResponse> {
    try {
      const existing = await this.accountRepo.findById(id, userId);

      if (!existing) {
        logWarn("Update account failed - not found", { id, userId });
        throw new AccountNotFoundError();
      }

      // The unique index only covers active rows, so renaming *or* un-archiving
      // can collide. Check first so this returns 409 rather than a raw 23505.
      const nextName = payload.name ?? existing.name;
      const nextArchived = payload.isArchived ?? existing.is_archived;

      if (!nextArchived) {
        const clash = await this.accountRepo.existsActiveByNameForUser(
          userId,
          nextName,
          id,
        );
        if (clash) {
          logWarn("Update account failed - name already in use", {
            id,
            userId,
            name: nextName,
          });
          throw new AccountAlreadyExistsError();
        }
      }

      const updated = await this.accountRepo.updateById(id, userId, payload);

      if (!updated) {
        logWarn("Update account failed - not found", { id, userId });
        throw new AccountNotFoundError();
      }

      return mapToResponse(updated);
    } catch (error) {
      if (
        error instanceof AccountNotFoundError ||
        error instanceof AccountAlreadyExistsError
      ) {
        throw error;
      }
      logError("Update account failed - unexpected error", error, {
        id,
        userId,
      });
      throw error;
    }
  }

  /**
   * Archive an account (soft delete), keeping its transaction history.
   *
   * @throws AccountNotFoundError if the account does not exist or belongs to another user
   */
  async archive(id: string, userId: string): Promise<void> {
    try {
      const archived = await this.accountRepo.archiveById(id, userId);

      if (!archived) {
        logWarn("Archive account failed - not found", { id, userId });
        throw new AccountNotFoundError();
      }
    } catch (error) {
      if (error instanceof AccountNotFoundError) throw error;
      logError("Archive account failed - unexpected error", error, {
        id,
        userId,
      });
      throw error;
    }
  }
}
