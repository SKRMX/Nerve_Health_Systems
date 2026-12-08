import { NextResponse } from "next/server";
import { transaction } from "@/lib/autonomous/db";
import { getIdentity, requireRole, parseUuid, AccessError, apiError } from "@/lib/autonomous/session";
import { requirePlanFeature } from "@/lib/autonomous/plans";
export const runtime="nodejs";
export const dynamic="force-dynamic";
type Params={params:Promise<{id:string}>};
export async function DELETE(request:Request,{params}:Params){
 try {
  const actor=await getIdentity(request);
  requireRole(actor,["admin"]);
  await requirePlanFeature(actor,"team.view");
  const id=parseUuid((await params).id,"Invitación");
  const result=await transaction(async client=>{
   const row=await client.query(
    "UPDATE nerve.team_invitations SET revoked_at=now() "+
    "WHERE id=$1 AND clinic_id=$2 AND accepted_at IS NULL AND revoked_at IS NULL RETURNING id",
    [id,actor.clinicId],
   );
   if(!row.rowCount)throw new AccessError(404,"Invitación no encontrada o ya utilizada");
   await client.query(
    "INSERT INTO nerve.audit_log(clinic_id,actor_id,action,target_type,target_id) "+
    "VALUES($1,$2,'team.invitation.revoke','team_invitation',$3)",
    [actor.clinicId,actor.userId,id],
   );
   return {id};
  });
  return NextResponse.json({data:result},{headers:{"Cache-Control":"private, no-store"}});
 }catch(e){return apiError(e);}
}
