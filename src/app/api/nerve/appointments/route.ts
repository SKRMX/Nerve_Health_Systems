import { NextResponse } from "next/server";
import { getPool, transaction } from "@/lib/autonomous/db";
import { requirePlanFeature } from "@/lib/autonomous/plans";
import {
  getIdentity, requireRole, parseUuid, requireText, AccessError, apiError,
} from "@/lib/autonomous/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const actor = await getIdentity(request);
    requireRole(actor, ["admin", "doctor", "receptionist"]);
    const url = new URL(request.url);
    const start = url.searchParams.get("from");
    const end = url.searchParams.get("to");
    if (!start || !end || !Number.isFinite(Date.parse(start)) || !Number.isFinite(Date.parse(end))) {
      throw new AccessError(400, "Especifica from y to como fechas ISO válidas");
    }
    if (Date.parse(end) - Date.parse(start) > 90 * 86400000) {
      throw new AccessError(400, "Máximo 90 días de calendario por consulta");
    }
    const doctor = url.searchParams.get("doctor_id");
    const doctorId = doctor
      ? requireText(doctor, "Médico", 200)
      : actor.role === "doctor" ? actor.userId : null;
    if (actor.role === "doctor" && doctorId !== actor.userId) {
      throw new AccessError(403, "Solo puedes consultar tus propias citas");
    }
    const result = await getPool().query(
      "SELECT a.id,a.clinic_id,a.doctor_id,a.patient_id,a.start_time,a.end_time,a.status,a.notes,a.title,a.type," +
      "a.appointment_type,a.teleconsulta_url,a.payment_status,a.payment_amount::double precision AS payment_amount," +
      "COALESCE(a.public_patient_name,concat_ws(' ',p.first_name,p.last_name)) AS public_patient_name," +
      "p.first_name AS patient_first_name,p.last_name AS patient_last_name " +
      "FROM public.appointments a LEFT JOIN public.patients p ON p.id=a.patient_id " +
      "WHERE a.clinic_id=$1 AND a.start_time >= $2 AND a.start_time < $3 " +
      "AND ($4::text IS NULL OR a.doctor_id=$4) ORDER BY a.start_time LIMIT 1000",
      [actor.clinicId,start,end,doctorId],
    );
    return NextResponse.json({ data: result.rows }, { headers: { "Cache-Control": "no-store" } });
  } catch(error) { return apiError(error); }
}

export async function POST(request: Request) {
  try {
    const actor = await getIdentity(request);
    requireRole(actor, ["admin", "doctor", "receptionist"]);
    const body = await request.json();
    const patientId = parseUuid(body.patient_id, "Paciente");
    const doctorId = actor.role === "doctor"
      ? actor.userId : requireText(body.doctor_id, "Médico", 200);
    const start = new Date(body.start_time);
    const end = new Date(body.end_time);
    if (!Number.isFinite(start.valueOf()) || !Number.isFinite(end.valueOf()) ||
      start >= end || end.getTime() - start.getTime() > 240 * 60000) {
      throw new AccessError(400, "Horario inválido (duración máxima cuatro horas)");
    }
    const type = body.appointment_type === "teleconsulta" ? "teleconsulta" : "presencial";
    if (type === "teleconsulta") {
      await requirePlanFeature(actor, "video.consultation");
      if (process.env.NERVE_VIDEO_ENABLED !== "true") {
        throw new AccessError(503, "Videollamadas todavía no disponibles");
      }
    }
    if (body.reminder_consent !== undefined && typeof body.reminder_consent !== "boolean") {
      throw new AccessError(400, "Consentimiento de recordatorios inválido");
    }
    const reminderConsent = body.reminder_consent === true;
    if (reminderConsent) await requirePlanFeature(actor, "reminders.automated");
    const note = typeof body.notes === "string" ? body.notes.slice(0, 3000) : null;
    const title = typeof body.title === "string" ? body.title.trim().slice(0, 250) : null;

    if (start.getTime() < Date.now() - 60000 ||
        start.getTime() > Date.now() + 366 * 86400000) {
      throw new AccessError(400, "La cita debe programarse en una fecha futura");
    }
    const result = await transaction(async (client) => {
      // Serialize scheduling by clinician to avoid overlapping appointments
      // even if two users save at the same time.
      await client.query("SELECT pg_advisory_xact_lock(hashtext($1))",
        [actor.clinicId + ":" + doctorId]);
      const check = await client.query(
        "SELECT (SELECT count(*) FROM public.users WHERE id=$2 AND clinic_id=$1 AND active) AS doctors, " +
        "(SELECT count(*) FROM public.patients WHERE id=$3 AND clinic_id=$1) AS patients",
        [actor.clinicId, doctorId, patientId],
      );
      if (Number(check.rows[0].doctors) !== 1 || Number(check.rows[0].patients) !== 1) {
        throw new AccessError(404, "Paciente o médico no pertenece a esta clínica");
      }
      const conflict = await client.query(
        "SELECT id FROM public.appointments WHERE clinic_id=$1 AND doctor_id=$2 " +
        "AND status NOT IN('cancelled','canceled','Cancelado') " +
        "AND start_time < $4 AND end_time > $3 LIMIT 1",
        [actor.clinicId, doctorId, start.toISOString(), end.toISOString()],
      );
      if (conflict.rowCount) {
        throw new AccessError(409, "El médico ya tiene una cita en ese horario");
      }
      const appointment = await client.query(
        "INSERT INTO public.appointments " +
        "(clinic_id,doctor_id,patient_id,start_time,end_time,status,appointment_type,notes,title,reminder_consent) " +
        "VALUES ($1,$2,$3,$4,$5,'scheduled',$6,$7,$8,$9) " +
        "RETURNING id,clinic_id,doctor_id,patient_id,start_time,end_time,status,appointment_type,notes,title,teleconsulta_url",
        [actor.clinicId,doctorId,patientId,start.toISOString(),end.toISOString(),type,note,title,reminderConsent],
      );
      await client.query(
        "INSERT INTO nerve.audit_log(clinic_id,actor_id,action,target_type,target_id) " +
        "VALUES($1,$2,'appointment.create','appointment',$3)",
        [actor.clinicId,actor.userId,appointment.rows[0].id],
      );
      return appointment.rows[0];
    });
    return NextResponse.json({ data: result },{status:201});
  } catch(error) { return apiError(error); }
}
