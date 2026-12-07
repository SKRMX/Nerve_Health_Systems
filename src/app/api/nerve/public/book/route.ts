import { NextResponse } from "next/server";
import { createHmac } from "node:crypto";
import { createVideoRoom } from "@/lib/autonomous/video";
import { notifyConfirmedBooking } from "@/lib/autonomous/notifications";
import { transaction } from "@/lib/autonomous/db";
import { requireText, AccessError, apiError } from "@/lib/autonomous/session";

export const runtime = "nodejs";

type DaySchedule = { active?: boolean; start?: string; end?: string };
type Schedule = {
  duration?: number;
  days?: Record<string,DaySchedule>;
  break_enabled?: boolean;
  break_start?: string;
  break_end?: string;
};
const defaultDays: Record<string,DaySchedule> = {
  "0":{active:false,start:"09:00",end:"14:00"},
  "1":{active:true,start:"09:00",end:"18:00"},
  "2":{active:true,start:"09:00",end:"18:00"},
  "3":{active:true,start:"09:00",end:"18:00"},
  "4":{active:true,start:"09:00",end:"18:00"},
  "5":{active:true,start:"09:00",end:"18:00"},
  "6":{active:false,start:"09:00",end:"14:00"},
};
const dayNames: Record<string,string> = {
  Sun:"0", Mon:"1", Tue:"2", Wed:"3", Thu:"4", Fri:"5", Sat:"6",
};
function parts(date: Date, tz: string) {
  const values = new Intl.DateTimeFormat("en-US", {
    timeZone:tz, weekday:"short",hour:"2-digit",minute:"2-digit",hour12:false,
  }).formatToParts(date);
  return Object.fromEntries(values.map((part)=>[part.type,part.value]));
}
function minutes(value: string | undefined): number {
  if (!value || !/^\d{2}:\d{2}$/.test(value)) return -1;
  const [h,m]=value.split(":").map(Number);
  return h*60+m;
}
function validateSchedule(date:Date, duration:number, tz:string, schedule:Schedule) {
  let clock: Record<string,string>;
  try { clock=parts(date,tz); }
  catch { throw new AccessError(400,"Zona horaria del médico inválida"); }
  const day = schedule.days?.[dayNames[clock.weekday]] || defaultDays[dayNames[clock.weekday]];
  if(!day || !day.active) throw new AccessError(409,"El médico no atiende ese día");
  const time=Number(clock.hour)%24*60 + Number(clock.minute);
  const start=minutes(day.start),end=minutes(day.end);
  if(start<0 || end<=start || time<start || time+duration>end) {
    throw new AccessError(409,"Fuera del horario de atención");
  }
  if ((time-start)%duration!==0) throw new AccessError(409,"No es un inicio de horario disponible");
  if (schedule.break_enabled) {
    const breakStart=minutes(schedule.break_start),breakEnd=minutes(schedule.break_end);
    if (breakStart>=0 && breakEnd>breakStart && time<breakEnd && time+duration>breakStart) {
      throw new AccessError(409,"El médico está en descanso");
    }
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const slug=requireText(body.slug,"Perfil",100);
    if(!/^[a-z0-9-]{3,100}$/.test(slug)) throw new AccessError(400,"Perfil inválido");
    const name=requireText(body.name,"Nombre",160);
    const phone=requireText(body.phone,"Teléfono",32);
    const email=typeof body.email==="string" ? body.email.trim().slice(0,200) : null;
    const start=new Date(body.start_time);
    if(!Number.isFinite(start.valueOf())) throw new AccessError(400,"Horario inválido");
    const now=Date.now();
    if(start.getTime()<now+30*60000 || start.getTime()>now+14*86400000){
      throw new AccessError(400,"Reserva únicamente entre 30 minutos y 14 días de anticipación");
    }
    const desiredType=body.appointment_type==="teleconsulta"?"teleconsulta":"presencial";
    const trustedProxyIp=request.headers.get("x-real-ip")||"unknown";
    const secret=process.env.NERVE_BOOKING_RATE_SECRET||process.env.BETTER_AUTH_SECRET;
    if(!secret) throw new Error("Booking rate-limit secret not configured");
    const fingerprint=createHmac("sha256",secret)
      .update(trustedProxyIp+":"+phone.replace(/\D/g,""))
      .digest("hex");
    const result=await transaction(async (client)=>{
      const {rows}=await client.query(
        "SELECT d.clinic_id,d.user_id,d.full_name,d.schedule_settings,d.timezone," +
        "c.name AS clinic_name,d.teleconsulta_enabled,d.payment_required,d.payment_mode," +
        "d.anticipo_amount,d.teleconsulta_price " +
        "FROM public.doctor_profiles d JOIN public.clinics c ON c.id=d.clinic_id " +
        "JOIN public.users u ON u.id=d.user_id " +
        "WHERE d.slug=$1 AND d.booking_enabled=true AND u.active=true",
        [slug],
      );
      const doctor=rows[0];
      if(!doctor) throw new AccessError(404,"Médico no disponible");
      if(desiredType==="teleconsulta"&&!doctor.teleconsulta_enabled){
        throw new AccessError(400,"Este médico no ofrece teleconsulta");
      }
      // Until the existing Stripe/MP webhook flow has been migrated, prevent
      // confirmations that would inadvertently skip a required payment.
      if(doctor.payment_required || doctor.payment_mode!=="ninguno"){
        throw new AccessError(503,"Reservas con pago en mantenimiento; no se realizó ningún cargo");
      }
      // The advisory lock serializes attempts using the same keyed hash.
      await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))",[fingerprint]);
      const attempts=await client.query<{count:string}>(
        "SELECT count(*)::text AS count FROM nerve.public_booking_attempts " +
        "WHERE fingerprint=$1 AND attempted_at > now()-interval '15 minutes'",[fingerprint],
      );
      if(Number(attempts.rows[0].count)>=5) {
        throw new AccessError(429,"Demasiadas solicitudes; inténtalo más tarde");
      }
      await client.query(
        "INSERT INTO nerve.public_booking_attempts(fingerprint) VALUES($1)",[fingerprint],
      );
      const schedule:Schedule=doctor.schedule_settings||{};
      const duration=Number(schedule.duration)||30;
      if(!Number.isInteger(duration)||duration<10||duration>120){
        throw new AccessError(500,"Configuración de agenda inválida");
      }
      validateSchedule(start,duration,doctor.timezone||"America/Mexico_City",schedule);
      const end=new Date(start.getTime()+duration*60000);
      const videoUrl=desiredType==="teleconsulta"?createVideoRoom():null;
      // Public bookings intentionally DO NOT search pre-existing patients by phone:
      // probing an email/phone must never reveal a patient's identity/history.
      const nameParts=name.split(/\s+/);
      const first=nameParts.shift()||name,last=nameParts.join(" ")||"-";
      const patient=await client.query<{id:string}>(
        "INSERT INTO public.patients(clinic_id,first_name,last_name,phone,email) " +
        "VALUES($1,$2,$3,$4,$5) RETURNING id",
        [doctor.clinic_id,first,last,phone,email],
      );
      const a=await client.query<{id:string}>(
        "INSERT INTO public.appointments" +
        "(clinic_id,doctor_id,patient_id,start_time,end_time,status,appointment_type," +
        "public_patient_name,public_patient_phone,public_patient_email,match_status,teleconsulta_url) " +
        "VALUES($1,$2,$3,$4,$5,'scheduled',$6,$7,$8,$9,'new_patient',$10) RETURNING id",
        [doctor.clinic_id,doctor.user_id,patient.rows[0].id,
          start.toISOString(),end.toISOString(),desiredType,name,phone,email,videoUrl],
      );
      await client.query(
        "INSERT INTO nerve.audit_log(clinic_id,action,target_type,target_id) " +
        "VALUES($1,'public_booking.create','appointment',$2)",
        [doctor.clinic_id,a.rows[0].id],
      );
      return { booking_id:a.rows[0].id, start_time:start.toISOString(),
        end_time:end.toISOString(), appointment_type:desiredType,
        video_url:videoUrl,clinic_id:doctor.clinic_id,
        doctor_name:String(doctor.full_name||"Profesional médico"),
        clinic_name:String(doctor.clinic_name||"NERVE"),
        timezone:String(doctor.timezone||"America/Mexico_City") };
    });
    await notifyConfirmedBooking({
      clinicId:result.clinic_id,appointmentId:result.booking_id,patientName:name,
      phone,email,doctorName:result.doctor_name,clinicName:result.clinic_name,
      startTime:start,timezone:result.timezone,
      appointmentType:desiredType,videoUrl:result.video_url,
    });
    return NextResponse.json({
      booking_id:result.booking_id,start_time:result.start_time,
      end_time:result.end_time,appointment_type:result.appointment_type,
      ...(result.video_url?{video_url:result.video_url}:{})
    },{status:201,headers:{"Cache-Control":"no-store"}});
  } catch(error) { return apiError(error); }
}
