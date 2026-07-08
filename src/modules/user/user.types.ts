export interface CreateUserRequest {
  name: string;
  email: string;
  password?: string;
}

export interface UpdateUserRequest {
  name?: string;
  email?: string;
}

export interface UserResponse {
  id: string;
  email: string;
  name: string;
  createdAt: string;
}

export type OAuthProvider = "google";

export interface UserDatabaseRow {
  id: string;
  email: string;
  name: string;
  password: string | null; // null for OAuth-only accounts
  oauth_provider: OAuthProvider | null;
  oauth_provider_id: string | null;
  created_at: Date;
  updated_at: Date;
  is_deleted: boolean;
}
