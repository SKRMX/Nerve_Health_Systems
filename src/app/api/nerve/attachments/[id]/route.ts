import { NextResponse } from "next/server";
import { getPool,transaction } from "@/lib/autonomous/db";
import { requirePlanFeature } from "@/lib/autonomous/plans";
import { getIdentity,requireRole,parseUuid,AccessError,apiError } from "@/lib/autonomous/session";
import {readClinicalFile,deleteClinicalFile} from "@/lib/autonomous/private-storage";

export const runtime="nodejs";
type Params={params:Promise<{id:string}>};

export async function GET(request:Request,{params}:Params){
 try{
  const actor=await getIdentity(request);requireRole(actor,["admin","doctor"]);
  const id=parseUuid((await params).id,"Archivo");
  const {rows}=await getPool().query(
    "SELECT file_path,file_name,mime_type FROM public.medical_record_photos " +
    "WHERE id=$1 AND clinic_id=$2",[id,actor.clinicId],
  );
  if(!rows[0]) throw new AccessError(404,"Archivo no encontrado");
  const bytes=await readClinicalFile(rows[0].file_path);
  const safeName=String(rows[0].file_name||"archivo").replace(/[^a-zA-Z0-9_.\-]/g,"_");
  return new Response(new Uint8Array(bytes),{
    headers:{
      "Content-Type":rows[0].mime_type||"application/octet-stream",
      "Content-Disposition":'attachment; filename="'+safeName+'"',
      "X-Content-Type-Options":"nosniff",
      "Cache-Control":"private, no-store",
    },
  });
 }catch(error){return apiError(error);}
}
export async function DELETE(request:Request,{params}:Params){
 try{
  const actor=await getIdentity(request);requireRole(actor,["admin","doctor"]);
  await requirePlanFeature(actor,"files.upload");
  const id=parseUuid((await params).id,"Archivo");
  const row=await transaction(async client=>{
    const found=await client.query(
      "DELETE FROM public.medical_record_photos WHERE id=$1 AND clinic_id=$2 " +
      "RETURNING file_path",[id,actor.clinicId],
    );
    if(!found.rowCount) throw new AccessError(404,"Archivo no encontrado");
    await client.query(
      "INSERT INTO nerve.audit_log(clinic_id,actor_id,action,target_type,target_id) " +
      "VALUES($1,$2,'clinical_file.delete','clinical_file',$3)",
      [actor.clinicId,actor.userId,id],
    );
    return found.rows[0];
  });
  await deleteClinicalFile(row.file_path).catch(error=>{
    console.error("[NERVE] cleanup of deleted clinical file failed",error instanceof Error?error.message:"");
  });
  return NextResponse.json({deleted:true});
 }catch(error){return apiError(error);}
}
