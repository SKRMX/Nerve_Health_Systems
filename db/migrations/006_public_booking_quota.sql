-- Per email or phone: at most two public reservations created in one day
-- and at most two on any one appointment day, across NERVE.
-- HMAC hashes preserve contact privacy in the quota ledger.
BEGIN;
CREATE TABLE IF NOT EXISTS nerve.public_booking_quota (
  appointment_id uuid PRIMARY KEY REFERENCES public.appointments(id) ON DELETE CASCADE,
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE RESTRICT,
  email_hash text NOT NULL CHECK (length(email_hash)=64),
  phone_hash text NOT NULL CHECK (length(phone_hash)=64),
  booked_day date NOT NULL,
  appointment_local_date date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_nerve_booking_quota_email_created
 ON nerve.public_booking_quota(email_hash,booked_day);
CREATE INDEX IF NOT EXISTS idx_nerve_booking_quota_phone_created
 ON nerve.public_booking_quota(phone_hash,booked_day);
CREATE INDEX IF NOT EXISTS idx_nerve_booking_quota_email_appointment
 ON nerve.public_booking_quota(email_hash,appointment_local_date);
CREATE INDEX IF NOT EXISTS idx_nerve_booking_quota_phone_appointment
 ON nerve.public_booking_quota(phone_hash,appointment_local_date);
COMMIT;
