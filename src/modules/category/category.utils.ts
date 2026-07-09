import { CategoryDatabaseRow, CategoryResponse } from "./category.types";

/**
 * Map a raw category row to the API response shape.
 */
export function mapToResponse(row: CategoryDatabaseRow): CategoryResponse {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    isSystem: row.is_system,
    createdAt: row.created_at.toISOString(),
  };
}
