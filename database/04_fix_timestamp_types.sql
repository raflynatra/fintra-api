-- ============================================================================
-- Fintra API - Migration
-- File: 04_fix_timestamp_types.sql
-- Description: Standardize all timestamp columns to TIMESTAMPTZ (with timezone)
--              for consistency across tables. Run this on existing databases.
--              Fresh installs using 01_ and 03_ already use TIMESTAMPTZ.
-- ============================================================================

BEGIN;

ALTER TABLE users
  ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE TIMESTAMPTZ USING updated_at AT TIME ZONE 'UTC';

ALTER TABLE transactions
  ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE TIMESTAMPTZ USING updated_at AT TIME ZONE 'UTC';

COMMIT;
