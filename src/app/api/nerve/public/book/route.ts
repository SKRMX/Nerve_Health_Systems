import { NextResponse } from "next/server";
import { createVideoRoom } from "@/lib/autonomous/video";
import { notifyConfirmedBooking } from "@/lib/autonomous/notifications";
import { transaction } from "@/lib/autonomous/db";
import { planFromVerifiedRecord, hasPlanFeature } from "@/lib/autonomous/plans";
import { normalizeBookingIdentity, fingerprintBooking,
  PUBLIC_BOOKING_MAX_PER_DAY } from "@/lib/autonomous/public-booking-policy";
import { requireText, AccessError, apiError } from "@/lib/autonomous/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type DaySchedule={active?:boolean;start?:string;end?:string};
type Schedule={
 duration?:number; days?:Record<string,DaySchedule>;
 break_enabled?:boolean; break_start?:string; break_end?:string;
};
const defaultDays:Record<string,DaySchedule>={
 "0":{active:false,start:"09:00",end:"14:00"},
 "1":{active:true,start:"09:00",end:"18:00"},
 "2":{active:true,start:"09:00",end:"18:00"},
 "3":{active:true,start:"09:00",end:"18:00"},
 "4":{active:true,start:"09:00",end:"18:00"},
 "5":{active:true,start:"09:00",end:"18:00"},
 "6":{active:false,start:"09:00",end:"14:00"},
};
const weekday:Record<string,string>={Sun:"0",Mon:"1",Tue:"2",Wed:"3",Thu:"4",Fri:"5",Sat:"6"};

function localParts(date:Date,timeZone:string) {
 let parts:Intl.DateTimeFormatPart[];
 try {
  parts=new Intl.DateTimeFormat("en-US",{
   timeZone,weekday:"short",year:"numeric",month:"2-digit",day:"2-digit",
   hour:"2-digit",minute:"2-digit",hourCycle:"h23",
  }).formatToParts(date);
 } catch {throw new AccessError(400,"Zona horaria inválida");}
 return Object.fromEntries(parts.map(part=>[part.type,part.value]));
}
function localDay(date:Date,timeZone:string) {
 const p=localParts(date,timeZone);
 return p.year+"-"+p.month+"-"+p.day;
}
function minutes(value:string|undefined) {
 if(!value||!/^\d\d:\d\d$/.test(value))return -1;
 const [h,m]=value.split(":").map(Number);
 return h>=0&&h<24&&m>=0&&m<60?h*60+m:-1;
}
function validateSchedule(start:Date,duration:number,timeZone:string,schedule:Schedule) {
 const p=localParts(start,timeZone);
 const day=schedule.days?.[weekday[p.weekday]]||defaultDays[weekday[p.weekday]];
 if(!day?.active)throw new AccessError(409,"El médico no atiende ese día");
 const time=Number(p.hour)*60+Number(p.minute);
 const from=minutes(day.start),to=minutes(day.end);
 if(from<0||to<=from||time<from||time+duration>to||(time-from)%duration!==0) {
  throw new AccessError(409,"Horario no disponible");
 }
 if(schedule.break_enabled) {
  const startBreak=minutes(schedule.break_start),endBreak=minutes(schedule.break_end);
  if(startBreak>=0&&endBreak>startBreak&&time<endBreak&&time+duration>startBreak)
   throw new AccessError(409,"Horario de descanso");
 }
}

type Verified={entitlement_key:string|null;subscription_status:string|null;period_end:string|Date|null};
export async function POST(request:Request) {
 try {
  const body:unknown=await request.json();
  if(!body||typeof body!=="object"||Array.isArray(body))throw new AccessError(400,"Reserva inválida");
  const input=body as Record<string,unknown>;
  const slug=requireText(input.slug,"Médico",100);
  if(!/^[a-z0-9-]{3,100}$/.test(slug))throw new AccessError(400,"Enlace inválido");
  const name=requireText(input.name,"Nombre",160);
  let email:string,phone:string;
  try {
   ({email,phone}=normalizeBookingIdentity(input.email,input.phone));
  } catch(e){throw new AccessError(400,e instanceof Error?e.message:"Contacto inválido");}
  const start=new Date(String(input.start_time||""));
  const now=Date.now();
  if(!Number.isFinite(start.valueOf())||start.getTime()<now+30*60000||
     start.getTime()>now+14*86400000)
   throw new AccessError(400,"Reserva entre 30 minutos y 14 días de anticipación");
  const requestedType=input.appointment_type==="teleconsulta"?"teleconsulta":"presencial";
  const reminderConsent=input.reminder_consent===true;
  const secret=process.env.NERVE_BOOKING_RATE_SECRET||process.env.BETTER_AUTH_SECRET;
  if(!secret||secret.length<32)throw new Error("Booking rate secret missing");
  const emailHash=fingerprintBooking(secret,"email",email);
  const phoneHash=fingerprintBooking(secret,"phone",phone);
  const hashes=[emailHash,phoneHash].sort();
  // Only a trusted reverse proxy supplies x-real-ip. Missing IP must not
  // merge unrelated visitors into a single global "unknown" rate bucket.
  const trustedIp=request.headers.get("x-real-ip");
  const rateKeys=[...hashes,...(trustedIp?[fingerprintBooking(secret,"ip",trustedIp)]:[])].sort();
  // Persist rate counters independently: invalid or conflicting appointments
  // must not roll back the attempt history.
  await transaction(async client=>{
   for(const key of rateKeys)await client.query(
    "SELECT pg_advisory_xact_lock(hashtextextended($1,0))",[key]);
   const results=await client.query<{fingerprint:string;attempts:number}>(
    "SELECT fingerprint,count(*)::int AS attempts FROM nerve.public_booking_attempts "+
    "WHERE fingerprint=ANY($1::text[]) AND attempted_at>now()-interval '15 minutes' "+
    "GROUP BY fingerprint",[rateKeys]);
   if(results.rows.some(x=>x.attempts>=5))throw new AccessError(429,"Demasiados intentos. Intenta más tarde.");
   await client.query(
    "INSERT INTO nerve.public_booking_attempts(fingerprint) SELECT unnest($1::text[])",[rateKeys]);
  });

  const result=await transaction(async client=>{
   const profiles=await client.query<{
    clinic_id:string;user_id:string;full_name:string|null;clinic_name:string;
    teleconsulta_enabled:boolean;schedule_settings:Schedule;timezone:string;
   }>(
    "SELECT d.clinic_id,d.user_id,d.full_name,d.schedule_settings,d.timezone,"+
    "d.teleconsulta_enabled,c.name AS clinic_name FROM public.doctor_profiles d "+
    "JOIN public.clinics c ON c.id=d.clinic_id "+
    "JOIN public.users u ON u.id=d.user_id "+
    "WHERE d.slug=$1 AND d.booking_enabled=true AND u.active=true",[slug]);
   const doctor=profiles.rows[0];
   if(!doctor)throw new AccessError(404,"Página de reservas no disponible");
   const sub=await client.query<Verified>(
    "SELECT entitlement_key,subscription_status,period_end "+
    "FROM nerve.revenuecat_clinic_state WHERE clinic_id=$1",[doctor.clinic_id]);
   const tier=planFromVerifiedRecord(sub.rows[0]??null);
   if(!hasPlanFeature(tier,"public.booking"))throw new AccessError(404,"Página de reservas no disponible");
   if(requestedType==="teleconsulta"&&
      (!hasPlanFeature(tier,"video.consultation")||!doctor.teleconsulta_enabled))
    throw new AccessError(400,"Este profesional no ofrece videollamada");

   const zone=doctor.timezone||"America/Mexico_City";
   const bookedDay=localDay(new Date(),"America/Mexico_City"),
     appointmentDay=localDay(start,zone);
   // Prevent parallel requests bypassing either the email or phone cap.
   for(const hash of hashes)await client.query(
    "SELECT pg_advisory_xact_lock(hashtextextended($1,0))",[hash]);
   // Separate counts avoid charging a stranger's matching email and another
   // stranger's matching phone against a combined false-positive total.
   const usage=await client.query<{
     email_created:number;phone_created:number;
     email_appointment:number;phone_appointment:number;
   }>(
    "SELECT "+
    "count(*) FILTER(WHERE booked_day=$3::date AND email_hash=$1)::int AS email_created,"+
    "count(*) FILTER(WHERE booked_day=$3::date AND phone_hash=$2)::int AS phone_created,"+
    "count(*) FILTER(WHERE appointment_local_date=$4::date AND email_hash=$1)::int AS email_appointment,"+
    "count(*) FILTER(WHERE appointment_local_date=$4::date AND phone_hash=$2)::int AS phone_appointment "+
    "FROM nerve.public_booking_quota WHERE email_hash=$1 OR phone_hash=$2",
    [emailHash,phoneHash,bookedDay,appointmentDay]);
   if(Object.values(usage.rows[0]).some(count=>count>=PUBLIC_BOOKING_MAX_PER_DAY))
    throw new AccessError(429,"Máximo dos citas al día con este correo o teléfono");

   if(requestedType==="teleconsulta" && process.env.NERVE_VIDEO_ENABLED!=="true") {
    throw new AccessError(503,"Las videollamadas no están disponibles todavía");
   }
   const schedule=doctor.schedule_settings||{};
   const duration=Number(schedule.duration)||30;
   if(!Number.isInteger(duration)||duration<10||duration>120)
    throw new AccessError(503,"Agenda no disponible");
   validateSchedule(start,duration,zone,schedule);
   const end=new Date(start.getTime()+duration*60000);
   // No payment-related input is accepted or passed to the appointment row.
   const namePieces=name.split(/\s+/);
   const first=namePieces.shift()||name,last=namePieces.join(" ")||"-";
   const patient=await client.query<{id:string}>(
    "INSERT INTO public.patients(clinic_id,first_name,last_name,phone,email) "+
    "VALUES($1,$2,$3,$4,$5) RETURNING id",[doctor.clinic_id,first,last,phone,email]);
   const videoUrl=requestedType==="teleconsulta"?createVideoRoom():null;
   const appointment=await client.query<{id:string}>(
    "INSERT INTO public.appointments"+
    "(clinic_id,doctor_id,patient_id,start_time,end_time,status,appointment_type,"+
    "public_patient_name,public_patient_phone,public_patient_email,match_status,teleconsulta_url,reminder_consent) "+
    "VALUES($1,$2,$3,$4,$5,'scheduled',$6,$7,$8,$9,'new_patient',$10,$11) RETURNING id",
    [doctor.clinic_id,doctor.user_id,patient.rows[0].id,
     start.toISOString(),end.toISOString(),requestedType,name,phone,email,videoUrl,reminderConsent]);
   await client.query(
    "INSERT INTO nerve.public_booking_quota"+
    "(appointment_id,clinic_id,email_hash,phone_hash,booked_day,appointment_local_date) "+
    "VALUES($1,$2,$3,$4,$5,$6)",
    [appointment.rows[0].id,doctor.clinic_id,emailHash,phoneHash,bookedDay,appointmentDay]);
   await client.query(
    "INSERT INTO nerve.audit_log(clinic_id,action,target_type,target_id) "+
    "VALUES($1,'public_booking.create','appointment',$2)",
    [doctor.clinic_id,appointment.rows[0].id]);
   return {booking_id:appointment.rows[0].id,start_time:start.toISOString(),
    end_time:end.toISOString(),appointment_type:requestedType,video_url:videoUrl,
    clinic_id:doctor.clinic_id,doctor_name:doctor.full_name||"Profesional médico",
    clinic_name:doctor.clinic_name,timezone:zone};
  });
  // No external payment processor is invoked.
  await notifyConfirmedBooking({
   clinicId:result.clinic_id,appointmentId:result.booking_id,patientName:name,
   phone,email,doctorName:result.doctor_name,clinicName:result.clinic_name,
   startTime:start,timezone:result.timezone,appointmentType:requestedType,
   videoUrl:result.video_url,
  });
  return NextResponse.json({
   booking_id:result.booking_id,start_time:result.start_time,
   end_time:result.end_time,appointment_type:result.appointment_type,
   ...(result.video_url?{video_url:result.video_url}:{}),
  },{status:201,headers:{"Cache-Control":"no-store"}});
 } catch(error) {return apiError(error);}
}
