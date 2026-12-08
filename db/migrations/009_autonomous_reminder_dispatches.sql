-- Deliberately opt-in, premium-only reminder delivery. Existing patients default to no consent.
BEGIN;
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS reminder_consent boolean NOT NULL DEFAULT false;
ALTER TABLE public.doctor_profiles ADD COLUMN IF NOT EXISTS email_reminders_enabled boolean NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS nerve.reminder_dispatches (
  appointment_id uuid NOT NULL REFERENCES public.appointments(id) ON DELETE CASCADE,
  offset_hours smallint NOT NULL CHECK (offset_hours IN (24,48)),
  channel text NOT NULL CHECK (channel IN ('email')),
  status text NOT NULL CHECK (status IN ('sending','sent','failed')),
  claimed_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz,
  error_code text,
  PRIMARY KEY (appointment_id,offset_hours,channel)
);
CREATE INDEX IF NOT EXISTS idx_nerve_reminders_schedule
  ON public.appointments(start_time) WHERE reminder_consent = true;
-- The dedicated API user needs only the reminder ledger read/write privileges.
DO $migration$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'nerve_autonomous_app') THEN
    GRANT SELECT, INSERT, UPDATE ON TABLE nerve.reminder_dispatches TO nerve_autonomous_app;
  END IF;
END
$migration$;
COMMIT;
