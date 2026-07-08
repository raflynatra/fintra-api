-- ============================================================================
-- Fintra API - Migration
-- File: 05_simplify_users_soft_delete.sql
-- Description: Simplify the user deletion model to a single is_deleted flag and
--              drop indexes that duplicate a UNIQUE constraint's implicit index.
--              - remove the redundant `status` column (is_deleted is the single
--                soft-delete flag; reads now filter on is_deleted = FALSE)
--              - drop idx_users_email  (duplicates email UNIQUE)
--              - drop idx_users_status (status column is being removed)
--              - drop idx_refresh_tokens_token_hash (duplicates uq_refresh_token_hash)
-- ============================================================================

BEGIN;

DROP INDEX IF EXISTS idx_users_email;
DROP INDEX IF EXISTS idx_users_status;

ALTER TABLE users DROP COLUMN IF EXISTS status;

DROP INDEX IF EXISTS idx_refresh_tokens_token_hash;

COMMIT;
