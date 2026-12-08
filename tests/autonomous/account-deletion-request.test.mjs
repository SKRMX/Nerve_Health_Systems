import { assertIsolatedDevelopmentQA } from "./qa-guard.mjs";
import { strict as assert } from "node:assert";
import { randomUUID } from "node:crypto";
import pg from "pg";
assertIsolatedDevelopmentQA();
const base="http://localhost:3001",tag=randomUUID().slice(0,12);
const pool=new pg.Pool({connectionString:process.env.NERVE_DATABASE_URL});
const users=[];let clinic=null;
async function api(path,method="GET",body={},access=""){
 const r=await fetch(base+path,{method,redirect:"manual",headers:{origin:base,"content-type":"application/json",...(access?(access.startsWith("Bearer ")?{authorization:access}:{cookie:access}):{})},body:method==="GET"?undefined:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
 return {status:r.status,data:await r.json().catch(()=>null),cookie:r.headers.getSetCookie().map(v=>v.split(";")[0]).join("; "),bearer:r.headers.get("set-auth-token")};
}
async function signup(name){
 const r=await api("/api/nerve/auth/sign-up/email","POST",{name,email:"qa-delete-"+name+"-"+tag+"@example.invalid",password:"Nerve-DeleteQA-"+randomUUID()});
 assert.equal(r.status,200,JSON.stringify(r.data));users.push(r.data.user.id);
 return {id:r.data.user.id,cookie:r.cookie,bearer:r.bearer};
}
try{
 assert.equal((await api("/api/nerve/account/deletion-request")).status,401);
 assert.equal((await api("/api/nerve/account/deletion-request","POST")).status,401);
 console.log("PASS deletion requests reject anonymous users");
 const owner=await signup("owner");
 const c=await api("/api/nerve/clinics/register","POST",{clinic_name:"QA delete "+tag,full_name:"DOCTOR QA",specialty:"General"},owner.cookie);
 assert.equal(c.status,201);clinic=c.data.clinicId;
 const denied=await api("/api/nerve/patients","POST",{first_name:"Synthetic",last_name:"Test"});
 assert.equal(denied.status,401);
 const patient=await api("/api/nerve/patients","POST",{first_name:"Synthetic",last_name:"Test"},owner.cookie);
 assert.equal(patient.status,201);const pid=patient.data.data.id;
 const note=await api("/api/nerve/records","POST",{patient_id:pid,clinical_notes:"Synthetic record, no real patient data"},owner.cookie);
 assert.equal(note.status,201);
 const first=await api("/api/nerve/account/deletion-request","POST",{},owner.cookie);
 assert.equal(first.status,202,JSON.stringify(first.data));
 assert.equal(first.data.data.status,"pending");
 assert(owner.bearer,"native Bearer token expected");
 const second=await api("/api/nerve/account/deletion-request","POST",{user_id:randomUUID()},"Bearer "+owner.bearer);
 assert.equal(second.status,202);
 assert.equal(second.data.data.request_id,first.data.data.request_id,"repeated requests must be idempotent");
 const status=await api("/api/nerve/account/deletion-request","GET",undefined,"Bearer "+owner.bearer);
 assert.equal(status.status,200);
 assert.equal(status.data.data.id,first.data.data.request_id);
 const verify=await pool.query("SELECT count(*)::int n FROM nerve.account_deletion_requests WHERE user_id=$1",[owner.id]);
 assert.equal(verify.rows[0].n,1);
 assert.equal((await pool.query("SELECT count(*)::int n FROM public.medical_records WHERE clinic_id=$1",[clinic])).rows[0].n,1);
 assert.equal((await pool.query("SELECT count(*)::int n FROM public.patients WHERE clinic_id=$1",[clinic])).rows[0].n,1);
 console.log("PASS authenticated request is idempotent and preserves medical records");
 const other=await signup("other");
 const peek=await api("/api/nerve/account/deletion-request","GET",undefined,other.cookie);
 assert.equal(peek.status,200);assert.equal(peek.data.data,null);
 console.log("PASS separate account cannot see original deletion request");
 console.log("ALL_ACCOUNT_DELETION_REQUEST_CHECKS_PASSED");
}catch(e){console.error("ACCOUNT_DELETION_QA_FAILED",e.stack);process.exitCode=1}
finally{
 try{
  if(clinic){
   for(const table of ["nerve.audit_log","public.prescriptions","public.medical_records","public.appointments","public.patients","public.doctor_profiles","public.users"]){
    await pool.query("DELETE FROM "+table+" WHERE clinic_id=$1",[clinic]);
   }
  }
  for(const id of users)await pool.query("DELETE FROM nerve.account_deletion_requests WHERE user_id=$1",[id]);
  if(clinic)await pool.query("DELETE FROM public.clinics WHERE id=$1",[clinic]);
  for(const id of users)await pool.query('DELETE FROM public."user" WHERE id=$1',[id]);
  console.log("CLEANUP deletion request fixtures completed");
 }catch(e){console.error("CLEANUP_FAILURE",e.message);process.exitCode=1}
 await pool.end();
}