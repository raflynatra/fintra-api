-- ============================================================================
-- Fintra API - Migration
-- File: 07_create_categories_table.sql
-- Description: Category lookup for transactions and budgets. Rows with a NULL
--              user_id are shared system defaults; rows with a user_id are that
--              user's custom categories.
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE, -- NULL = system default
  name VARCHAR(100) NOT NULL,
  type VARCHAR(10) NOT NULL CHECK (type IN ('income', 'expense')),
  is_system BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Case-insensitive uniqueness: once per user, and once globally for system rows.
CREATE UNIQUE INDEX IF NOT EXISTS uq_categories_user
  ON categories (user_id, LOWER(name), type)
  WHERE user_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_categories_system
  ON categories (LOWER(name), type)
  WHERE user_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_categories_user_id ON categories(user_id);

DROP TRIGGER IF EXISTS update_categories_updated_at ON categories;
CREATE TRIGGER update_categories_updated_at
BEFORE UPDATE ON categories
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();

-- Seed common system categories (only if none exist yet — idempotent).
INSERT INTO categories (name, type, is_system)
SELECT seed.name, seed.type, TRUE
FROM (
  VALUES
    ('Salary', 'income'),
    ('Business', 'income'),
    ('Investments', 'income'),
    ('Other Income', 'income'),
    ('Groceries', 'expense'),
    ('Dining', 'expense'),
    ('Transport', 'expense'),
    ('Utilities', 'expense'),
    ('Rent', 'expense'),
    ('Health', 'expense'),
    ('Entertainment', 'expense'),
    ('Shopping', 'expense'),
    ('Education', 'expense'),
    ('Other Expense', 'expense')
) AS seed(name, type)
WHERE NOT EXISTS (SELECT 1 FROM categories WHERE is_system = TRUE);

-- Now that categories exists, attach the transactions FK (column added in 03).
-- Deleting a category leaves its transactions uncategorized rather than removing them.
ALTER TABLE transactions
  DROP CONSTRAINT IF EXISTS fk_transactions_category;
ALTER TABLE transactions
  ADD CONSTRAINT fk_transactions_category
  FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL;

COMMIT;
