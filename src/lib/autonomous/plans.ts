import "server-only";
import { getPool } from "./db";
import { AccessError, type TenantIdentity } from "./session";

export type NervePlan = "free" | "professional" | "clinic";
export type PlanFeature =
  | "clinical.basic" | "public.booking" | "inventory.read"
  | "inventory.write" | "finance.advanced" | "reports.advanced"
  | "profile.branding" | "prescriptions.customize"
  | "team.view" | "clinic.dashboard";

type VerifiedRecord = {
  entitlement_key: string | null;
  subscription_status: string | null;
  period_end: Date | string | null;
};

export function planFromVerifiedRecord(record: VerifiedRecord | null, now = Date.now()): NervePlan {
  if (!record || record.subscription_status !== "active" || !record.period_end) return "free";
  const end = new Date(record.period_end).getTime();
  if (!Number.isFinite(end) || end <= now) return "free";
  if (record.entitlement_key === "nerve_clinic") return "clinic";
  if (record.entitlement_key === "nerve_solo") return "professional";
  return "free";
}

const features: Record<PlanFeature, readonly NervePlan[]> = {
  "clinical.basic": ["free", "professional", "clinic"],
  "public.booking": ["free", "professional", "clinic"],
  "inventory.read": ["free", "professional", "clinic"],
  "inventory.write": ["professional", "clinic"],
  "finance.advanced": ["professional", "clinic"],
  "reports.advanced": ["professional", "clinic"],
  "profile.branding": ["professional", "clinic"],
  "prescriptions.customize": ["professional", "clinic"],
  "team.view": ["clinic"],
  "clinic.dashboard": ["clinic"],
};

export function hasPlanFeature(plan: NervePlan, feature: PlanFeature): boolean {
  return features[feature].includes(plan);
}

export const planLimits: Record<NervePlan, { maxDoctors: number; maxReceptionists: number }> = {
  free: { maxDoctors: 1, maxReceptionists: 0 },
  professional: { maxDoctors: 1, maxReceptionists: 0 },
  clinic: { maxDoctors: 3, maxReceptionists: 999 },
};

export async function getVerifiedPlan(clinicId: string): Promise<NervePlan> {
  // Deliberately ignore public.clinics.subscription_tier: it is a legacy,
  // writable billing label and NOT proof of a verified subscription.
  const { rows } = await getPool().query<VerifiedRecord>(
    "SELECT entitlement_key,subscription_status,period_end " +
    "FROM nerve.revenuecat_clinic_state WHERE clinic_id=$1",
    [clinicId],
  );
  return planFromVerifiedRecord(rows[0] ?? null);
}

export async function requirePlanFeature(
  actor: TenantIdentity, feature: PlanFeature,
): Promise<NervePlan> {
  const plan = await getVerifiedPlan(actor.clinicId);
  if (!hasPlanFeature(plan, feature)) {
    throw new AccessError(403, "Esta función requiere una suscripción NERVE compatible y vigente");
  }
  return plan;
}

export function planPublicData(plan: NervePlan) {
  return {
    name: plan === "clinic" ? "NERVE Clínica" :
      plan === "professional" ? "NERVE Profesional" : "NERVE Inicio",
    tier: plan,
    limits: planLimits[plan],
    capabilities: Object.fromEntries(
      (Object.keys(features) as PlanFeature[]).map(key => [key, hasPlanFeature(plan, key)]),
    ),
  };
}
