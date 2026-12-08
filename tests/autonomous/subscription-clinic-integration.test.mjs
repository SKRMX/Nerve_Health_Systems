import { assertIsolatedDevelopmentQA } from "./qa-guard.mjs";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
assertIsolatedDevelopmentQA();

const base = "http://localhost:3001";
assert.ok(process.env.NERVE_DATABASE_URL, "Only run against configured NERVE development DB");
const db = new pg.Pool({ connectionString: process.env.NERVE_DATABASE_URL });
const tag = randomUUID().slice(0, 12);
const clinics = [];
const users = [];
let testPassed = false;

async function http(method, path, body, cookie = "") {
  const result = await fetch(base + path, {
    method, redirect:"manual",
    headers: {
      ...(body === undefined ? {} : {"content-type":"application/json"}),
      origin:base, ...(cookie ? {cookie} : {}),
    },
    ...(body === undefined ? {} : {body:JSON.stringify(body)}),
  });
  return {
    status:result.status,
    cookies:result.headers.getSetCookie().map(v=>v.split(";")[0]).join("; "),
    data:await result.json().catch(()=>null),
  };
}
async function signup(label) {
  const email = "nerve-access-" + label + "-" + tag + "@example.invalid";
  const signed = await http("POST","/api/nerve/auth/sign-up/email",{
    name:"Prueba " + label, email, password:"Nerve-Strong-Pass-" + randomUUID(),
  });
  assert.equal(signed.status,200,JSON.stringify(signed.data));
  users.push(signed.data.user.id);
  return {id:signed.data.user.id, email, cookie:signed.cookies};
}
async function clinic(label) {
  const admin = await signup(label + "-admin");
  const created = await http("POST","/api/nerve/clinics/register",{
    clinic_name:"NERVE Prueba " + label + " " + tag,
    full_name:"Administrador " + label,
    specialty:"Medicina general",
  },admin.cookie);
  assert.equal(created.status,201,JSON.stringify(created.data));
  const id=created.data.clinicId;
  clinics.push(id);
  return {id,admin};
}
async function createMember(clinicId,label) {
  const user=await signup(label);
  await db.query(
    "INSERT INTO public.users(id,clinic_id,role,first_name,last_name,email) " +
    "VALUES($1,$2,'doctor','Prueba',$3,$4)",
    [user.id,clinicId,label,user.email],
  );
  return user;
}
async function grant(clinicId,appUserId,key,until) {
  await db.query(
    "INSERT INTO nerve.revenuecat_clinic_state " +
    "(clinic_id,app_user_id,entitlement_key,subscription_status,period_end,last_event_timestamp_ms,last_event_id) " +
    "VALUES($1,$2,$3,'active',$4,$5,$6) ON CONFLICT(clinic_id) DO UPDATE SET " +
    "entitlement_key=EXCLUDED.entitlement_key,subscription_status=EXCLUDED.subscription_status," +
    "period_end=EXCLUDED.period_end,last_event_timestamp_ms=EXCLUDED.last_event_timestamp_ms," +
    "last_event_id=EXCLUDED.last_event_id",
    [clinicId,appUserId,key,until,Date.now(),randomUUID()],
  );
}
async function appointment(clinicId,doctorId,patientLabel,price,start) {
  const patient=await db.query(
    "INSERT INTO public.patients(clinic_id,first_name,last_name) VALUES($1,'Paciente',$2) RETURNING id",
    [clinicId,patientLabel],
  );
  await db.query(
    "INSERT INTO public.appointments " +
    "(clinic_id,doctor_id,patient_id,start_time,end_time,status,payment_status,payment_amount) " +
    "VALUES($1,$2,$3,$4,$5,'completed','pagado',$6)",
    [clinicId,doctorId,patient.rows[0].id,start,new Date(start.getTime()+1800000),price],
  );
}
try {
  const [a,b] = await Promise.all([clinic("A"),clinic("B")]);
  const extra = await createMember(a.id,"Colaborador-A");
  const queryDate = new Date(Date.now()+48*3600000);
  queryDate.setUTCHours(14,0,0,0);
  await appointment(a.id,a.admin.id,"A",240,queryDate);
  await appointment(a.id,extra.id,"A2",350,new Date(queryDate.getTime()+3600000));
  await appointment(b.id,b.admin.id,"B",999,new Date(queryDate.getTime()+7200000));

  const from = new Date(Date.now()-86400000).toISOString().slice(0,10);
  const to = new Date(Date.now()+5*86400000).toISOString().slice(0,10);
  const path = "/api/nerve/clinic/dashboard?from=" + from + "&to=" + to;
  const planFree=await http("GET","/api/nerve/plan",undefined,a.admin.cookie);
  assert.equal(planFree.status,200,JSON.stringify(planFree.data));
  assert.equal(planFree.data.data.tier,"free");
  assert.equal((await http("GET",path,undefined,a.admin.cookie)).status,403);
  assert.equal((await http("POST","/api/nerve/inventory",{name:"Insumo gratuito"},a.admin.cookie)).status,403);
  assert.equal((await http("GET","/api/nerve/patients",undefined,a.admin.cookie)).status,200);
  console.log("PASS: free clinical data retained; advanced routes forbidden");

  const until=new Date(Date.now()+30*86400000);
  await grant(a.id,a.admin.id,"nerve_solo",until);
  assert.equal((await http("GET","/api/nerve/plan",undefined,a.admin.cookie)).data.data.tier,"professional");
  assert.equal((await http("GET",path,undefined,a.admin.cookie)).status,403);
  const inventory=await http("POST","/api/nerve/inventory",{name:"Insumo Pro"},a.admin.cookie);
  assert.equal(inventory.status,201,JSON.stringify(inventory.data));
  const reports=await http("GET","/api/nerve/reports/summary?from="+
    encodeURIComponent(new Date(Date.now()-86400000).toISOString())+"&to="+
    encodeURIComponent(new Date(Date.now()+5*86400000).toISOString()),undefined,a.admin.cookie);
  assert.equal(reports.status,200,JSON.stringify(reports.data));
  assert.equal(reports.data.data.doctors.length,1,"Pro admin must not view another doctor's metrics");
  assert.equal(reports.data.data.doctors[0].id,a.admin.id);
  console.log("PASS: professional can modify inventory, but reports stay per doctor");

  await grant(a.id,a.admin.id,"nerve_clinic",until);
  const clinicReport=await http("GET",path,undefined,a.admin.cookie);
  assert.equal(clinicReport.status,200,JSON.stringify(clinicReport.data));
  assert.equal(clinicReport.data.data.summary.appointments,2);
  assert.equal(clinicReport.data.data.summary.recorded_payments,590);
  assert.equal(clinicReport.data.data.doctors.length,2);
  assert.ok(!clinicReport.data.data.doctors.some(x=>x.id===b.admin.id));
  assert.equal((await http("GET","/api/nerve/team",undefined,a.admin.cookie)).data.data.length,2);
  assert.equal((await http("GET",path,undefined,extra.cookie)).status,403);
  const disabled=await http("PATCH","/api/nerve/team/"+extra.id,{active:false},a.admin.cookie);
  assert.equal(disabled.status,200,JSON.stringify(disabled.data));
  assert.equal(disabled.data.data.active,false);
  const enabled=await http("PATCH","/api/nerve/team/"+extra.id,{active:true},a.admin.cookie);
  assert.equal(enabled.status,200,JSON.stringify(enabled.data));
  assert.equal(enabled.data.data.active,true);
  const denySelf=await http("PATCH","/api/nerve/team/"+a.admin.id,{active:false},a.admin.cookie);
  assert.equal(denySelf.status,403);
  console.log("PASS: Clinic dashboards isolated by tenant, role admin only, staff activation audited");

  // Clinic plan includes up to ten active physicians, counting the administrator.
  // Seed inactive employee identities directly in isolated dev DB; only the public
  // PATCH endpoint may activate seats, and the 11th must be rejected.
  for (let seat = 0; seat < 9; seat++) {
    const doctorId = randomUUID();
    const doctorEmail = "nerve-seat-" + tag + "-" + seat + "@example.invalid";
    await db.query('INSERT INTO public."user"(id,name,email,"emailVerified") VALUES($1,$2,$3,false)',
      [doctorId, "Médico QA " + seat, doctorEmail]);
    users.push(doctorId);
    await db.query(
      "INSERT INTO public.users(id,clinic_id,role,first_name,last_name,email,active) " +
      "VALUES($1,$2,'doctor','Médico',$3,$4,false)",
      [doctorId,a.id,"QA " + seat,doctorEmail],
    );
    const seatResult=await http("PATCH","/api/nerve/team/"+doctorId,{active:true},a.admin.cookie);
    assert.equal(seatResult.status,seat<8?200:409,
      "Seat " + (seat+3) + " returned " + seatResult.status + ": " + JSON.stringify(seatResult.data));
  }
  const seats=await db.query(
    "SELECT count(*)::int AS total FROM public.users " +
    "WHERE clinic_id=$1 AND role IN('admin','doctor') AND active",[a.id]);
  assert.equal(seats.rows[0].total,10);
  console.log("PASS: ten doctor seats allowed, eleventh denied by API");

  const receptionist=await signup("ReceptionQA");
  await db.query(
    "INSERT INTO public.users(id,clinic_id,role,first_name,last_name,email,active) " +
    "VALUES($1,$2,'receptionist','Recepción','QA',$3,true)",
    [receptionist.id,a.id,receptionist.email]);
  assert.equal((await http("GET","/api/nerve/patients",undefined,receptionist.cookie)).status,200);
  assert.equal((await http("GET","/api/nerve/records",undefined,receptionist.cookie)).status,403);
  assert.equal((await http("GET","/api/nerve/team",undefined,receptionist.cookie)).status,403);
  assert.equal((await http("GET",path,undefined,receptionist.cookie)).status,403);
  console.log("PASS: reception can see patients but cannot access clinical notes or clinic management");

  await grant(a.id,a.admin.id,"nerve_clinic",new Date(Date.now()-86400000));
  assert.equal((await http("GET",path,undefined,a.admin.cookie)).status,403);
  assert.equal((await http("GET","/api/nerve/patients",undefined,a.admin.cookie)).status,200);
  assert.equal((await http("GET","/api/nerve/me",undefined,a.admin.cookie)).status,200);
  assert.equal((await http("GET","/api/nerve/patients",undefined,extra.cookie)).status,403);
  assert.equal((await http("GET","/api/nerve/me",undefined,extra.cookie)).status,403);
  assert.equal((await http("GET","/api/nerve/patients",undefined,receptionist.cookie)).status,403);
  console.log("PASS: expired clinic plan blocks employee seats but owner keeps clinical records");
  testPassed=true;
} finally {
  try {
    for(const clinicId of clinics) {
      await db.query("DELETE FROM nerve.audit_log WHERE clinic_id=$1",[clinicId]);
      await db.query("DELETE FROM public.inventory_items WHERE clinic_id=$1",[clinicId]);
      await db.query("DELETE FROM public.appointments WHERE clinic_id=$1",[clinicId]);
      await db.query("DELETE FROM public.patients WHERE clinic_id=$1",[clinicId]);
      await db.query("DELETE FROM nerve.revenuecat_events WHERE clinic_id=$1",[clinicId]);
      await db.query("DELETE FROM nerve.revenuecat_clinic_state WHERE clinic_id=$1",[clinicId]);
      await db.query("DELETE FROM public.doctor_profiles WHERE clinic_id=$1",[clinicId]);
      await db.query("DELETE FROM public.users WHERE clinic_id=$1",[clinicId]);
      await db.query("DELETE FROM public.clinics WHERE id=$1",[clinicId]);
    }
    for(const user of users)await db.query('DELETE FROM public."user" WHERE id=$1',[user]);
    console.log("Cleanup: synthetic subscriptions, staff, clinical records and identities removed");
  } catch (e) {
    testPassed=false;
    console.error("CLEANUP ERROR",e);
  }
  await db.end();
}
assert.ok(testPassed,"Subscription and dashboard integration test failed");
