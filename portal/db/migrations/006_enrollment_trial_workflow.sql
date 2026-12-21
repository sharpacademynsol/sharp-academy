-- Migration 006: Enrollment, Fee Verification & Trial Access Workflow
-- Note: SQLite ALTER TABLE ADD COLUMN is applied idempotently via migration runner.
ALTER TABLE registrations ADD COLUMN enrollment_type TEXT NOT NULL DEFAULT 'full';
ALTER TABLE registrations ADD COLUMN trial_expires_at TEXT;
ALTER TABLE registrations ADD COLUMN approved_at TEXT;
ALTER TABLE registrations ADD COLUMN approved_by TEXT;
