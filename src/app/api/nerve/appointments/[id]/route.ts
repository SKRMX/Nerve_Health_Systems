import { NextResponse } from "next/server";
import { transaction } from "@/lib/autonomous/db";
import { getIdentity, requireRole, parseUuid, AccessError, apiError } from "@/lib/autonomous/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };

const allowed: Record<string,string> = {
  "Programado": "scheduled", "scheduled": "scheduled",
  "En sala": "checked_in", "checked_in": "checked_in",
  "Completado": "completed", "completed": "completed",
  "Cancelado": "cancelled", "cancelled": "cancelled",
};

// Status changes are auditable; DELETE never destroys a medical booking.
async function changeStatus(request: Request, id: string, status: string) {
  const actor = await getIdentity(request);
  requireRole(actor, ["admin", "doctor", "receptionist"]);
  const value = allowed[status];
  if (!value) throw new AccessError(400, "Estado de cita inválido");
  const row = await transaction(async db => {
    const result = await db.query(
      "UPDATE public.appointments SET status=$3,updated_at=now() " +
      "WHERE id=$1 AND clinic_id=$2 AND ($4::text IS NULL OR doctor_id=$4) " +
      "RETURNING id,clinic_id,doctor_id,patient_id,title,start_time,end_time,status," +
      "appointment_type,teleconsulta_url,notes,public_patient_name",
      [id,actor.clinicId,value,actor.role==="doctor" ? actor.userId : null],
    );
    if (!result.rowCount) throw new AccessError(404, "Cita no encontrada");
    await db.query(
      "INSERT INTO nerve.audit_log(clinic_id,actor_id,action,target_type,target_id) " +
      "VALUES($1,$2,$3,'appointment',$4)",
      [actor.clinicId,actor.userId,"appointment.status."+value,id],
    );
    return result.rows[0];
  });
  return NextResponse.json({data:row},{headers:{"Cache-Control":"private, no-store"}});
}

export async function PATCH(request: Request,{params}:Params) {
  try {
    const id=parseUuid((await params).id,"Cita");
    const body:unknown=await request.json();
    if (!body || typeof body!=="object" || Array.isArray(body)) {
      throw new AccessError(400,"Solicitud inválida");
    }
    const status=(body as Record<string,unknown>).status;
    if(typeof status!=="string") throw new AccessError(400,"Estado inválido");
    return await changeStatus(request,id,status);
  }catch(error){return apiError(error);}
}

export async function DELETE(request: Request,{params}:Params) {
  try {
    const id=parseUuid((await params).id,"Cita");
    return await changeStatus(request,id,"cancelled");
  }catch(error){return apiError(error);}
}
