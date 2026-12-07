import { NextResponse } from "next/server";
import { getPool,transaction } from "@/lib/autonomous/db";
import { requirePlanFeature, planLimits } from "@/lib/autonomous/plans";
import { getIdentity,requireRole,parseUuid,AccessError,apiError } from "@/lib/autonomous/session";
import { storeClinicalFile,deleteClinicalFile,MAX_CLINICAL_FILE_BYTES } from "@/lib/autonomous/private-storage";

export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(request:Request){
 try{
  const actor=await getIdentity(request);requireRole(actor,["admin","doctor"]);
  const patientId=parseUuid(new URL(request.url).searchParams.get("patient_id"),"Paciente");
  const {rows}=await getPool().query(
    "SELECT id,patient_id,medical_record_id,appointment_id,file_name,description,mime_type,file_size,created_at " +
    "FROM public.medical_record_photos WHERE clinic_id=$1 AND patient_id=$2 " +
    "ORDER BY created_at DESC LIMIT 200",[actor.clinicId,patientId],
  );
  return NextResponse.json({data:rows.map(x=>({...x,url:"/api/nerve/attachments/"+x.id}))},
    {headers:{"Cache-Control":"private, no-store"}});
 }catch(error){return apiError(error);}
}
export async function POST(request:Request){
 let stored:string|null=null;
 try{
  const actor=await getIdentity(request);requireRole(actor,["admin","doctor"]);
  const tier=await requirePlanFeature(actor,"files.upload");
  const length=Number(request.headers.get("content-length")||0);
  if(length>MAX_CLINICAL_FILE_BYTES+100000) throw new AccessError(413,"Solicitud demasiado grande");
  const form=await request.formData();
  const patientId=parseUuid(form.get("patient_id"),"Paciente");
  const recordId=form.get("medical_record_id")
    ?parseUuid(form.get("medical_record_id"),"Expediente"):null;
  const appointmentId=form.get("appointment_id")
    ?parseUuid(form.get("appointment_id"),"Cita"):null;
  const uploaded=form.get("file");
  if(!(uploaded instanceof File)) throw new AccessError(400,"Adjunta un archivo válido");
  if(uploaded.size > planLimits[tier].maxAttachmentBytesPerFile) throw new AccessError(413,"Archivo excede el límite de tu plan");
  const description=typeof form.get("description")==="string"
    ?String(form.get("description")).slice(0,500):null;
  const filename=uploaded.name.replace(/[^\w.\- ]/g,"_").slice(0,180);
  const row=await transaction(async client=>{
   // One clinic-level lock serializes all concurrent uploads against a shared
   // per-clinic quota; no client-provided size/counters are trusted.
   await client.query("SELECT id FROM public.clinics WHERE id=$1 FOR UPDATE",[actor.clinicId]);
   const {rows:usageRows}=await client.query<{used:string}>(
     "SELECT COALESCE(SUM(file_size),0)::bigint::text AS used " +
     "FROM public.medical_record_photos WHERE clinic_id=$1",[actor.clinicId],
   );
   const used=BigInt(usageRows[0]?.used||"0");
   if(used+BigInt(uploaded.size)>BigInt(planLimits[tier].maxClinicalStorageBytes))
     throw new AccessError(413,"El almacenamiento del plan alcanzó su límite");
   const patient=await client.query("SELECT id FROM public.patients WHERE id=$1 AND clinic_id=$2",
    [patientId,actor.clinicId]);
   if(!patient.rowCount) throw new AccessError(404,"Paciente no encontrado");
   if(recordId){
    const record=await client.query(
      "SELECT id FROM public.medical_records WHERE id=$1 AND patient_id=$2 AND clinic_id=$3",
      [recordId,patientId,actor.clinicId],
    );
    if(!record.rowCount) throw new AccessError(403,"Expediente inválido");
   }
   if(appointmentId){
    const a=await client.query(
      "SELECT id FROM public.appointments WHERE id=$1 AND patient_id=$2 AND clinic_id=$3",
      [appointmentId,patientId,actor.clinicId],
    );
    if(!a.rowCount) throw new AccessError(403,"Cita inválida");
   }
   const file=await storeClinicalFile(uploaded,actor.clinicId,patientId);
   stored=file.path;
   const result=await client.query(
      "INSERT INTO public.medical_record_photos" +
      "(clinic_id,patient_id,medical_record_id,appointment_id,file_path,file_name,description,mime_type,file_size) " +
      "VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id,created_at",
      [actor.clinicId,patientId,recordId,appointmentId,
       file.path,filename,description,file.mime,file.size],
   );
   await client.query(
      "INSERT INTO nerve.audit_log(clinic_id,actor_id,action,target_type,target_id) " +
      "VALUES($1,$2,'clinical_file.create','clinical_file',$3)",
      [actor.clinicId,actor.userId,result.rows[0].id],
   );
   return result.rows[0];
  });
  return NextResponse.json({data:{...row,url:"/api/nerve/attachments/"+row.id}},{status:201});
 }catch(error){
  if(stored) await deleteClinicalFile(stored).catch(()=>{});
  return apiError(error);
 }
}
