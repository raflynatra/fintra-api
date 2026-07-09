-- ============================================================================
-- Fintra API - Migration
-- File: 08_create_budgets_table.sql
-- Description: Monthly spending budgets. category NULL = an overall budget for
--              the whole period; otherwise a per-category limit.
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS budgets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category_id UUID REFERENCES categories(id) ON DELETE CASCADE, -- NULL = overall budget
  amount DECIMAL(15, 2) NOT NULL CHECK (amount > 0),
  period_type VARCHAR(10) NOT NULL DEFAULT 'monthly' CHECK (period_type IN ('monthly')),
  period_start DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- One budget per period: unique per category, and a single overall budget
-- (category_id IS NULL) — enforced with two partial unique indexes since a
-- plain UNIQUE treats NULL category_id values as distinct.
CREATE UNIQUE INDEX IF NOT EXISTS uq_budgets_category_period
  ON budgets (user_id, category_id, period_type, period_start)
  WHERE category_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_budgets_overall_period
  ON budgets (user_id, period_type, period_start)
  WHERE category_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_budgets_user_id ON budgets(user_id);
CREATE INDEX IF NOT EXISTS idx_budgets_user_period ON budgets(user_id, period_start DESC);
CREATE INDEX IF NOT EXISTS idx_budgets_category_id ON budgets(category_id);

DROP TRIGGER IF EXISTS update_budgets_updated_at ON budgets;
CREATE TRIGGER update_budgets_updated_at
BEFORE UPDATE ON budgets
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();

COMMIT;
