-- Extra fields used by the existing NERVE dashboard and integrations.
-- Provider tokens and sensitive financial details must never be included
-- in public doctor profile API responses.
BEGIN;
ALTER TABLE public.clinics
  ADD COLUMN IF NOT EXISTS wa_instance_name text,
  ADD COLUMN IF NOT EXISTS wa_instance_token text,
  ADD COLUMN IF NOT EXISTS wa_connected boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS whatsapp_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS stripe_checkout_session_id text,
  ADD COLUMN IF NOT EXISTS billing_email text;

ALTER TABLE public.doctor_profiles
  ADD COLUMN IF NOT EXISTS clinic_name text,
  ADD COLUMN IF NOT EXISTS clinic_subtitle text,
  ADD COLUMN IF NOT EXISTS signature_label text,
  ADD COLUMN IF NOT EXISTS footer_text text,
  ADD COLUMN IF NOT EXISTS template_style text NOT NULL DEFAULT 'classic',
  ADD COLUMN IF NOT EXISTS page_size text NOT NULL DEFAULT 'full',
  ADD COLUMN IF NOT EXISTS whatsapp_reminders_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS presencial_price numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS prescription_header text,
  ADD COLUMN IF NOT EXISTS prescription_footer text,
  ADD COLUMN IF NOT EXISTS location_lat numeric(10,7),
  ADD COLUMN IF NOT EXISTS location_long numeric(10,7);

CREATE INDEX IF NOT EXISTS idx_nerve_profiles_public_slug
  ON public.doctor_profiles(slug) WHERE booking_enabled AND slug IS NOT NULL;

-- A private booking identifier is generated for each public booking. It is
-- separate from the database record ID and used only for confirmation links.
ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS public_booking_token_hash text,
  ADD COLUMN IF NOT EXISTS public_booking_token_expires_at timestamptz;

-- Explicit email/WhatsApp sending audit; never store full message contents
-- (which can include personal/medical details).
CREATE TABLE IF NOT EXISTS nerve.notification_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE RESTRICT,
  appointment_id uuid REFERENCES public.appointments(id) ON DELETE SET NULL,
  channel text NOT NULL CHECK (channel IN ('email','whatsapp')),
  result text NOT NULL CHECK (result IN ('sent','failed','skipped')),
  error_code text,
  occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_nerve_notification_attempts_clinic
 ON nerve.notification_attempts(clinic_id,occurred_at DESC);

COMMIT;
