-- Migration: Create refresh_tokens table
-- Stores hashed refresh tokens for rotation-based auth

BEGIN;

CREATE TABLE IF NOT EXISTS refresh_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL,           -- SHA-256 hash of the raw token (never store raw)
  expires_at TIMESTAMPTZ NOT NULL,
  revoked BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT uq_refresh_token_hash UNIQUE (token_hash)
);

-- Index for fast lookup by user (used during logout)
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user_id ON refresh_tokens(user_id);

-- Index for fast lookup by hash (used during /refresh)
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_token_hash ON refresh_tokens(token_hash);

-- Auto-cleanup: delete expired tokens older than 7 days
-- (Run this periodically via a cron job or pg_cron)
-- DELETE FROM refresh_tokens WHERE expires_at < NOW() - INTERVAL '7 days';

COMMIT;
