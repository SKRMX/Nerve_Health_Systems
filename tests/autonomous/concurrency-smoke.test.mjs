import { assertIsolatedDevelopmentQA } from "./qa-guard.mjs";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
assertIsolatedDevelopmentQA();
const base="http://localhost:3001",tag=randomUUID().slice(0,10);
const db=new pg.Pool({connectionString:process.env.NERVE_DATABASE_URL,max:4});
const clinics=[], identities=[], metrics=[];
async function api(path,method="GET",body,cookie=""){
 const start=performance.now();
 const resp=await fetch(base+path,{method,redirect:"manual",headers:{origin:base,accept:"application/json",...(body?{"content-type":"application/json"}:{}),...(cookie?{cookie}:{})},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(25000)});
 const data=await resp.json().catch(()=>null);
 metrics.push({path,method,status:resp.status,ms:performance.now()-start});
 return {status:resp.status,data,cookie:resp.headers.getSetCookie().map(x=>x.split(";")[0]).join("; ")};
}
const delayGroup=async(promises)=>await Promise.all(promises);
async function createClinic(label){
 const email="nerve-parallel-"+label+"-"+tag+"@example.invalid";
 const s=await api("/api/nerve/auth/sign-up/email","POST",{name:"QA Concurrencia "+label,email,password:"NerveParallel!"+randomUUID()});
 assert.equal(s.status,200,"signup "+JSON.stringify(s.data));
 const userId=s.data.user.id;identities.push(userId);
 const clinic=await api("/api/nerve/clinics/register","POST",{clinic_name:"QA Concurrencia "+label+" "+tag,full_name:"Dr QA "+label,specialty:"Medicina General"},s.cookie);
 assert.equal(clinic.status,201,"clinic "+JSON.stringify(clinic.data));
 clinics.push(clinic.data.clinicId);
 return {userId,clinicId:clinic.data.clinicId,cookie:s.cookie,label};
}
try{
 const [a,b]=await Promise.all([createClinic("A"),createClinic("B")]);
 console.log("PASS independent concurrent clinic onboarding");
 const batch=await Promise.all([a,b].flatMap(c=>Array.from({length:20},(_,i)=>api("/api/nerve/patients","POST",{first_name:"QA-"+c.label+"-"+i,last_name:"TEST-"+tag,email:"qa-concur-"+c.label+"-"+i+"@example.invalid"},c.cookie).then(r=>({clinic:c,result:r})))));
 assert.equal(batch.filter(r=>r.result.status===201).length,40,"all synthetic patient writes must succeed");
 console.log("PASS 40 concurrent patient writes across two clinics");
 const idsA=batch.filter(x=>x.clinic===a).map(x=>x.result.data.data.id);
 const idsB=batch.filter(x=>x.clinic===b).map(x=>x.result.data.data.id);
 assert.equal(idsA.length,20);assert.equal(idsB.length,20);
 const activities=await delayGroup([
  ...idsA.slice(0,10).map((id,i)=>api("/api/nerve/records","POST",{patient_id:id,diagnosis:"QA sin valor clinico",clinical_notes:"Prueba simultanea "+tag+" "+i},a.cookie)),
  ...idsB.slice(0,10).map((id,i)=>api("/api/nerve/prescriptions","POST",{patient_id:id,details:{medications:[{medication:"Med QA "+i,dosage:"Prueba sin uso medico",instructions:"No administrar"}]}},b.cookie))
 ]);
 assert(activities.every(x=>x.status===201),"concurrent clinical writes "+JSON.stringify(activities.filter(x=>x.status!==201)));
 console.log("PASS 20 concurrent clinical writes (records + prescriptions)");
 const foreign=await api("/api/nerve/records","POST",{patient_id:idsB[0],clinical_notes:"must be blocked"},a.cookie);
 assert.equal(foreign.status,404,"cross-clinic record creation must fail");
 const foreignRx=await api("/api/nerve/prescriptions","POST",{patient_id:idsA[0],details:{medications:[{medication:"QA",dosage:"none"}]}},b.cookie);
 assert.equal(foreignRx.status,404,"cross-clinic prescription creation must fail");
 console.log("PASS cross-clinic clinical write isolation under load");
 const start=new Date(Date.now()+72*3600000);start.setUTCMinutes(0,0,0);
 const end=new Date(start.getTime()+30*60000);
 const collision=await delayGroup(Array.from({length:14},(_,i)=>api("/api/nerve/appointments","POST",
  {patient_id:idsA[i],doctor_id:a.userId,start_time:start.toISOString(),end_time:end.toISOString(),title:"QA colision "+i},a.cookie)));
 const counts=collision.reduce((acc,r)=>(acc[r.status]=(acc[r.status]||0)+1,acc),{});
 assert.equal(counts[201],1,"exactly one appointment should survive race "+JSON.stringify(counts));
 assert.equal(counts[409],13,"remaining collisions rejected "+JSON.stringify(counts));
 console.log("PASS 14 simultaneous appointment writes -> one created, 13 rejected");
 const from=new Date(start.getTime()-86400000).toISOString(),to=new Date(start.getTime()+86400000).toISOString();
 const [readA,readB,...patientReads]=await delayGroup([
  api("/api/nerve/appointments?from="+from+"&to="+to,"GET",undefined,a.cookie),
  api("/api/nerve/appointments?from="+from+"&to="+to,"GET",undefined,b.cookie),
  ...Array.from({length:20},(_,i)=>api("/api/nerve/patients?limit=250","GET",undefined,i%2?a.cookie:b.cookie))
 ]);
 assert.equal(readA.status,200);assert.equal(readB.status,200);
 assert.equal(readA.data.data.length,1);assert.equal(readB.data.data.length,0);
 assert(patientReads.every(x=>x.status===200&&x.data.data.length>=20));
 console.log("PASS 22 parallel authenticated reads and no cross-tenant appointments");
 const ok=metrics.filter(x=>x.status===200||x.status===201);
 const sorted=ok.map(x=>x.ms).sort((x,y)=>x-y);
 console.log("METRICS "+JSON.stringify({totalRequests:metrics.length,successful:ok.length,blockedExpected:metrics.filter(x=>[404,409].includes(x.status)).length,p50ms:Math.round(sorted[Math.floor((sorted.length-1)*.50)]),p95ms:Math.round(sorted[Math.floor((sorted.length-1)*.95)]),maxMs:Math.round(sorted.at(-1))}));
 console.log("ALL_CONCURRENCY_TESTS_PASSED");
}catch(e){console.error("CONCURRENCY_FAIL",e.message);process.exitCode=1}
finally{
 try {
 for(const clinic of clinics){
  for(const table of ["nerve.audit_log","public.prescriptions","public.medical_records","public.appointments","public.patients","public.doctor_profiles","public.users"]){
   await db.query("DELETE FROM "+table+" WHERE clinic_id=$1",[clinic]);
  }
  await db.query("DELETE FROM public.clinics WHERE id=$1",[clinic]);
 }
 for(const id of identities)await db.query('DELETE FROM public."user" WHERE id=$1',[id]);
 console.log("CLEANUP concurrent synthetic clinics and identities completed");
 }catch(e){console.error("CLEANUP_FAIL",e.message);process.exitCode=1}
 await db.end();
}
