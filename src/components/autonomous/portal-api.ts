export type NerveTier = "free" | "professional" | "clinic";
export type Plan = {
  name: string;
  tier: NerveTier;
  limits?: { maxDoctors: number; maxReceptionists: number };
  capabilities: Record<string, boolean>;
};
export type Identity = {
  user: { id: string; name: string; email: string };
  profile: { id: string; first_name: string; last_name: string; role: string; active: boolean };
  clinic: { id: string; name: string };
  plan: Plan;
  onboarding_required: boolean;
};
export type Patient = {
  id: string; first_name: string; last_name: string;
  email: string | null; phone: string | null; birth_date: string | null;
  created_at: string;
};
export type Appointment = {
  id: string; patient_id: string; doctor_id: string;
  start_time: string; end_time: string; status: string;
  title: string | null; notes: string | null; appointment_type: string;
  public_patient_name: string | null; patient_first_name?: string | null;
  patient_last_name?: string | null; payment_status?: string;
  payment_amount?: number;
};
export type MedicalRecord = {
  id: string; patient_id: string; doctor_id: string;
  diagnosis: string | null; clinical_notes: string; treatment: string | null;
  created_at: string; appointment_id?: string | null;
};
export type Prescription = {
  id: string; patient_id: string; medical_record_id?: string | null;
  created_at: string; details: { medications?: { medication: string; dosage: string; instructions: string }[] };
};
export type Attachment = {
  id: string; patient_id: string; file_name: string;
  description: string | null; file_size: number; mime_type: string;
  created_at: string; url: string;
};
export type Doctor = { id: string; first_name: string; last_name: string; specialty: string | null; role: string };
export type Inventory = {
  id: string; name: string; sku: string | null; stock: number; min_stock_alert: number;
  sale_price: number; purchase_price: number;
};
export type Expense = { id: string; concept: string; category: string; amount: number; expense_date: string };
export type DoctorProfile = {
  user_id: string; clinic_name: string; full_name: string; specialty: string;
  license_number: string; university: string; clinic_phone: string; clinic_email: string;
  clinic_address: string; clinic_city: string; clinic_state: string;
  bio: string; slug: string | null; booking_enabled: boolean; email_reminders_enabled?: boolean;
  presencial_price: number; teleconsulta_enabled: boolean;
  schedule_settings: { duration?: number; days?: Record<string, { active: boolean; start: string; end: string }> };
};
export type Report = {
  total_patients: number; active_doctors: number;
  total_appointments: number; completed_appointments: number; cancelled_appointments: number;
  scheduled_appointments: number; completion_rate: number | null;
  doctors: { id: string; name: string; total: number; completed: number; cancelled: number; patients: number }[];
};

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    credentials: "include",
    cache: "no-store",
    headers: { ...(init?.body instanceof FormData ? {} : { "Content-Type": "application/json" }), ...init?.headers },
  });
  let payload: { data?: T; error?: string; message?: string } = {};
  try { payload = await res.json(); } catch {}
  if (!res.ok) {
    if (res.status === 401 && typeof window !== "undefined") {
      window.location.replace("/autonomous-login");
    }
    throw new Error(payload.error || payload.message ||
      (res.status === 403 ? "Tu cuenta o plan no tiene acceso a esta función." : "No fue posible completar la solicitud."));
  }
  return payload.data as T;
}
export const bodyJson = (value: unknown) => JSON.stringify(value);
export const mxn = (n: number) =>
  new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(Number(n) || 0);
export const prettyDate = (v: string) =>
  new Date(v).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" });
export const prettyDateTime = (v: string) =>
  new Date(v).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" });
export const patientName = (patient: Pick<Patient, "first_name" | "last_name">) =>
  [patient.first_name, patient.last_name].filter(Boolean).join(" ");
export const inputClass = "w-full rounded-xl border border-white/10 bg-[#0c1727] px-3.5 py-3 text-sm text-white outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-500/10 placeholder:text-slate-500";
export const labelClass = "block space-y-1.5 text-xs font-semibold tracking-wide text-slate-400";
export const cardClass = "rounded-2xl border border-white/[0.07] bg-[#111d30]/90 shadow-sm shadow-black/10";
export const primaryButton = "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-500 disabled:cursor-not-allowed disabled:opacity-50";
export const secondaryButton = "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50";
