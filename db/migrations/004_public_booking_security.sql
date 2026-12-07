-- Public booking anti-abuse safeguards.
-- Only keyed hashes are stored, not patient phone numbers or IP addresses.
BEGIN;
CREATE TABLE IF NOT EXISTS nerve.public_booking_attempts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  fingerprint text NOT NULL CHECK (length(fingerprint)=64),
  attempted_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_nerve_public_booking_attempts_recent
 ON nerve.public_booking_attempts(fingerprint, attempted_at DESC);
COMMIT;
