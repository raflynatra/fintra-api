import { CategoryRepository } from "./category.repository";
import { CategoryNotFoundError, CategoryAlreadyExistsError } from "@/error";
import { logError, logWarn } from "@/configs";
import { mapToResponse } from "./category.utils";
import {
  CategoryResponse,
  CategoryType,
  CreateCategoryRequest,
} from "./category.types";

/**
 * Category Service
 * Business logic for the category lookup (system defaults + user categories).
 */
export class CategoryService {
  private categoryRepo: CategoryRepository;

  constructor() {
    this.categoryRepo = new CategoryRepository();
  }

  async list(userId: string, type?: CategoryType): Promise<CategoryResponse[]> {
    try {
      const rows = await this.categoryRepo.findAllForUser(userId, type);
      return rows.map(mapToResponse);
    } catch (error) {
      logError("Failed to list categories", error, { userId });
      throw error;
    }
  }

  async create(
    userId: string,
    payload: CreateCategoryRequest,
  ): Promise<CategoryResponse> {
    try {
      const exists = await this.categoryRepo.existsForUser(
        userId,
        payload.name,
        payload.type,
      );
      if (exists) {
        logWarn("Create category failed - already exists", {
          userId,
          name: payload.name,
        });
        throw new CategoryAlreadyExistsError();
      }

      const row = await this.categoryRepo.create(
        userId,
        payload.name,
        payload.type,
      );
      return mapToResponse(row);
    } catch (error) {
      if (error instanceof CategoryAlreadyExistsError) throw error;
      logError("Create category failed", error, { userId });
      throw error;
    }
  }

  async delete(id: string, userId: string): Promise<void> {
    try {
      const deleted = await this.categoryRepo.deleteById(id, userId);
      if (!deleted) {
        logWarn("Delete category failed - not found", { id, userId });
        throw new CategoryNotFoundError();
      }
    } catch (error) {
      if (error instanceof CategoryNotFoundError) throw error;
      logError("Delete category failed", error, { id, userId });
      throw error;
    }
  }
}
