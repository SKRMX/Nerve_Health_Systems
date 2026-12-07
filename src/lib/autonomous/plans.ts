import "server-only";
import { getPool } from "./db";
import { AccessError, type TenantIdentity } from "./session";

export type NervePlan = "free" | "professional" | "clinic";
export type PlanFeature =
  | "clinical.basic" | "files.read" | "files.upload"
  | "inventory.read" | "inventory.write" | "public.booking"
  | "video.consultation" | "reminders.automated" | "finance.advanced"
  | "reports.advanced" | "profile.branding" | "prescriptions.customize"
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
  "clinical.basic": ["free","professional","clinic"],
  "files.read": ["free","professional","clinic"],
  "files.upload": ["professional","clinic"],
  "inventory.read": ["professional","clinic"],
  "inventory.write": ["professional","clinic"],
  "public.booking": ["professional","clinic"],
  "video.consultation": ["professional","clinic"],
  "reminders.automated": ["professional","clinic"],
  "finance.advanced": ["professional","clinic"],
  "reports.advanced": ["professional","clinic"],
  "profile.branding": ["professional","clinic"],
  "prescriptions.customize": ["professional","clinic"],
  "team.view": ["clinic"],
  "clinic.dashboard": ["clinic"],
};
export function hasPlanFeature(plan:NervePlan,feature:PlanFeature):boolean {
  return features[feature].includes(plan);
}
export const planLimits: Record<NervePlan, {
  maxDoctors:number; maxReceptionists:number;
  publicBookingsPerPatientDay:number; maxAttachmentBytesPerFile:number; maxClinicalStorageBytes:number;
}> = {
  free: {maxDoctors:1,maxReceptionists:0,publicBookingsPerPatientDay:0,maxAttachmentBytesPerFile:0,maxClinicalStorageBytes:0},
  professional: {maxDoctors:1,maxReceptionists:0,publicBookingsPerPatientDay:2,maxAttachmentBytesPerFile:10*1024*1024,maxClinicalStorageBytes:1024*1024*1024},
  clinic: {maxDoctors:10,maxReceptionists:999,publicBookingsPerPatientDay:2,maxAttachmentBytesPerFile:10*1024*1024,maxClinicalStorageBytes:5*1024*1024*1024},
};
export const nervePricesMXN = {
  professional: {monthly:249,annual:2490},
  clinic: {monthly:1999,annual:19990},
} as const;

export async function getVerifiedPlan(clinicId:string):Promise<NervePlan>{
  const {rows}=await getPool().query<VerifiedRecord>(
    "SELECT entitlement_key,subscription_status,period_end "+
    "FROM nerve.revenuecat_clinic_state WHERE clinic_id=$1",
    [clinicId],
  );
  return planFromVerifiedRecord(rows[0]??null);
}
export async function requirePlanFeature(actor:TenantIdentity,feature:PlanFeature):Promise<NervePlan>{
  const plan=await getVerifiedPlan(actor.clinicId);
  if(!hasPlanFeature(plan,feature))
    throw new AccessError(403,"Esta función requiere un plan NERVE Premium vigente");
  return plan;
}
export function planPublicData(plan:NervePlan){
  return {
    name:plan==="clinic"?"NERVE Clínica":plan==="professional"?"NERVE Profesional":"NERVE Inicio",
    tier:plan,limits:planLimits[plan],
    capabilities:Object.fromEntries((Object.keys(features) as PlanFeature[])
      .map(key=>[key,hasPlanFeature(plan,key)])),
  };
}
