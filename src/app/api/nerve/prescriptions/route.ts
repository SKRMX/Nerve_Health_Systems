import { NextResponse } from "next/server";
import { getPool, transaction } from "@/lib/autonomous/db";
import {
  getIdentity, requireRole, parseUuid, requireText, AccessError, apiError,
} from "@/lib/autonomous/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const actor=await getIdentity(request); requireRole(actor,["admin","doctor"]);
    const patientId=parseUuid(new URL(request.url).searchParams.get("patient_id"),"Paciente");
    const {rows}=await getPool().query(
      "SELECT p.id,p.clinic_id,p.patient_id,p.doctor_id,p.medical_record_id,p.details,p.pdf_url,p.created_at " +
      "FROM public.prescriptions p WHERE p.clinic_id=$1 AND p.patient_id=$2 " +
      "ORDER BY p.created_at DESC LIMIT 250",
      [actor.clinicId,patientId],
    );
    return NextResponse.json({data:rows},{headers:{"Cache-Control":"private, no-store"}});
  } catch(error){return apiError(error);}
}

export async function POST(request: Request) {
  try {
    const actor=await getIdentity(request);requireRole(actor,["admin","doctor"]);
    const body=await request.json();
    const patientId=parseUuid(body.patient_id,"Paciente");
    const recordId=body.medical_record_id?parseUuid(body.medical_record_id,"Expediente"):null;
    // Native iOS sends {details:{medications:[...]}}, while some web forms
    // send an array. Accept both but store one canonical object.
    const requested = Array.isArray(body.details) ? body.details
      : body.details && typeof body.details==="object" ? body.details.medications : null;
    if(!Array.isArray(requested)||requested.length===0||requested.length>30){
      throw new AccessError(400,"Incluye entre 1 y 30 medicamentos");
    }
    const medications=requested.map((entry:unknown)=>{
      if(!entry||typeof entry!=="object"||Array.isArray(entry))
        throw new AccessError(400,"Medicamento inválido");
      const e=entry as Record<string,unknown>;
      return {
        medication:requireText(e.medication,"Medicamento",200),
        dosage:requireText(e.dosage,"Dosis",200),
        instructions: typeof e.instructions==="string"?e.instructions.trim().slice(0,1000):"",
      };
    });
    const row=await transaction(async (client)=>{
      const patient=await client.query(
        "SELECT id FROM public.patients WHERE id=$1 AND clinic_id=$2",[patientId,actor.clinicId],
      );
      if(!patient.rowCount) throw new AccessError(404,"Paciente no encontrado");
      if(recordId){
        const record=await client.query(
          "SELECT id FROM public.medical_records WHERE id=$1 AND clinic_id=$2 AND patient_id=$3",
          [recordId,actor.clinicId,patientId],
        );
        if(!record.rowCount) throw new AccessError(403,"Expediente no corresponde al paciente");
      }
      const prescription=await client.query(
        "INSERT INTO public.prescriptions(clinic_id,patient_id,doctor_id,medical_record_id,details) " +
        "VALUES($1,$2,$3,$4,$5::jsonb) RETURNING id,clinic_id,patient_id,doctor_id,details,created_at",
        [actor.clinicId,patientId,actor.userId,recordId,JSON.stringify({medications})],
      );
      await client.query(
        "INSERT INTO nerve.audit_log(clinic_id,actor_id,action,target_type,target_id) " +
        "VALUES($1,$2,'prescription.create','prescription',$3)",
        [actor.clinicId,actor.userId,prescription.rows[0].id],
      );
      return prescription.rows[0];
    });
    return NextResponse.json({data:row},{status:201});
  } catch(error){return apiError(error);}
}
