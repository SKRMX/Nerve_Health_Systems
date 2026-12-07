import { NextResponse } from "next/server";
import { requirePlanFeature } from "@/lib/autonomous/plans";
import { getPool } from "@/lib/autonomous/db";
import { getIdentity, requireRole, AccessError, apiError } from "@/lib/autonomous/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type DoctorAggregate = {
  id: string;
  first_name: string | null;
  last_name: string | null;
  specialty: string | null;
  total: number;
  completed: number;
  cancelled: number;
  scheduled: number;
  patients: number;
};

export async function GET(request: Request) {
  try {
    const actor = await getIdentity(request);
    requireRole(actor, ["admin","doctor"]);
    const plan = await requirePlanFeature(actor, "reports.advanced");
    const url = new URL(request.url);
    const from = url.searchParams.get("from");
    const to = url.searchParams.get("to");
    if (!from || !to || !Number.isFinite(Date.parse(from)) ||
        !Number.isFinite(Date.parse(to)) || Date.parse(to) <= Date.parse(from) ||
        Date.parse(to) - Date.parse(from) > 190 * 86400000) {
      throw new AccessError(400, "Periodo inválido. Selecciona hasta seis meses.");
    }

    const scopedDoctor = actor.role === "doctor" || plan !== "clinic" ? actor.userId : null;
    const { rows } = await getPool().query<DoctorAggregate>(
      "SELECT u.id,u.first_name,u.last_name,d.specialty," +
      "count(a.id)::int AS total," +
      "count(a.id) FILTER(WHERE a.status IN('completed','Completado'))::int AS completed," +
      "count(a.id) FILTER(WHERE a.status IN('cancelled','canceled','Cancelado'))::int AS cancelled," +
      "count(a.id) FILTER(WHERE a.status IN('scheduled','checked_in','Programado','En sala'))::int AS scheduled," +
      "count(DISTINCT a.patient_id)::int AS patients " +
      "FROM public.users u LEFT JOIN public.doctor_profiles d ON d.user_id=u.id AND d.clinic_id=u.clinic_id " +
      "LEFT JOIN public.appointments a ON a.doctor_id=u.id AND a.clinic_id=u.clinic_id " +
      "AND a.start_time >= $2 AND a.start_time < $3 " +
      "WHERE u.clinic_id=$1 AND u.active=true AND u.role IN('admin','doctor') " +
      "AND ($4::text IS NULL OR u.id=$4) " +
      "GROUP BY u.id,d.specialty ORDER BY u.first_name,u.last_name LIMIT 150",
      [actor.clinicId,new Date(from).toISOString(),new Date(to).toISOString(),scopedDoctor],
    );
    const doctors = rows.map(row => ({
      ...row,
      name: [row.first_name,row.last_name].filter(Boolean).join(" ") || "Profesional médico",
      completion_rate: row.total > 0 ? Math.round(row.completed / row.total * 100) : null,
    }));
    const totals = doctors.reduce(
      (all,doctor) => ({
        total_appointments: all.total_appointments+doctor.total,
        completed_appointments: all.completed_appointments+doctor.completed,
        cancelled_appointments: all.cancelled_appointments+doctor.cancelled,
        scheduled_appointments: all.scheduled_appointments+doctor.scheduled,
      }),
      {total_appointments:0,completed_appointments:0,cancelled_appointments:0,scheduled_appointments:0},
    );
    const patientQuery = scopedDoctor
      ? "SELECT count(DISTINCT patient_id)::int AS total FROM public.appointments " +
        "WHERE clinic_id=$1 AND doctor_id=$2"
      : "SELECT count(*)::int AS total FROM public.patients WHERE clinic_id=$1";
    const patients = await getPool().query<{total:number}>(
      patientQuery,scopedDoctor?[actor.clinicId,scopedDoctor]:[actor.clinicId],
    );
    return NextResponse.json({
      data:{
        from:new Date(from).toISOString(),to:new Date(to).toISOString(),
        total_patients:patients.rows[0]?.total ?? 0,
        active_doctors:doctors.length,
        ...totals,
        completion_rate:totals.total_appointments > 0
          ? Math.round(totals.completed_appointments/totals.total_appointments*100) : null,
        doctors,
      },
    },{headers:{"Cache-Control":"private, no-store"}});
  } catch(error){return apiError(error);}
}
