BEGIN;
ALTER TABLE outbox_webhook_events ADD COLUMN IF NOT EXISTS next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
CREATE INDEX IF NOT EXISTS idx_outbox_due ON outbox_webhook_events (next_attempt_at, created_at)
    WHERE delivery_status = 'PENDING';
COMMIT;
