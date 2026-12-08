import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { getPool } from "@/lib/autonomous/db";
import { sendEmail } from "@/lib/notifications/email";
import { emailReminder } from "@/lib/notifications/templates";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// This endpoint never reads legacy Supabase. A scheduler must call POST with
// Authorization: Bearer <NERVE_AUTONOMOUS_CRON_SECRET>.
// No patient contact is returned in the response.
type Upcoming = {
  id: string; clinic_id: string; start_time: Date; offset_hours: 24 | 48;
  patient_name: string; email: string; doctor_name: string; clinic_name: string;
  timezone: string; appointment_type: string; teleconsulta_url: string | null;
};
const eligibleSql = `
  SELECT a.id,a.clinic_id,a.start_time,a.appointment_type,a.teleconsulta_url,
   coalesce(nullif(trim(a.public_patient_name),''),trim(concat_ws(' ',p.first_name,p.last_name)),'Paciente') AS patient_name,
   lower(coalesce(nullif(trim(a.public_patient_email),''),nullif(trim(p.email),''))) AS email,
   coalesce(nullif(trim(d.full_name),''),'Su médico') AS doctor_name,
   c.name AS clinic_name,
   coalesce(nullif(d.timezone,''),'America/Mexico_City') AS timezone,
   case WHEN a.start_time BETWEEN now()+interval '23 hours' AND now()+interval '25 hours' THEN 24 ELSE 48 END AS offset_hours
  FROM public.appointments a
  JOIN public.doctor_profiles d ON d.user_id=a.doctor_id AND d.clinic_id=a.clinic_id
  JOIN public.clinics c ON c.id=a.clinic_id
  LEFT JOIN public.patients p ON p.id=a.patient_id AND p.clinic_id=a.clinic_id
  JOIN nerve.revenuecat_clinic_state rc ON rc.clinic_id=a.clinic_id
  WHERE a.reminder_consent=true AND a.status IN ('scheduled','checked_in')
    AND d.email_reminders_enabled=true
    AND rc.subscription_status='active' AND rc.period_end>now()
    AND rc.entitlement_key IN ('nerve_solo','nerve_clinic')
    AND a.start_time BETWEEN now()+interval '23 hours' AND now()+interval '49 hours'
    AND (a.start_time BETWEEN now()+interval '23 hours' AND now()+interval '25 hours'
      OR a.start_time BETWEEN now()+interval '47 hours' AND now()+interval '49 hours')
    AND coalesce(nullif(trim(a.public_patient_email),''),nullif(trim(p.email),'')) IS NOT NULL
  ORDER BY a.start_time,a.id LIMIT 100
`;
function authenticated(request: Request): boolean {
  const secret = process.env.NERVE_AUTONOMOUS_CRON_SECRET;
  if (!secret || secret.length < 32) return false;
  const actual = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from("Bearer " + secret);
  return actual.length === expected.length && timingSafeEqual(actual,expected);
}
function escapeHtml(text: string) {
  return text.replace(/&/g,"&amp;").replace(/</g,"&lt;")
    .replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
}
function format(date: Date, timezone: string, options: Intl.DateTimeFormatOptions) {
  try { return new Intl.DateTimeFormat("es-MX",{ timeZone:timezone,...options }).format(date); }
  catch { return new Intl.DateTimeFormat("es-MX",{timeZone:"America/Mexico_City",...options}).format(date); }
}
export async function POST(request: Request) {
  if (!authenticated(request)) return NextResponse.json({error:"No autorizado"},{status:401});
  const query = new URL(request.url);
  const dryRun = query.searchParams.get("dry_run")==="1";
  // Dry runs are allowed even while sending is disabled: no modifications, no messages.
  if (!dryRun && process.env.NERVE_AUTONOMOUS_REMINDERS_ENABLED!=="true")
    return NextResponse.json({error:"Recordatorios desactivados"},{status:503});
  if (!dryRun && !process.env.RESEND_API_KEY)
    return NextResponse.json({error:"Proveedor de correo no configurado"},{status:503});
  try {
    const pool = getPool();
    const {rows} = await pool.query<Upcoming>(eligibleSql);
    if (dryRun) {
      return NextResponse.json({dry_run:true,eligible:rows.length,truncated:rows.length===100},
        {headers:{"Cache-Control":"no-store"}});
    }
    let sent=0, failed=0, alreadyClaimed=0;
    for (const booking of rows) {
      // A single-attempt ledger deliberately favors no duplicate notifications.
      // Crashed/failed sends require explicit operator intervention, never automatic retry.
      const claimed = await pool.query(
        "INSERT INTO nerve.reminder_dispatches(appointment_id,offset_hours,channel,status) "+
        "VALUES($1,$2,'email','sending') ON CONFLICT DO NOTHING RETURNING appointment_id",
        [booking.id,booking.offset_hours],
      );
      if (!claimed.rowCount) {alreadyClaimed++;continue;}
      let ok=false;
      try {
        const time=new Date(booking.start_time);
        const template=emailReminder({
          patientName:escapeHtml(booking.patient_name),
          doctorName:escapeHtml(booking.doctor_name),
          clinicName:escapeHtml(booking.clinic_name),
          date:format(time,booking.timezone,{dateStyle:"full"}),
          time:format(time,booking.timezone,{timeStyle:"short"}),
          type:booking.appointment_type==="teleconsulta"?"Videoconsulta":"Presencial",
          title:"Consulta médica",
          // Links only sent by the reviewed video integration in the future.
        },booking.offset_hours);
        const response=await sendEmail({to:booking.email,subject:template.subject,html:template.html});
        ok=response.success;
      } catch { ok=false; }
      await pool.query(
        "UPDATE nerve.reminder_dispatches SET status=$4,sent_at=CASE WHEN $4='sent' THEN now() ELSE NULL END,"+
        "error_code=CASE WHEN $4='failed' THEN 'provider_failed' ELSE NULL END "+
        "WHERE appointment_id=$1 AND offset_hours=$2 AND channel=$3",
        [booking.id,booking.offset_hours,"email",ok?"sent":"failed"],
      );
      if(ok)sent++;else failed++;
    }
    return NextResponse.json({sent,failed,alreadyClaimed,eligible:rows.length},
      {headers:{"Cache-Control":"no-store"}});
  } catch (error) {
    console.error("[NERVE] autonomous reminder job failed",error instanceof Error?error.message:"unexpected");
    return NextResponse.json({error:"No se pudo ejecutar el trabajo"},{status:503});
  }
}
