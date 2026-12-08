-- 007_team_invitations.sql
-- One-time, email-bound invitations for clinic employees.
-- Never expose tokens in list endpoints. Only SHA-256 hashes are persisted.
BEGIN;
CREATE TABLE IF NOT EXISTS nerve.team_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  invited_email text NOT NULL CHECK (length(invited_email) BETWEEN 5 AND 240),
  role text NOT NULL CHECK (role IN ('doctor','receptionist')),
  token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  created_by text NOT NULL REFERENCES public."user"(id) ON DELETE RESTRICT,
  accepted_by text REFERENCES public."user"(id) ON DELETE SET NULL,
  expires_at timestamptz NOT NULL,
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (accepted_at IS NULL OR revoked_at IS NULL)
);
CREATE INDEX IF NOT EXISTS idx_nerve_team_invitations_clinic
  ON nerve.team_invitations(clinic_id,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_nerve_team_invitations_email
  ON nerve.team_invitations(invited_email,expires_at);
COMMIT;
