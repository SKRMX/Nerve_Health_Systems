import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { auth } from "@/lib/autonomous/auth";
import { getPool, transaction } from "@/lib/autonomous/db";
import { getVerifiedPlan, planLimits } from "@/lib/autonomous/plans";
import { AccessError, apiError } from "@/lib/autonomous/session";

export const runtime="nodejs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer"};
type Invite={
  id:string;clinic_id:string;invited_email:string;role:"doctor"|"receptionist";
  expires_at:Date;accepted_at:Date|null;revoked_at:Date|null;
};
export async function POST(request:Request) {
  try {
    const session=await auth.api.getSession({headers:request.headers});
    if(!session?.user?.id||!session.user.email)
      throw new AccessError(401,"Inicia sesión primero con la cuenta invitada");
    // Password-only local development accounts must verify their email during QA.
    // Production Google/Apple identity must carry a provider-verified email.
    if(session.user.emailVerified!==true)
      throw new AccessError(403,"Debes verificar tu correo antes de aceptar");
    const payload:unknown=await request.json();
    const value=payload&&typeof payload==="object"&&!Array.isArray(payload)
      ? (payload as Record<string,unknown>).token : null;
    if(typeof value!=="string"||!(/^[A-Za-z0-9_-]{43}$/.test(value)))
      throw new AccessError(400,"Invitación inválida");
    const digest=createHash("sha256").update(value).digest("hex");
    const existing=await getPool().query<Pick<Invite,"clinic_id">>(
      "SELECT clinic_id FROM nerve.team_invitations WHERE token_hash=$1",[digest],
    );
    if(!existing.rows.length)throw new AccessError(404,"Invitación no encontrada");
    if(await getVerifiedPlan(existing.rows[0].clinic_id)!=="clinic")
      throw new AccessError(403,"La clínica necesita un plan vigente para incorporar colaboradores");
    const result=await transaction(async client=>{
      const clinic=await client.query(
        "SELECT id,name FROM public.clinics WHERE id=$1 FOR UPDATE",
        [existing.rows[0].clinic_id],
      );
      if(!clinic.rowCount)throw new AccessError(404,"Clínica no encontrada");
      const invite=await client.query<Invite>(
        "SELECT id,clinic_id,invited_email,role,expires_at,accepted_at,revoked_at " +
        "FROM nerve.team_invitations WHERE token_hash=$1 AND clinic_id=$2 FOR UPDATE",
        [digest,existing.rows[0].clinic_id],
      );
      const row=invite.rows[0];
      if(!row||row.accepted_at||row.revoked_at||new Date(row.expires_at).getTime()<=Date.now())
        throw new AccessError(410,"La invitación venció o ya se utilizó");
      const email=session.user.email.trim().toLowerCase();
      if(row.invited_email!==email)
        throw new AccessError(403,"La invitación pertenece a otro correo");
      const occupied=await client.query(
        "SELECT id FROM public.users WHERE id=$1 OR lower(email)=$2 LIMIT 1",
        [session.user.id,email],
      );
      if(occupied.rowCount)
        throw new AccessError(409,"Esta cuenta ya está vinculada a una clínica");
      const caps=planLimits.clinic;
      const counts=await client.query<{doctors:number;receptionists:number}>(
        "SELECT count(*) FILTER (WHERE role IN ('admin','doctor') AND active)::int AS doctors,"+
        "count(*) FILTER (WHERE role='receptionist' AND active)::int AS receptionists "+
        "FROM public.users WHERE clinic_id=$1",[row.clinic_id],
      );
      if(row.role==="doctor"&&counts.rows[0].doctors>=caps.maxDoctors)
        throw new AccessError(409,"Ya hay 10 médicos activos en esta clínica");
      if(row.role==="receptionist"&&counts.rows[0].receptionists>=caps.maxReceptionists)
        throw new AccessError(409,"Se alcanzó el límite de recepción");
      const full=(session.user.name||"Personal de clínica").trim().slice(0,160);
      const parts=full.split(/\s+/);
      const first=parts.shift()||"Personal";
      const last=parts.join(" ")||"-";
      await client.query(
        "INSERT INTO public.users(id,clinic_id,role,first_name,last_name,email,active) "+
        "VALUES($1,$2,$3,$4,$5,$6,true)",
        [session.user.id,row.clinic_id,row.role,first,last,email],
      );
      if(row.role==="doctor"){
        await client.query(
          "INSERT INTO public.doctor_profiles(clinic_id,user_id,full_name,clinic_email) "+
          "VALUES($1,$2,$3,$4)",
          [row.clinic_id,session.user.id,full,email],
        );
      }
      await client.query(
        "UPDATE nerve.team_invitations SET accepted_at=now(),accepted_by=$2 WHERE id=$1",
        [row.id,session.user.id],
      );
      await client.query(
        "INSERT INTO nerve.audit_log(clinic_id,actor_id,action,target_type,target_id) "+
        "VALUES($1,$2,'team.invitation.accept','team_invitation',$3)",
        [row.clinic_id,session.user.id,row.id],
      );
      return {clinic_id:row.clinic_id,role:row.role,clinic_name:clinic.rows[0].name};
    });
    return NextResponse.json({data:result},{status:201,headers});
  }catch(error){return apiError(error);}
}
