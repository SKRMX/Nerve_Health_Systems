-- 008_account_deletion_requests.sql
-- A verified, auditable initiation workflow. No automatic deletion of medical records.
-- Support must process each request under applicable medical-record retention duties.
BEGIN;
CREATE TABLE IF NOT EXISTS nerve.account_deletion_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text REFERENCES public."user"(id) ON DELETE SET NULL,
  clinic_id uuid REFERENCES public.clinics(id) ON DELETE SET NULL,
  account_email text NOT NULL CHECK (length(account_email) BETWEEN 3 AND 240),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','in_review','completed','rejected')),
  requested_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  CHECK (resolved_at IS NULL OR status IN ('completed','rejected'))
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_nerve_account_deletion_pending
 ON nerve.account_deletion_requests(user_id) WHERE status='pending';
CREATE INDEX IF NOT EXISTS idx_nerve_account_deletion_status
 ON nerve.account_deletion_requests(status,requested_at DESC);
COMMIT;
