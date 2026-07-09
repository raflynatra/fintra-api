export type CategoryType = "income" | "expense";

export interface CategoryDatabaseRow {
  id: string;
  user_id: string | null; // null = system default category
  name: string;
  type: CategoryType;
  is_system: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface CategoryResponse {
  id: string;
  name: string;
  type: CategoryType;
  isSystem: boolean;
  createdAt: string;
}

export interface CreateCategoryRequest {
  name: string;
  type: CategoryType;
}
