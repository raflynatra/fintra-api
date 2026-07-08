-- ============================================================================
-- Fintra API - Migration
-- File: 04_fix_timestamp_types.sql
-- Description: Standardize timestamp columns to TIMESTAMPTZ (with timezone).
--              Intended for databases created before 01_/03_ used TIMESTAMPTZ.
--
--              Each ALTER is guarded so it only runs when the column is still
--              `timestamp without time zone`. This makes the migration a no-op
--              on fresh installs (already TIMESTAMPTZ), where an unguarded
--              `... AT TIME ZONE 'UTC'` under a non-UTC session would otherwise
--              shift the stored values.
-- ============================================================================

BEGIN;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'users'
      AND column_name = 'created_at'
      AND data_type = 'timestamp without time zone'
  ) THEN
    ALTER TABLE users
      ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC',
      ALTER COLUMN updated_at TYPE TIMESTAMPTZ USING updated_at AT TIME ZONE 'UTC';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'transactions'
      AND column_name = 'created_at'
      AND data_type = 'timestamp without time zone'
  ) THEN
    ALTER TABLE transactions
      ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC',
      ALTER COLUMN updated_at TYPE TIMESTAMPTZ USING updated_at AT TIME ZONE 'UTC';
  END IF;
END $$;

COMMIT;
