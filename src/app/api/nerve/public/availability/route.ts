import { NextResponse } from "next/server";
import { getPool } from "@/lib/autonomous/db";
import { getVerifiedPlan } from "@/lib/autonomous/plans";
import { AccessError, apiError } from "@/lib/autonomous/session";

export const runtime="nodejs";
export const dynamic="force-dynamic";

type Day={active?:boolean;start?:string;end?:string};
type Settings={
 duration?:number;
 days?:Record<string,Day>;
 break_enabled?:boolean;
 break_start?:string;
 break_end?:string;
};
type Existing={start_time:Date;end_time:Date};
const weekday:Record<string,string>={
 Sun:"0",Mon:"1",Tue:"2",Wed:"3",Thu:"4",Fri:"5",Sat:"6",
};
const defaultDays:Record<string,Day>={
 "0":{active:false,start:"09:00",end:"14:00"},
 "1":{active:true,start:"09:00",end:"18:00"},
 "2":{active:true,start:"09:00",end:"18:00"},
 "3":{active:true,start:"09:00",end:"18:00"},
 "4":{active:true,start:"09:00",end:"18:00"},
 "5":{active:true,start:"09:00",end:"18:00"},
 "6":{active:false,start:"09:00",end:"14:00"},
};
function minutes(value:string|undefined):number{
 if(!value||!/^\d\d:\d\d$/.test(value))return -1;
 const [h,m]=value.split(":").map(Number);
 return h>=0&&h<24&&m>=0&&m<60?h*60+m:-1;
}
export async function GET(request:Request){
 try{
  const slug=new URL(request.url).searchParams.get("slug")||"";
  if(!/^[a-z0-9-]{3,100}$/.test(slug))throw new AccessError(404,"Médico no encontrado");
  const pool=getPool();
  const profile=await pool.query<{
    user_id:string;clinic_id:string;slug:string;full_name:string;specialty:string;
    clinic_name:string;teleconsulta_enabled:boolean;teleconsulta_price:string;
    schedule_settings:Settings;timezone:string;payment_required:boolean;
    payment_mode:string;
  }>(
    "SELECT d.user_id,d.clinic_id,d.slug,d.full_name,d.specialty,c.name AS clinic_name,"+
    "d.teleconsulta_enabled,d.teleconsulta_price,d.schedule_settings,d.timezone,"+
    "d.payment_required,d.payment_mode FROM public.doctor_profiles d "+
    "JOIN public.clinics c ON c.id=d.clinic_id JOIN public.users u ON u.id=d.user_id "+
    "WHERE d.slug=$1 AND d.booking_enabled=true AND u.active=true",
    [slug],
  );
  const doctor=profile.rows[0];
  if(!doctor)throw new AccessError(404,"Médico no encontrado");
  if((await getVerifiedPlan(doctor.clinic_id))==="free")
    throw new AccessError(404,"El enlace de reservas no está disponible");
  const settings:Settings=doctor.schedule_settings||{};
  const duration=Number(settings.duration||30);
  if(!Number.isInteger(duration)||duration<10||duration>120)
    throw new AccessError(503,"Agenda no disponible");
  const timezone=doctor.timezone||"America/Mexico_City";
  let formatter:Intl.DateTimeFormat;
  try{
    formatter=new Intl.DateTimeFormat("en-US",{
      timeZone:timezone,weekday:"short",year:"numeric",month:"2-digit",
      day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23",
    });
  }catch{throw new AccessError(503,"Zona horaria no disponible");}
  const now=Date.now();
  const from=new Date(now+30*60000);
  const to=new Date(now+14*86400000);
  const appts=await pool.query<Existing>(
    "SELECT start_time,end_time FROM public.appointments WHERE doctor_id=$1 "+
    "AND status NOT IN('cancelled','canceled') AND start_time<$3 AND end_time>$2",
    [doctor.user_id,from,to],
  );
  const occupied=appts.rows.map(a=>({
    start:new Date(a.start_time).getTime(),end:new Date(a.end_time).getTime(),
  }));
  const slots:Record<string,string[]>={};
  const aligned=Math.ceil(from.getTime()/300000)*300000;
  for(let time=aligned;time<=to.getTime();time+=300000){
    const p=Object.fromEntries(formatter.formatToParts(new Date(time))
      .map(v=>[v.type,v.value]));
    const localDay=weekday[p.weekday];
    const day=settings.days?.[localDay]||defaultDays[localDay];
    if(!day?.active)continue;
    const begin=minutes(day.start),end=minutes(day.end);
    const current=Number(p.hour)*60+Number(p.minute);
    if(begin<0||end<=begin||current<begin||current+duration>end ||
       (current-begin)%duration!==0)continue;
    if(settings.break_enabled){
      const breakBegin=minutes(settings.break_start),
            breakEnd=minutes(settings.break_end);
      if(breakBegin>=0&&breakEnd>breakBegin&&current<breakEnd&&current+duration>breakBegin)
        continue;
    }
    const endTime=time+duration*60000;
    if(occupied.some(a=>time<a.end&&endTime>a.start))continue;
    const dayKey=p.year+"-"+p.month+"-"+p.day;
    (slots[dayKey]??=[]).push(new Date(time).toISOString());
  }
  return NextResponse.json({
    doctor:{user_id:doctor.user_id,slug:doctor.slug,full_name:doctor.full_name,
      specialty:doctor.specialty,clinic_name:doctor.clinic_name,
      teleconsulta_enabled:doctor.teleconsulta_enabled && process.env.NERVE_VIDEO_ENABLED==="true",
      teleconsulta_price:doctor.teleconsulta_price,
      payment_required:false,payment_mode:"ninguno"},
    timezone,duration,availableSlotsByDay:slots,
  },{headers:{"Cache-Control":"public, max-age=15"}});
 }catch(error){return apiError(error);}
}
