-- ============================================================================
-- Fintra API - Migration
-- File: 06_add_oauth_to_users.sql
-- Description: Support Google OAuth login alongside email/password.
--              - password becomes nullable (OAuth-only accounts have none)
--              - add oauth_provider / oauth_provider_id
--              - unique index on (oauth_provider, oauth_provider_id) so one
--                Google account maps to exactly one user
-- ============================================================================

BEGIN;

ALTER TABLE users ALTER COLUMN password DROP NOT NULL;

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS oauth_provider VARCHAR(20)
    CHECK (oauth_provider IN ('google')),
  ADD COLUMN IF NOT EXISTS oauth_provider_id VARCHAR(255);

CREATE UNIQUE INDEX IF NOT EXISTS uq_users_oauth_provider_id
  ON users (oauth_provider, oauth_provider_id)
  WHERE oauth_provider IS NOT NULL AND oauth_provider_id IS NOT NULL;

COMMIT;
