import { NextResponse } from "next/server";
import { getPool, transaction } from "@/lib/autonomous/db";
import {
  getIdentity, requireRole, parseUuid, requireText, AccessError, apiError,
} from "@/lib/autonomous/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const actor = await getIdentity(request);
    requireRole(actor, ["admin", "doctor"]);
    const id = parseUuid(new URL(request.url).searchParams.get("patient_id"), "Paciente");
    const rows = await getPool().query(
      "SELECT r.id,r.clinic_id,r.patient_id,r.doctor_id,r.appointment_id,r.diagnosis," +
      "r.clinical_notes,r.treatment,r.vital_signs,r.created_at FROM public.medical_records r " +
      "JOIN public.patients p ON p.id=r.patient_id AND p.clinic_id=r.clinic_id " +
      "WHERE r.clinic_id=$1 AND r.patient_id=$2 ORDER BY r.created_at DESC LIMIT 250",
      [actor.clinicId, id],
    );
    return NextResponse.json({data:rows.rows},{headers:{"Cache-Control":"private, no-store"}});
  } catch(error) { return apiError(error); }
}

export async function POST(request: Request) {
  try {
    const actor = await getIdentity(request);
    requireRole(actor, ["admin", "doctor"]);
    const body = await request.json();
    const patientId = parseUuid(body.patient_id, "Paciente");
    const diagnosis = typeof body.diagnosis === "string" ? body.diagnosis.trim().slice(0,1500) : null;
    const notes = requireText(body.clinical_notes, "Notas clínicas", 30000);
    const appointmentId = body.appointment_id ? parseUuid(body.appointment_id, "Cita") : null;
    const result = await transaction(async (client) => {
      const patient = await client.query(
        "SELECT id FROM public.patients WHERE id=$1 AND clinic_id=$2",
        [patientId,actor.clinicId],
      );
      if (!patient.rowCount) throw new AccessError(404,"Paciente no encontrado");
      if (appointmentId) {
        const a=await client.query(
          "SELECT id FROM public.appointments WHERE id=$1 AND clinic_id=$2 AND patient_id=$3",
          [appointmentId,actor.clinicId,patientId],
        );
        if(!a.rowCount) throw new AccessError(403,"La cita no corresponde al paciente");
      }
      const record=await client.query(
        "INSERT INTO public.medical_records" +
        "(clinic_id,patient_id,doctor_id,appointment_id,diagnosis,clinical_notes) " +
        "VALUES($1,$2,$3,$4,$5,$6) RETURNING id,clinic_id,patient_id,doctor_id,diagnosis," +
        "clinical_notes,created_at",
        [actor.clinicId,patientId,actor.userId,appointmentId,diagnosis,notes],
      );
      await client.query(
        "INSERT INTO nerve.audit_log(clinic_id,actor_id,action,target_type,target_id) " +
        "VALUES($1,$2,'medical_record.create','medical_record',$3)",
        [actor.clinicId,actor.userId,record.rows[0].id],
      );
      return record.rows[0];
    });
    return NextResponse.json({data:result},{status:201});
  } catch(error) { return apiError(error); }
}
