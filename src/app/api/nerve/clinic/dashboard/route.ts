import { NextResponse } from "next/server";
import { getPool } from "@/lib/autonomous/db";
import { getIdentity, requireRole, AccessError, apiError } from "@/lib/autonomous/session";
import { requirePlanFeature } from "@/lib/autonomous/plans";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type DoctorRow = {
  id: string; name: string; specialty: string | null; active: boolean;
  appointments: number; completed: number; cancelled: number;
  patients: number; recorded_payments: number;
};

export async function GET(request: Request) {
  try {
    const actor = await getIdentity(request);
    requireRole(actor, ["admin"]);
    await requirePlanFeature(actor, "clinic.dashboard");
    const url = new URL(request.url);
    const from = url.searchParams.get("from");
    const to = url.searchParams.get("to");
    if (!from || !to || !/^\d{4}-\d{2}-\d{2}$/.test(from) ||
        !/^\d{4}-\d{2}-\d{2}$/.test(to)) {
      throw new AccessError(400, "Indica fechas válidas (AAAA-MM-DD)");
    }
    const start = new Date(from + "T00:00:00Z");
    const end = new Date(to + "T00:00:00Z");
    const days = (end.getTime() - start.getTime()) / 86400000;
    if (!Number.isFinite(days) || days <= 0 || days > 190) {
      throw new AccessError(400, "El periodo debe ser de 1 a 190 días");
    }
    const pool = getPool();
    const [dr, sr, er, pr] = await Promise.all([
      pool.query<DoctorRow>(
        "SELECT u.id,concat_ws(' ',u.first_name,u.last_name) AS name,p.specialty,u.active," +
        "count(a.id)::int AS appointments," +
        "count(a.id) FILTER(WHERE a.status IN('completed','Completado'))::int AS completed," +
        "count(a.id) FILTER(WHERE a.status IN('cancelled','canceled','Cancelado'))::int AS cancelled," +
        "count(DISTINCT a.patient_id)::int AS patients," +
        "COALESCE(sum(a.payment_amount) FILTER(WHERE a.payment_status='pagado'),0)::float8 AS recorded_payments " +
        "FROM public.users u LEFT JOIN public.doctor_profiles p ON p.user_id=u.id AND p.clinic_id=u.clinic_id " +
        "LEFT JOIN public.appointments a ON a.clinic_id=u.clinic_id AND a.doctor_id=u.id " +
        "AND a.start_time >= $2 AND a.start_time < $3 " +
        "WHERE u.clinic_id=$1 AND u.role IN('admin','doctor') " +
        "GROUP BY u.id,p.specialty ORDER BY u.active DESC,u.first_name,u.last_name LIMIT 100",
        [actor.clinicId,start.toISOString(),end.toISOString()],
      ),
      pool.query<{role:string;total:number}>(
        "SELECT role,count(*)::int AS total FROM public.users WHERE clinic_id=$1 AND active GROUP BY role",
        [actor.clinicId],
      ),
      pool.query<{total:number}>(
        "SELECT COALESCE(sum(amount),0)::float8 AS total FROM public.clinic_expenses " +
        "WHERE clinic_id=$1 AND expense_date >= $2::date AND expense_date < $3::date",
        [actor.clinicId,from,to],
      ),
      pool.query<{total:number}>(
        "SELECT count(*)::int AS total FROM public.patients WHERE clinic_id=$1", [actor.clinicId],
      ),
    ]);
    const doctors = dr.rows.map(row => ({
      ...row, recorded_payments: Number(row.recorded_payments) || 0,
      attendance_rate: row.appointments ? Math.round(row.completed / row.appointments * 100) : null,
    }));
    const summary = {
      appointments: doctors.reduce((a,d)=>a+d.appointments,0),
      completed: doctors.reduce((a,d)=>a+d.completed,0),
      cancelled: doctors.reduce((a,d)=>a+d.cancelled,0),
      recorded_payments: doctors.reduce((a,d)=>a+d.recorded_payments,0),
      recorded_expenses: Number(er.rows[0]?.total)||0,
      total_patients: pr.rows[0]?.total??0,
      doctors: doctors.length,
      active_doctors: doctors.filter(d=>d.active).length,
      active_receptionists: sr.rows.find(s=>s.role==="receptionist")?.total??0,
    };
    return NextResponse.json({data:{from,to,summary,doctors},
      caveat:"Pagos registrados en NERVE; no representan depósitos bancarios conciliados."},
      {headers:{"Cache-Control":"private, no-store"}});
  } catch (error) { return apiError(error); }
}
