import { assertIsolatedDevelopmentQA } from "./qa-guard.mjs";
import { strict as assert } from "node:assert";
import { randomUUID } from "node:crypto";
import pg from "pg";
assertIsolatedDevelopmentQA();
const base="http://localhost:3001",tag=randomUUID().slice(0,12);
const db=new pg.Pool({connectionString:process.env.NERVE_DATABASE_URL});
const users=[];let clinicId=null;
async function api(path,method="GET",body,cookie=""){
 const r=await fetch(base+path,{method,headers:{origin:base,accept:"application/json",...(body===undefined?{}:{"content-type":"application/json"}),...(cookie?{cookie}:{})},body:body===undefined?undefined:JSON.stringify(body),redirect:"manual",signal:AbortSignal.timeout(20000)});
 return {status:r.status,data:await r.json().catch(()=>null),cookie:r.headers.getSetCookie().map(x=>x.split(";")[0]).join("; ")};
}
async function signup(role){
 const email="nerve-invite-"+role+"-"+tag+"@example.invalid";
 const password="NerveInvite!"+randomUUID();
 const s=await api("/api/nerve/auth/sign-up/email","POST",{name:"QA "+role,email,password});
 assert.equal(s.status,200,JSON.stringify(s.data));
 const user={id:s.data.user.id,email,password,cookie:s.cookie,role};
 users.push(user);return user;
}
async function verified(user){
 await db.query('UPDATE public."user" SET "emailVerified"=true WHERE id=$1',[user.id]);
 const s=await api("/api/nerve/auth/sign-in/email","POST",{email:user.email,password:user.password});
 assert.equal(s.status,200,"fresh verified login "+JSON.stringify(s.data));
 user.cookie=s.cookie;return user;
}
async function sendInvite(admin,email,role){
 const r=await api("/api/nerve/team/invitations","POST",{email,role},admin.cookie);
 assert.equal(r.status,201,"create invitation "+JSON.stringify(r.data));
 assert(!JSON.stringify(r.data.data).includes("token_hash"),"hash never visible");
 return {id:r.data.data.id,token:new URL(r.data.data.invite_url).searchParams.get("token")};
}
try{
 const admin=await signup("admin");
 const onboard=await api("/api/nerve/clinics/register","POST",{clinic_name:"QA Invite "+tag,full_name:"Admin QA",specialty:"General"},admin.cookie);
 assert.equal(onboard.status,201,JSON.stringify(onboard.data));clinicId=onboard.data.clinicId;
 const doctor=await signup("doctor");
 const receptionist=await signup("receptionist");
 const wrong=await signup("wrong");
 const blocked=await api("/api/nerve/team/invitations","POST",{email:doctor.email,role:"doctor"},admin.cookie);
 assert.equal(blocked.status,403,"free tier cannot invite employees");
 const period=new Date(Date.now()+30*86400000);
 await db.query(
  "INSERT INTO nerve.revenuecat_clinic_state(clinic_id,app_user_id,entitlement_key,subscription_status,period_end,last_event_timestamp_ms,last_event_id) "+
  "VALUES($1,$2,'nerve_clinic','active',$3,$4,$5)",
  [clinicId,admin.id,period,Date.now(),randomUUID()]);
 console.log("PASS free plan cannot invite, test clinic entitlement enables team");
 const invite=await sendInvite(admin,doctor.email,"doctor");
 const unverified=await api("/api/nerve/team/invitations/accept","POST",{token:invite.token},doctor.cookie);
 assert.equal(unverified.status,403,"unverified account must fail");
 await verified(doctor);await verified(wrong);
 const wrongAttempt=await api("/api/nerve/team/invitations/accept","POST",{token:invite.token},wrong.cookie);
 assert.equal(wrongAttempt.status,403,"wrong verified email should fail");
 const accepted=await api("/api/nerve/team/invitations/accept","POST",{token:invite.token},doctor.cookie);
 assert.equal(accepted.status,201,"doctor invite "+JSON.stringify(accepted.data));
 assert.equal(accepted.data.data.role,"doctor");
 assert.equal((await api("/api/nerve/records","GET",undefined,doctor.cookie)).status,200);
 assert.equal((await api("/api/nerve/team","GET",undefined,doctor.cookie)).status,403);
 console.log("PASS invitation requires matching verified email, doctor access limited");
 const replay=await api("/api/nerve/team/invitations/accept","POST",{token:invite.token},doctor.cookie);
 assert.equal(replay.status,410,"invitation cannot be reused");
 const receptionInvite=await sendInvite(admin,receptionist.email,"receptionist");
 await verified(receptionist);
 const acceptedReception=await api("/api/nerve/team/invitations/accept","POST",{token:receptionInvite.token},receptionist.cookie);
 assert.equal(acceptedReception.status,201,JSON.stringify(acceptedReception.data));
 assert.equal((await api("/api/nerve/patients","GET",undefined,receptionist.cookie)).status,200);
 assert.equal((await api("/api/nerve/records","GET",undefined,receptionist.cookie)).status,403);
 assert.equal((await api("/api/nerve/clinic/dashboard","GET",undefined,receptionist.cookie)).status,403);
 console.log("PASS receptionist invited and blocked from notes/clinic administration");
 const toRevoke=await sendInvite(admin,"nerve-revoke-"+tag+"@example.invalid","doctor");
 const revoke=await api("/api/nerve/team/invitations/"+toRevoke.id,"DELETE",undefined,admin.cookie);
 assert.equal(revoke.status,200);
 const listing=await api("/api/nerve/team/invitations","GET",undefined,admin.cookie);
 assert.equal(listing.status,200);
 assert(listing.data.data.some(i=>i.id===toRevoke.id&&i.revoked_at));
 assert(!JSON.stringify(listing.data).includes("token_hash"));
 assert(!JSON.stringify(listing.data).includes(toRevoke.token));
 const team=await api("/api/nerve/team","GET",undefined,admin.cookie);
 assert.equal(team.status,200);assert.equal(team.data.data.length,3);
 console.log("PASS revoke invitation, list hides tokens and team members persist");
 console.log("ALL_TEAM_INVITATION_CHECKS_PASSED");
}catch(e){console.error("TEAM_INVITATION_TEST_FAILED",e.stack);process.exitCode=1}
finally{
 try{
 if(clinicId){
  for(const table of ["nerve.audit_log","nerve.team_invitations","nerve.revenuecat_clinic_state","public.doctor_profiles","public.users"]){
   await db.query("DELETE FROM "+table+" WHERE clinic_id=$1",[clinicId]);
  }
  await db.query("DELETE FROM public.clinics WHERE id=$1",[clinicId]);
 }
 for(const u of users)await db.query('DELETE FROM public."user" WHERE id=$1',[u.id]);
 console.log("CLEANUP team QA identities/invitations complete");
 }catch(e){console.error("CLEANUP_FAILED",e.message);process.exitCode=1}
 await db.end();
}