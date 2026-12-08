import { NextResponse } from "next/server";
import { createHash, randomBytes } from "node:crypto";
import { getPool, transaction } from "@/lib/autonomous/db";
import { getIdentity, requireRole, AccessError, apiError } from "@/lib/autonomous/session";
import { requirePlanFeature } from "@/lib/autonomous/plans";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
const normalizeEmail = (value:unknown) =>
  typeof value === "string" ? value.trim().toLowerCase() : "";
const validEmail = (email:string) =>
  email.length <= 240 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

export async function GET(request:Request) {
  try {
    const actor=await getIdentity(request);
    requireRole(actor,["admin"]);
    await requirePlanFeature(actor,"team.view");
    const {rows}=await getPool().query(
      "SELECT id,invited_email,role,expires_at,accepted_at,revoked_at,created_at " +
      "FROM nerve.team_invitations WHERE clinic_id=$1 ORDER BY created_at DESC LIMIT 50",
      [actor.clinicId],
    );
    return NextResponse.json({data:rows},{headers});
  } catch(error){return apiError(error);}
}

export async function POST(request:Request) {
  try {
    const actor=await getIdentity(request);
    requireRole(actor,["admin"]);
    await requirePlanFeature(actor,"team.view");
    const body:unknown=await request.json();
    if(!body||typeof body!=="object"||Array.isArray(body))
      throw new AccessError(400,"Datos de invitación inválidos");
    const data=body as Record<string,unknown>;
    const email=normalizeEmail(data.email);
    const role=data.role;
    if(!validEmail(email))throw new AccessError(400,"Introduce un correo válido");
    if(!["doctor","receptionist"].includes(String(role)))
      throw new AccessError(400,"Solo puedes invitar médicos o recepcionistas");
    if(email===actor.email.trim().toLowerCase())
      throw new AccessError(400,"No puedes invitar tu propia cuenta");
    const token=randomBytes(32).toString("base64url");
    const tokenHash=createHash("sha256").update(token).digest("hex");
    const created=await transaction(async client=>{
      await client.query("SELECT id FROM public.clinics WHERE id=$1 FOR UPDATE",[actor.clinicId]);
      const rate=await client.query<{total:number}>(
        "SELECT count(*)::int total FROM nerve.team_invitations " +
        "WHERE clinic_id=$1 AND created_at>now()-interval '1 hour'",[actor.clinicId],
      );
      if(rate.rows[0].total>=15)throw new AccessError(429,"Máximo 15 invitaciones por hora");
      const exists=await client.query(
        "SELECT 1 FROM public.users WHERE clinic_id=$1 AND lower(email)=$2 LIMIT 1",
        [actor.clinicId,email],
      );
      if(exists.rowCount)throw new AccessError(409,"Ese correo ya pertenece a la clínica");
      await client.query(
        "UPDATE nerve.team_invitations SET revoked_at=now() " +
        "WHERE clinic_id=$1 AND invited_email=$2 AND accepted_at IS NULL AND revoked_at IS NULL",
        [actor.clinicId,email],
      );
      const inserted=await client.query<{id:string;expires_at:Date}>(
        "INSERT INTO nerve.team_invitations " +
        "(clinic_id,invited_email,role,token_hash,created_by,expires_at) " +
        "VALUES($1,$2,$3,$4,$5,now()+interval '7 days') RETURNING id,expires_at",
        [actor.clinicId,email,role,tokenHash,actor.userId],
      );
      await client.query(
        "INSERT INTO nerve.audit_log(clinic_id,actor_id,action,target_type,target_id) " +
        "VALUES($1,$2,'team.invitation.create','team_invitation',$3)",
        [actor.clinicId,actor.userId,inserted.rows[0].id],
      );
      return inserted.rows[0];
    });
    const base=(process.env.BETTER_AUTH_URL || new URL(request.url).origin).replace(/\/$/,"");
    return NextResponse.json({
      data:{id:created.id,email,role,expires_at:created.expires_at,
        invite_url:base+"/autonomous-invite?token="+encodeURIComponent(token)},
    },{status:201,headers});
  }catch(error){return apiError(error);}
}
