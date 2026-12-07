import "server-only";
import { getPool } from "./db";
import { sendEmail } from "@/lib/notifications/email";
import { whatsappConfirmation, emailConfirmation } from "@/lib/notifications/templates";

type Booking = {
  clinicId:string; appointmentId:string; patientName:string;
  phone:string; email:string|null; doctorName:string; clinicName:string;
  startTime:Date; timezone:string; appointmentType:"presencial"|"teleconsulta";
  videoUrl:string|null;
};
type Channel="email"|"whatsapp";
async function auditNotification(
  clinicId:string,appointmentId:string,channel:Channel,status:"sent"|"failed"|"skipped",errorCode?:string,
){
  try{
    await getPool().query(
      "INSERT INTO nerve.notification_attempts(clinic_id,appointment_id,channel,result,error_code) "+
      "VALUES($1,$2,$3,$4,$5)",[clinicId,appointmentId,channel,status,errorCode??null],
    );
  }catch{console.error("[NERVE] notification status persistence unavailable");}
}
function formatDate(date:Date,timezone:string){
  return new Intl.DateTimeFormat("es-MX",{
    timeZone:timezone,dateStyle:"full",
  }).format(date);
}
function formatHour(date:Date,timezone:string){
  return new Intl.DateTimeFormat("es-MX",{
    timeZone:timezone,hour:"2-digit",minute:"2-digit",hour12:true,
  }).format(date);
}
function htmlEscape(text:string){
  return text.replace(/&/g,"&amp;").replace(/</g,"&lt;")
    .replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
}
export async function notifyConfirmedBooking(booking:Booking):Promise<void>{
  const data={
    patientName:booking.patientName,
    doctorName:booking.doctorName,
    clinicName:booking.clinicName,
    date:formatDate(booking.startTime,booking.timezone),
    time:formatHour(booking.startTime,booking.timezone),
    type:booking.appointmentType==="teleconsulta"?"Teleconsulta (Videollamada)":"Consulta presencial",
    title:"Consulta médica",
    teleconsultaUrl:booking.videoUrl??undefined,
  };
  const jobs:Promise<void>[]=[];
  if(booking.email&&process.env.RESEND_API_KEY){
    jobs.push((async()=>{
      // Keep the HTML built by our existing white-label template, but escape
      // the patient-controlled strings before interpolation.
      const mail=emailConfirmation({
        ...data,patientName:htmlEscape(data.patientName),
        doctorName:htmlEscape(data.doctorName),
        clinicName:htmlEscape(data.clinicName),
      });
      const result=await sendEmail({
        to:booking.email!,
        subject:mail.subject,
        html:mail.html,
      });
      await auditNotification(booking.clinicId,booking.appointmentId,"email",
        result.success?"sent":"failed",result.success?undefined:"provider_error");
    })());
  }else {
    jobs.push(auditNotification(booking.clinicId,booking.appointmentId,"email","skipped"));
  }
  jobs.push((async()=>{
    const instance=await getPool().query<{
      wa_instance_name:string|null;wa_instance_token:string|null;wa_connected:boolean;
    }>(
      "SELECT wa_instance_name,wa_instance_token,wa_connected FROM public.clinics WHERE id=$1",
      [booking.clinicId],
    );
    const clinic=instance.rows[0];
    const endpoint=process.env.EVOLUTION_API_URL;
    const token=clinic?.wa_instance_token;
    const name=clinic?.wa_instance_name;
    if(!endpoint||!clinic?.wa_connected||!token||!name){
      await auditNotification(booking.clinicId,booking.appointmentId,"whatsapp","skipped");
      return;
    }
    const url=new URL(endpoint);
    if(url.protocol!=="https:" && url.hostname!=="127.0.0.1" && url.hostname!=="localhost"){
      await auditNotification(booking.clinicId,booking.appointmentId,"whatsapp","failed","invalid_url");
      return;
    }
    const text=whatsappConfirmation(data);
    const phone=booking.phone.replace(/\D/g,"");
    const number=phone.length===10?"52"+phone:phone;
    if(number.length<11 || number.length>15){
      await auditNotification(booking.clinicId,booking.appointmentId,"whatsapp","failed","invalid_phone");
      return;
    }
    const target=new URL("/message/sendText/"+encodeURIComponent(name),url);
    try{
      const response=await fetch(target.toString(),{
        method:"POST",headers:{"Content-Type":"application/json",apikey:token},
        body:JSON.stringify({number,text}),signal:AbortSignal.timeout(8000),
      });
      await auditNotification(booking.clinicId,booking.appointmentId,"whatsapp",
        response.ok?"sent":"failed",response.ok?undefined:"http_"+response.status);
    }catch{
      await auditNotification(booking.clinicId,booking.appointmentId,"whatsapp","failed","unreachable");
    }
  })());
  await Promise.allSettled(jobs);
}
