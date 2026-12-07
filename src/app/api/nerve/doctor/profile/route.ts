import { NextResponse } from "next/server";
import { getPool } from "@/lib/autonomous/db";
import { getIdentity,requireRole,AccessError,apiError,requireText } from "@/lib/autonomous/session";

export const runtime="nodejs";
export const dynamic="force-dynamic";

const publicColumns=[
 "id","user_id","clinic_id","slug","full_name","specialty","bio",
 "profile_photo_url","gallery_images","social_links","schedule_settings",
 "clinic_address","clinic_phone","clinic_email","clinic_city","clinic_state",
 "clinic_postal_code","timezone","teleconsulta_enabled","teleconsulta_price",
 "payment_required","payment_mode","anticipo_amount","currency","country_code",
 "booking_enabled","whatsapp_reminders_enabled",
];
export async function GET(request:Request){
 try{
  const actor=await getIdentity(request);requireRole(actor,["admin","doctor"]);
  const {rows}=await getPool().query(
    "SELECT "+publicColumns.join(",")+" FROM public.doctor_profiles "+
    "WHERE clinic_id=$1 AND user_id=$2",[actor.clinicId,actor.userId],
  );
  if(!rows[0])throw new AccessError(404,"Perfil médico no encontrado");
  return NextResponse.json({data:rows[0]},{headers:{"Cache-Control":"private, no-store"}});
 }catch(error){return apiError(error);}
}
export async function PATCH(request:Request){
 try{
  const actor=await getIdentity(request);requireRole(actor,["admin","doctor"]);
  const body=await request.json();
  const changes:Record<string,unknown>={};
  const strings=["full_name","specialty","bio","clinic_address","clinic_phone",
    "clinic_email","clinic_city","clinic_state","clinic_postal_code","timezone"];
  for(const field of strings)if(Object.hasOwn(body,field)){
    if(typeof body[field]!=="string"||body[field].length>2500)
      throw new AccessError(400,"Campo inválido: "+field);
    changes[field]=body[field].trim();
  }
  if(Object.hasOwn(body,"slug")){
    if(body.slug!==null && (typeof body.slug!=="string" ||
       !/^[a-z0-9-]{3,100}$/.test(body.slug))) {
      throw new AccessError(400,"El enlace debe contener letras, números o guiones");
    }
    changes.slug=body.slug;
  }
  if(Object.hasOwn(body,"booking_enabled")){
    if(typeof body.booking_enabled!=="boolean")throw new AccessError(400,"Valor de publicación inválido");
    changes.booking_enabled=body.booking_enabled;
  }
  if(Object.hasOwn(body,"teleconsulta_enabled")){
    if(typeof body.teleconsulta_enabled!=="boolean")throw new AccessError(400,"Valor inválido");
    changes.teleconsulta_enabled=body.teleconsulta_enabled;
  }
  if(Object.hasOwn(body,"schedule_settings")){
    const schedule=body.schedule_settings;
    if(!schedule||typeof schedule!=="object"||Array.isArray(schedule))
      throw new AccessError(400,"Configuración de horario inválida");
    const duration=Number(schedule.duration);
    if(!Number.isInteger(duration)||duration<10||duration>120)
      throw new AccessError(400,"La duración debe ser de 10 a 120 minutos");
    const days=schedule.days;
    if(!days||typeof days!=="object"||Array.isArray(days))
      throw new AccessError(400,"Los días de atención son obligatorios");
    for(const [key,value] of Object.entries(days)){
      if(!/^[0-6]$/.test(key) || !value || typeof value!=="object") {
        throw new AccessError(400,"Día de atención inválido");
      }
      const day=value as Record<string,unknown>;
      if(typeof day.active!=="boolean" ||
        typeof day.start!=="string" || !/^\d\d:\d\d$/.test(day.start) ||
        typeof day.end!=="string" || !/^\d\d:\d\d$/.test(day.end) ||
        day.start>=day.end)throw new AccessError(400,"Horario inválido");
    }
    changes.schedule_settings=JSON.stringify(schedule);
  }
  if(!Object.keys(changes).length)throw new AccessError(400,"Sin campos para actualizar");
  const fieldNames=Object.keys(changes);
  const values:unknown[]=[actor.clinicId,actor.userId];
  const set=fieldNames.map(field=>{
    values.push(changes[field]);
    return field+"=$"+values.length+(field==="schedule_settings"?"::jsonb":"");
  });
  const result=await getPool().query(
    "UPDATE public.doctor_profiles SET "+set.join(",")+",updated_at=now() " +
    "WHERE clinic_id=$1 AND user_id=$2 " +
    "AND (NOT $"+(values.length+1)+"::boolean OR slug IS NOT NULL OR $"+(values.length+2)+"::text IS NOT NULL) " +
    "RETURNING "+publicColumns.join(","),
    [...values,changes.booking_enabled===true,changes.slug??null],
  );
  if(!result.rowCount)throw new AccessError(409,"No puedes publicar sin un enlace configurado");
  return NextResponse.json({data:result.rows[0]});
 }catch(error){return apiError(error);}
}
