-- NERVE ONLY. Better Auth user IDs are preserved; no changes to other databases.
BEGIN;
CREATE SCHEMA IF NOT EXISTS nerve;
CREATE TABLE IF NOT EXISTS nerve.revenuecat_events (
  event_id text PRIMARY KEY,
  app_user_id text NOT NULL,
  clinic_id uuid REFERENCES public.clinics(id) ON DELETE SET NULL,
  app_id text,
  environment text NOT NULL,
  event_type text NOT NULL,
  event_timestamp_ms bigint NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_nerve_rc_events_user ON nerve.revenuecat_events(app_user_id,received_at DESC);
CREATE TABLE IF NOT EXISTS nerve.revenuecat_clinic_state (
  clinic_id uuid PRIMARY KEY REFERENCES public.clinics(id) ON DELETE CASCADE,
  app_user_id text NOT NULL,
  entitlement_key text CHECK (entitlement_key IN ('nerve_solo','nerve_clinic')),
  subscription_status text NOT NULL,
  period_end timestamptz,
  last_event_timestamp_ms bigint NOT NULL,
  last_event_id text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.clinics ALTER COLUMN subscription_status SET DEFAULT 'inactive';
COMMIT;
