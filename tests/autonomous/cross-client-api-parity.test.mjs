import { assertIsolatedDevelopmentQA } from "./qa-guard.mjs";
import { strict as assert } from "node:assert";
import { randomUUID } from "node:crypto";
import pg from "pg";
assertIsolatedDevelopmentQA();
const base="http://localhost:3001", id=randomUUID().slice(0,12);
const db=new pg.Pool({connectionString:process.env.NERVE_DATABASE_URL});
let userId=null,clinicId=null;
async function req(path,method="GET",body,access={}){
 const r=await fetch(base+path,{method,headers:{origin:base,accept:"application/json",...(body===undefined?{}:{"content-type":"application/json"}),...(access.cookie?{cookie:access.cookie}:{}),...(access.bearer?{authorization:"Bearer "+access.bearer}:{})},body:body===undefined?undefined:JSON.stringify(body),redirect:"manual",signal:AbortSignal.timeout(16000)});
 return {status:r.status,data:await r.json().catch(()=>null),cookie:r.headers.getSetCookie().map(v=>v.split(";")[0]).join("; "),bearer:r.headers.get("set-auth-token")};
}
try {
 const s=await req("/api/nerve/auth/sign-up/email","POST",{name:"Doctor QA iOS/Web",email:"nerve-parity-"+id+"@example.invalid",password:"NERVE-Parity-"+randomUUID()});
 assert.equal(s.status,200,JSON.stringify(s.data));userId=s.data.user.id;
 assert(s.cookie&&s.bearer,"both cookie (web) and Bearer token (iOS) required");
 const web={cookie:s.cookie},ios={bearer:s.bearer};
 const c=await req("/api/nerve/clinics/register","POST",{clinic_name:"QA Parity "+id,full_name:"Doctor QA",specialty:"Medicina general"},web);
 assert.equal(c.status,201,JSON.stringify(c.data));clinicId=c.data.clinicId;
 let p=await req("/api/nerve/patients","POST",{first_name:"Paciente",last_name:"Web-QA-"+id},web);
 assert.equal(p.status,201,JSON.stringify(p.data));const pid=p.data.data.id;
 const iosRead=await req("/api/nerve/patients?limit=250","GET",undefined,ios);
 assert.equal(iosRead.status,200,JSON.stringify(iosRead.data));
 assert(iosRead.data.data.some(x=>x.id===pid),"iOS bearer should see web-created patient");
 console.log("PASS web patient -> native Bearer read");
 const rec=await req("/api/nerve/records","POST",{patient_id:pid,diagnosis:"QA simulator",clinical_notes:"Nota QA por cliente iOS Bearer"},ios);
 assert.equal(rec.status,201,JSON.stringify(rec.data));
 const webRec=await req("/api/nerve/records?patient_id="+pid,"GET",undefined,web);
 assert.equal(webRec.status,200,JSON.stringify(webRec.data));
 assert(webRec.data.data.some(x=>x.id===rec.data.data.id),"web should see native note");
 console.log("PASS iOS Bearer clinical note -> web read");
 const rx=await req("/api/nerve/prescriptions","POST",{patient_id:pid,medical_record_id:rec.data.data.id,details:{medications:[{medication:"QA no clínica",dosage:"no usar",instructions:"documento de prueba"}]}},web);
 assert.equal(rx.status,201,JSON.stringify(rx.data));
 const iosRx=await req("/api/nerve/prescriptions?patient_id="+pid,"GET",undefined,ios);
 assert.equal(iosRx.status,200,JSON.stringify(iosRx.data));
 assert(iosRx.data.data.some(x=>x.id===rx.data.data.id));
 console.log("PASS web prescription -> native Bearer read");
 const start=new Date(Date.now()+96*3600000);start.setUTCMinutes(0,0,0);
 const ap=await req("/api/nerve/appointments","POST",{patient_id:pid,doctor_id:userId,start_time:start.toISOString(),end_time:new Date(start.getTime()+1800000).toISOString(),title:"Cita QA iOS"},ios);
 assert.equal(ap.status,201,JSON.stringify(ap.data));
 const appointments=await req("/api/nerve/appointments?from="+new Date(start.getTime()-3600000).toISOString()+"&to="+new Date(start.getTime()+3600000).toISOString(),"GET",undefined,web);
 assert.equal(appointments.status,200);assert(appointments.data.data.some(x=>x.id===ap.data.data.id));
 console.log("PASS native Bearer appointment -> web read");
 assert.equal((await req("/api/nerve/auth/get-session","GET",undefined,ios)).status,200);
 console.log("ALL_CROSS_CLIENT_API_PARITY_CHECKS_PASSED");
}catch(e){console.error("PARITY_TEST_FAILED",e.stack);process.exitCode=1}
finally {
 try {
 if(clinicId){
  for(const table of ["nerve.audit_log","public.prescriptions","public.medical_records","public.appointments","public.patients","public.doctor_profiles","public.users"]){
   await db.query("DELETE FROM "+table+" WHERE clinic_id=$1",[clinicId]);
  }
  await db.query("DELETE FROM public.clinics WHERE id=$1",[clinicId]);
 }
 if(userId)await db.query('DELETE FROM public."user" WHERE id=$1',[userId]);
 console.log("CLEANUP cross-client QA fixtures completed");
 }catch(e){console.error("CLEANUP_FAILED",e.message);process.exitCode=1}
 await db.end();
}