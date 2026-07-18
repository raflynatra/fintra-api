-- ============================================================================
-- Fintra API - Migration
-- File: 09_create_accounts_table.sql
-- Description: Accounts (wallets) that transactions are booked against, plus the
--              'transfer' transaction type. Balances are DERIVED, never stored:
--              current balance = initial_balance + SUM(movements). Accounts are
--              soft-deleted via is_archived; there is no hard delete.
-- ============================================================================

BEGIN;

-- ============================================================================
-- Accounts Table
-- ============================================================================
CREATE TABLE IF NOT EXISTS accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  type VARCHAR(20) NOT NULL DEFAULT 'cash'
    CHECK (type IN ('cash', 'bank', 'ewallet', 'credit_card')),
  initial_balance DECIMAL(15, 2) NOT NULL DEFAULT 0, -- may be negative (credit cards)
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Case-insensitive uniqueness among ACTIVE accounts only, so a user can archive
-- "BCA" and later create a fresh one. Archived duplicates are permitted.
CREATE UNIQUE INDEX IF NOT EXISTS uq_accounts_user_name
  ON accounts (user_id, LOWER(name))
  WHERE is_archived = FALSE;

CREATE INDEX IF NOT EXISTS idx_accounts_user_id ON accounts(user_id);
CREATE INDEX IF NOT EXISTS idx_accounts_user_active
  ON accounts(user_id) WHERE is_archived = FALSE;

DROP TRIGGER IF EXISTS update_accounts_updated_at ON accounts;
CREATE TRIGGER update_accounts_updated_at
BEFORE UPDATE ON accounts
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- Transactions: new columns (nullable for now — backfilled below)
-- ============================================================================
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS account_id UUID;
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS to_account_id UUID;

-- ============================================================================
-- Seed one default 'Cash' account per existing user, then backfill every
-- transaction that predates accounts. Must run before SET NOT NULL.
-- ============================================================================
INSERT INTO accounts (user_id, name, type, initial_balance)
SELECT u.id, 'Cash', 'cash', 0
FROM users u
WHERE NOT EXISTS (SELECT 1 FROM accounts a WHERE a.user_id = u.id);

UPDATE transactions t
SET account_id = (
  SELECT a.id
  FROM accounts a
  WHERE a.user_id = t.user_id
  ORDER BY a.created_at ASC, a.id ASC
  LIMIT 1
)
WHERE t.account_id IS NULL;

ALTER TABLE transactions ALTER COLUMN account_id SET NOT NULL;

-- ============================================================================
-- Foreign keys (deferred-FK idiom, as in 07). RESTRICT because accounts are
-- archived, never deleted — an account may not vanish out from under its history.
-- ============================================================================
ALTER TABLE transactions
  DROP CONSTRAINT IF EXISTS fk_transactions_account;
ALTER TABLE transactions
  ADD CONSTRAINT fk_transactions_account
  FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE RESTRICT;

ALTER TABLE transactions
  DROP CONSTRAINT IF EXISTS fk_transactions_to_account;
ALTER TABLE transactions
  ADD CONSTRAINT fk_transactions_to_account
  FOREIGN KEY (to_account_id) REFERENCES accounts(id) ON DELETE RESTRICT;

-- ============================================================================
-- Type CHECK: widen to include 'transfer'. The original was declared inline in
-- 03, so PostgreSQL auto-named it transactions_type_check; drop both names so
-- this file stays re-runnable.
-- ============================================================================
ALTER TABLE transactions DROP CONSTRAINT IF EXISTS transactions_type_check;
ALTER TABLE transactions DROP CONSTRAINT IF EXISTS chk_transactions_type;
ALTER TABLE transactions
  ADD CONSTRAINT chk_transactions_type
  CHECK (type IN ('income', 'expense', 'transfer'));

-- ============================================================================
-- Transfer shape invariant: a transfer moves money between two DIFFERENT
-- accounts and carries no category; anything else has no destination.
-- ============================================================================
ALTER TABLE transactions DROP CONSTRAINT IF EXISTS chk_transactions_transfer_shape;
ALTER TABLE transactions
  ADD CONSTRAINT chk_transactions_transfer_shape
  CHECK (
    (type <> 'transfer' AND to_account_id IS NULL)
    OR
    (type = 'transfer'
      AND to_account_id IS NOT NULL
      AND to_account_id <> account_id
      AND category_id IS NULL)
  );

-- ============================================================================
-- Indexes
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_transactions_account_id ON transactions(account_id);
CREATE INDEX IF NOT EXISTS idx_transactions_to_account_id
  ON transactions(to_account_id) WHERE to_account_id IS NOT NULL;

-- ============================================================================
-- Table Documentation
-- ============================================================================
COMMENT ON TABLE accounts IS 'Wallets/accounts money is held in. Balance is derived, never stored.';
COMMENT ON COLUMN accounts.user_id IS 'Owner of the account (FK to users)';
COMMENT ON COLUMN accounts.type IS 'Account kind: cash, bank, ewallet or credit_card';
COMMENT ON COLUMN accounts.initial_balance IS 'Opening balance; may be negative (e.g. credit cards)';
COMMENT ON COLUMN accounts.is_archived IS 'Soft delete — archived accounts are hidden and reject new transactions';
COMMENT ON COLUMN transactions.account_id IS 'Account the money moves from (expense/transfer) or into (income)';
COMMENT ON COLUMN transactions.to_account_id IS 'Destination account; NOT NULL only for type = transfer';
COMMENT ON COLUMN transactions.type IS 'income | expense | transfer. Aggregate queries must exclude transfer — it is neither income nor spend.';

COMMIT;
