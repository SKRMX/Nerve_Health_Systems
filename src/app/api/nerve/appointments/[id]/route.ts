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
    const payload=body as Record<string,unknown>;
    if(Object.hasOwn(payload,"start_time") || Object.hasOwn(payload,"end_time")) {
      if(Object.hasOwn(payload,"status")) throw new AccessError(400,"Edita la fecha y el estado por separado");
      const actor=await getIdentity(request);
      requireRole(actor, ["admin","doctor","receptionist"]);
      const start=payload.start_time,end=payload.end_time;
      if(typeof start!=="string" || typeof end!=="string" ||
         !/^[0-9]{4}-[0-9]{2}-[0-9]{2}T/.test(start) || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}T/.test(end) ||
         !Number.isFinite(Date.parse(start)) || !Number.isFinite(Date.parse(end))) {
        throw new AccessError(400,"Fecha de cita inválida");
      }
      const startDate=new Date(start),endDate=new Date(end);
      const duration=endDate.getTime()-startDate.getTime();
      if(startDate.getTime()<=Date.now()-60000 ||
         duration<5*60000 || duration>8*3600000 ||
         startDate.getTime()>Date.now()+366*86400000) {
        throw new AccessError(400,"La nueva cita debe ser futura y durar entre 5 minutos y 8 horas");
      }
      const title=payload.title;
      const notes=payload.notes;
      if(title!==undefined && (typeof title!=="string" || !title.trim() || title.length>200)) {
        throw new AccessError(400,"Motivo de consulta inválido");
      }
      if(notes!==undefined && (typeof notes!=="string" || notes.length>3000)) {
        throw new AccessError(400,"Notas de cita inválidas");
      }
      const updated=await transaction(async db=>{
        const target = await db.query<{ doctor_id: string }>(
          "SELECT doctor_id FROM public.appointments WHERE id=$1 AND clinic_id=$2 " +
          "AND ($3::text IS NULL OR doctor_id=$3)",
          [id,actor.clinicId,actor.role==="doctor"?actor.userId:null],
        );
        if (!target.rowCount) throw new AccessError(404, "Cita no encontrada");
        await db.query("SELECT pg_advisory_xact_lock(hashtext($1))",
          [actor.clinicId + ":" + target.rows[0].doctor_id]);
        const overlap = await db.query(
          "SELECT id FROM public.appointments WHERE clinic_id=$1 AND doctor_id=$2 AND id<>$3 " +
          "AND status NOT IN('cancelled','canceled','Cancelado') " +
          "AND start_time < $5 AND end_time > $4 LIMIT 1",
          [actor.clinicId,target.rows[0].doctor_id,id,startDate.toISOString(),endDate.toISOString()],
        );
        if (overlap.rowCount) throw new AccessError(409, "El médico ya tiene una cita en ese horario");
        const result=await db.query(
          "UPDATE public.appointments SET start_time=$3,end_time=$4," +
          "title=COALESCE($5,title),notes=COALESCE($6,notes),updated_at=now() " +
          "WHERE id=$1 AND clinic_id=$2 AND ($7::text IS NULL OR doctor_id=$7) " +
          "AND status NOT IN('cancelled','canceled','completed') " +
          "RETURNING id,clinic_id,doctor_id,patient_id,title,start_time,end_time,status," +
          "appointment_type,teleconsulta_url,notes,public_patient_name",
          [id,actor.clinicId,startDate.toISOString(),endDate.toISOString(),
           title===undefined?null:title.trim(),notes===undefined?null:notes,
           actor.role==="doctor"?actor.userId:null],
        );
        if(!result.rowCount) throw new AccessError(404,"Cita no encontrada o ya finalizada");
        await db.query(
          "INSERT INTO nerve.audit_log(clinic_id,actor_id,action,target_type,target_id) " +
          "VALUES($1,$2,'appointment.reschedule','appointment',$3)",
          [actor.clinicId,actor.userId,id],
        );
        return result.rows[0];
      });
      // Deliberately do not claim/send an Evolution API WhatsApp notification.
      return NextResponse.json({data:updated},{
        headers:{"Cache-Control":"private, no-store"},
      });
    }
    const status=payload.status;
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
