-- NERVE HEALTH SYSTEMS
-- 001_autonomous_schema.sql
-- Clean-slate PostgreSQL schema: application data only, not Supabase auth.
-- Apply to an EMPTY, NERVE-EXCLUSIVE database. Do not run against shared DBs.
-- Better Auth manages its own tables (user/account/session/verification) via
-- the official CLI. This script does not change Better Auth-managed tables.
BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE SCHEMA IF NOT EXISTS nerve;

CREATE TABLE IF NOT EXISTS public.clinics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (length(trim(name)) BETWEEN 2 AND 200),
  subscription_tier text NOT NULL DEFAULT 'solo'
    CHECK (subscription_tier IN ('solo','pro','enterprise')),
  subscription_status text NOT NULL DEFAULT 'trial',
  current_period_end timestamptz,
  trial_ends_at timestamptz,
  mp_subscription_id text,
  stripe_customer_id text,
  stripe_subscription_id text,
  country_code text NOT NULL DEFAULT 'MX',
  currency text NOT NULL DEFAULT 'MXN',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Better Auth uses TEXT user identifiers. The application profile is distinct
-- from Better Auth's 'user' table; never let callers choose a privileged role.
CREATE TABLE IF NOT EXISTS public.users (
  id text PRIMARY KEY,
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE RESTRICT,
  role text NOT NULL DEFAULT 'doctor'
    CHECK (role IN ('admin','doctor','receptionist','superadmin')),
  first_name text NOT NULL,
  last_name text NOT NULL,
  email text NOT NULL,
  phone text,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_nerve_users_clinic ON public.users(clinic_id);

CREATE TABLE IF NOT EXISTS public.doctor_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE RESTRICT,
  user_id text NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE RESTRICT,
  slug text UNIQUE CHECK (slug IS NULL OR length(slug) BETWEEN 3 AND 100),
  full_name text,
  specialty text,
  specialties jsonb NOT NULL DEFAULT '[]'::jsonb,
  license_number text,
  university text,
  bio text,
  profile_photo_url text,
  gallery_images jsonb NOT NULL DEFAULT '[]'::jsonb,
  social_links jsonb NOT NULL DEFAULT '{}'::jsonb,
  schedule_settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  clinic_address text,
  clinic_phone text,
  clinic_email text,
  clinic_city text,
  clinic_state text,
  clinic_postal_code text,
  timezone text NOT NULL DEFAULT 'America/Mexico_City',
  teleconsulta_enabled boolean NOT NULL DEFAULT false,
  teleconsulta_price numeric(12,2) NOT NULL DEFAULT 0 CHECK (teleconsulta_price >= 0),
  payment_required boolean NOT NULL DEFAULT false,
  mp_client_id text,
  mp_access_token text,
  mp_refresh_token text,
  stripe_account_id text,
  stripe_onboarding_completed boolean NOT NULL DEFAULT false,
  bank_name text,
  bank_account_clabe text,
  bank_beneficiary_name text,
  bank_rfc text,
  country_code text NOT NULL DEFAULT 'MX',
  currency text NOT NULL DEFAULT 'MXN',
  payment_mode text NOT NULL DEFAULT 'ninguno'
    CHECK (payment_mode IN ('ninguno','anticipo','completo')),
  anticipo_amount numeric(12,2) NOT NULL DEFAULT 0 CHECK (anticipo_amount >= 0),
  booking_enabled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_nerve_doctor_profiles_clinic
 ON public.doctor_profiles(clinic_id);

CREATE TABLE IF NOT EXISTS public.patients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE RESTRICT,
  first_name text NOT NULL,
  last_name text NOT NULL,
  email text,
  phone text,
  birth_date date,
  gender text,
  address text,
  emergency_contact text,
  allergies text,
  medical_history text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_nerve_patients_clinic ON public.patients(clinic_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE RESTRICT,
  doctor_id text NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  patient_id uuid REFERENCES public.patients(id) ON DELETE RESTRICT,
  start_time timestamptz NOT NULL,
  end_time timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'scheduled',
  title text,
  type text,
  notes text,
  color_hex text,
  appointment_type text NOT NULL DEFAULT 'presencial'
    CHECK (appointment_type IN ('presencial','teleconsulta')),
  teleconsulta_url text,
  public_patient_name text,
  public_patient_phone text,
  public_patient_email text,
  match_status text CHECK (match_status IN ('linked','pending','new_patient')),
  payment_status text NOT NULL DEFAULT 'no_requerido'
    CHECK (payment_status IN ('no_requerido','pendiente','pagado','fallido')),
  payment_amount numeric(12,2) NOT NULL DEFAULT 0 CHECK (payment_amount >= 0),
  platform_fee numeric(12,2) NOT NULL DEFAULT 0 CHECK (platform_fee >= 0),
  mp_preference_id text,
  mp_payment_id text,
  stripe_checkout_session_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT nerve_appointment_time_valid CHECK (start_time < end_time)
);
CREATE INDEX IF NOT EXISTS idx_nerve_appointments_clinic_time
 ON public.appointments(clinic_id, start_time);
CREATE INDEX IF NOT EXISTS idx_nerve_appointments_doctor_time
 ON public.appointments(doctor_id, start_time);
-- PostgreSQL exclusion constraint protects against CONCURRENT double-bookings.
-- A request cannot reserve any overlapping non-cancelled doctor interval.
ALTER TABLE public.appointments
  ADD CONSTRAINT nerve_appointments_no_overlap
  EXCLUDE USING gist (
    doctor_id WITH =,
    tstzrange(start_time, end_time, '[)') WITH &&
  ) WHERE (status NOT IN ('cancelled','canceled'));

CREATE TABLE IF NOT EXISTS public.medical_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE RESTRICT,
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE RESTRICT,
  doctor_id text NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  appointment_id uuid REFERENCES public.appointments(id) ON DELETE SET NULL,
  diagnosis text,
  clinical_notes text NOT NULL DEFAULT '',
  treatment text,
  vital_signs jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_nerve_records_patient
 ON public.medical_records(clinic_id, patient_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.prescriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE RESTRICT,
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE RESTRICT,
  doctor_id text NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  medical_record_id uuid REFERENCES public.medical_records(id) ON DELETE SET NULL,
  details jsonb NOT NULL DEFAULT '[]'::jsonb,
  pdf_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_nerve_prescriptions_patient
 ON public.prescriptions(clinic_id, patient_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.inventory_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE RESTRICT,
  name text NOT NULL,
  sku text,
  stock integer NOT NULL DEFAULT 0 CHECK(stock >= 0),
  purchase_price numeric(12,2) NOT NULL DEFAULT 0 CHECK (purchase_price >= 0),
  sale_price numeric(12,2) NOT NULL DEFAULT 0 CHECK (sale_price >= 0),
  min_stock_alert integer NOT NULL DEFAULT 5 CHECK(min_stock_alert >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_nerve_inventory_clinic
 ON public.inventory_items(clinic_id, name);

CREATE TABLE IF NOT EXISTS public.appointment_sales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE RESTRICT,
  appointment_id uuid NOT NULL REFERENCES public.appointments(id) ON DELETE RESTRICT,
  inventory_item_id uuid NOT NULL REFERENCES public.inventory_items(id) ON DELETE RESTRICT,
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity > 0),
  sale_price_at_time numeric(12,2) NOT NULL DEFAULT 0 CHECK (sale_price_at_time >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.clinic_expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE RESTRICT,
  concept text NOT NULL,
  category text NOT NULL,
  amount numeric(12,2) NOT NULL DEFAULT 0 CHECK (amount >= 0),
  expense_date date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Never put clinical images or prescriptions under a public web root.
CREATE TABLE IF NOT EXISTS public.medical_record_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE RESTRICT,
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE RESTRICT,
  medical_record_id uuid REFERENCES public.medical_records(id) ON DELETE SET NULL,
  appointment_id uuid REFERENCES public.appointments(id) ON DELETE SET NULL,
  file_path text NOT NULL,
  file_name text,
  description text,
  mime_type text,
  file_size bigint,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS nerve.audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid REFERENCES public.clinics(id) ON DELETE RESTRICT,
  actor_id text,
  action text NOT NULL,
  target_type text NOT NULL,
  target_id text,
  happened_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_nerve_audit_clinic
 ON nerve.audit_log(clinic_id, happened_at DESC);

-- For clinical integrity, entity and doctor references MUST belong to the same
-- clinic as each transaction. This catches accidental cross-tenant writes.
CREATE OR REPLACE FUNCTION nerve.enforce_clinic_relations()
RETURNS trigger LANGUAGE plpgsql
SET search_path = pg_catalog, public, nerve
AS $$
BEGIN
  IF TG_TABLE_NAME = 'doctor_profiles' THEN
    IF NOT EXISTS (SELECT 1 FROM public.users u
                   WHERE u.id = NEW.user_id AND u.clinic_id = NEW.clinic_id) THEN
      RAISE EXCEPTION 'Doctor belongs to another clinic';
    END IF;
  END IF;
  IF TG_TABLE_NAME IN ('appointments','medical_records','prescriptions') THEN
    IF NOT EXISTS (SELECT 1 FROM public.users u
                   WHERE u.id = NEW.doctor_id AND u.clinic_id = NEW.clinic_id AND u.active) THEN
      RAISE EXCEPTION 'Doctor is not an active member of the appointment clinic';
    END IF;
  END IF;
  IF TG_TABLE_NAME IN ('appointments','medical_records','prescriptions','medical_record_photos') THEN
    IF NEW.patient_id IS NOT NULL THEN
      IF NOT EXISTS (SELECT 1 FROM public.patients p
                     WHERE p.id = NEW.patient_id AND p.clinic_id = NEW.clinic_id) THEN
        RAISE EXCEPTION 'Patient belongs to another clinic';
      END IF;
    END IF;
  END IF;
  IF TG_TABLE_NAME = 'appointment_sales' THEN
    IF NOT EXISTS (SELECT 1 FROM public.appointments a
                   WHERE a.id = NEW.appointment_id AND a.clinic_id = NEW.clinic_id) OR
       NOT EXISTS (SELECT 1 FROM public.inventory_items i
                   WHERE i.id = NEW.inventory_item_id AND i.clinic_id = NEW.clinic_id) THEN
       RAISE EXCEPTION 'Sale references an appointment or item from another clinic';
    END IF;
  END IF;
  IF TG_TABLE_NAME = 'medical_record_photos' THEN
    IF NEW.medical_record_id IS NOT NULL THEN
      IF NOT EXISTS (SELECT 1 FROM public.medical_records m
                     WHERE m.id = NEW.medical_record_id AND m.clinic_id = NEW.clinic_id AND m.patient_id = NEW.patient_id) THEN
        RAISE EXCEPTION 'Photo references another clinical record';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END
$$;

CREATE TRIGGER nerve_doctor_profiles_clinic
 BEFORE INSERT OR UPDATE ON public.doctor_profiles
 FOR EACH ROW EXECUTE FUNCTION nerve.enforce_clinic_relations();
CREATE TRIGGER nerve_appointments_clinic
 BEFORE INSERT OR UPDATE ON public.appointments
 FOR EACH ROW EXECUTE FUNCTION nerve.enforce_clinic_relations();
CREATE TRIGGER nerve_medical_records_clinic
 BEFORE INSERT OR UPDATE ON public.medical_records
 FOR EACH ROW EXECUTE FUNCTION nerve.enforce_clinic_relations();
CREATE TRIGGER nerve_prescriptions_clinic
 BEFORE INSERT OR UPDATE ON public.prescriptions
 FOR EACH ROW EXECUTE FUNCTION nerve.enforce_clinic_relations();
CREATE TRIGGER nerve_photos_clinic
 BEFORE INSERT OR UPDATE ON public.medical_record_photos
 FOR EACH ROW EXECUTE FUNCTION nerve.enforce_clinic_relations();
CREATE TRIGGER nerve_sales_clinic
 BEFORE INSERT OR UPDATE ON public.appointment_sales
 FOR EACH ROW EXECUTE FUNCTION nerve.enforce_clinic_relations();

-- The application DB account must NEVER be postgres/superuser and must have
-- no privilege to create roles, databases, schemas or modify the extensions.
-- Separate migration ownership from runtime privileges during deployment.
COMMIT;
