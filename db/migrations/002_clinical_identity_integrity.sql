-- 002_clinical_identity_integrity.sql
-- Run after 000_better_auth.sql and 001_autonomous_schema.sql.
BEGIN;
DO $$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='nerve_user_auth_identity_fk') THEN
   ALTER TABLE public.users
    ADD CONSTRAINT nerve_user_auth_identity_fk
    FOREIGN KEY(id) REFERENCES public."user"(id) ON DELETE RESTRICT;
 END IF;
END;
$$;

CREATE OR REPLACE FUNCTION nerve.validate_clinical_links()
RETURNS trigger LANGUAGE plpgsql
SET search_path = pg_catalog, public, nerve
AS $$
BEGIN
  IF TG_TABLE_NAME = 'prescriptions' THEN
    IF NEW.medical_record_id IS NOT NULL THEN
      IF NOT EXISTS (
        SELECT 1 FROM public.medical_records r
        WHERE r.id=NEW.medical_record_id
          AND r.clinic_id=NEW.clinic_id AND r.patient_id=NEW.patient_id
      ) THEN RAISE EXCEPTION 'Invalid prescription medical record link'; END IF;
    END IF;
  END IF;
  IF TG_TABLE_NAME IN ('medical_records','medical_record_photos') THEN
    IF NEW.appointment_id IS NOT NULL THEN
      IF NOT EXISTS (
        SELECT 1 FROM public.appointments a
        WHERE a.id=NEW.appointment_id
          AND a.clinic_id=NEW.clinic_id AND a.patient_id=NEW.patient_id
      ) THEN RAISE EXCEPTION 'Invalid appointment link'; END IF;
    END IF;
  END IF;
  RETURN NEW;
END
$$;
CREATE TRIGGER nerve_prescriptions_record_match
 BEFORE INSERT OR UPDATE ON public.prescriptions
 FOR EACH ROW EXECUTE FUNCTION nerve.validate_clinical_links();
CREATE TRIGGER nerve_records_appointment_match
 BEFORE INSERT OR UPDATE ON public.medical_records
 FOR EACH ROW EXECUTE FUNCTION nerve.validate_clinical_links();
CREATE TRIGGER nerve_photos_appointment_match
 BEFORE INSERT OR UPDATE ON public.medical_record_photos
 FOR EACH ROW EXECUTE FUNCTION nerve.validate_clinical_links();
COMMIT;
