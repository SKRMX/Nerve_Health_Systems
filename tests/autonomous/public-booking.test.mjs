import { assertIsolatedDevelopmentQA } from "./qa-guard.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID, randomInt } from "node:crypto";
import pg from "pg";
assertIsolatedDevelopmentQA();

const {Client}=pg;
const base=process.env.NERVE_TEST_BASE_URL||"http://127.0.0.1:3001";
const connectionString=process.env.NERVE_DATABASE_URL;

test("public doctor page and booking API end-to-end",async()=>{
  assert.ok(connectionString,"Set NERVE_DATABASE_URL before testing");
  const client=new Client({connectionString});
  await client.connect();
  const id=randomUUID(),tag=randomUUID().slice(0,12);
  // Nginx overwrites this header in production. In local integration tests
  // use a unique test-only address so prior runs never share the IP quota.
  const testIp="test-run-"+randomUUID();
  const testPhone="9"+String(randomInt(100000000,999999999));
  let clinicId=null;
  try {
    const clinic=await client.query(
      "INSERT INTO public.clinics(name) VALUES($1) RETURNING id",["NERVE booking test "+tag],
    );
    clinicId=clinic.rows[0].id;
    await client.query(
      'INSERT INTO public."user"(id,name,email,"emailVerified") VALUES($1,$2,$3,false)',
      [id,"Doctor prueba","autotest-"+id+"@example.invalid"],
    );
    await client.query(
      "INSERT INTO public.users(id,clinic_id,role,first_name,last_name,email) " +
      "VALUES($1,$2,'doctor','Doctor','Prueba',$3)",
      [id,clinicId,"autotest-"+id+"@example.invalid"],
    );
    const slug="nerve-test-"+tag;
    await client.query(
      "INSERT INTO public.doctor_profiles" +
      "(clinic_id,user_id,full_name,slug,booking_enabled,specialty,teleconsulta_enabled) " +
      "VALUES($1,$2,'Doctor de prueba',$3,true,'Medicina general',false)",
      [clinicId,id,slug],
    );
    // A free clinic's profile must remain inaccessible even when the
    // old booking_enabled flag has been left enabled.
    const freePage=await fetch(base+"/api/nerve/public/doctors/"+slug);
    assert.equal(freePage.status,404,"Free clinic cannot publish an existing URL");
    const freeAvailability=await fetch(base+"/api/nerve/public/availability?slug="+slug);
    assert.equal(freeAvailability.status,404,"Free clinic cannot advertise slots");

    // Only verified paid clinics can publish an externally accessible booking page.
    await client.query(
      "INSERT INTO nerve.revenuecat_clinic_state " +
      "(clinic_id,app_user_id,entitlement_key,subscription_status,period_end,last_event_timestamp_ms,last_event_id) " +
      "VALUES($1,$2,'nerve_solo','active',now()+interval '30 days',$3,$4)",
      [clinicId,id,Date.now(),randomUUID()],
    );
    const publicProfile=await fetch(base+"/api/nerve/public/doctors/"+slug);
    assert.equal(publicProfile.status,200);
    const profile=await publicProfile.json();
    assert.equal(profile.doctor.clinic_name,"NERVE booking test "+tag);
    assert.equal(profile.doctor.mp_access_token,undefined);
    assert.equal(profile.doctor.bank_account_clabe,undefined);
    const availability=await fetch(base+"/api/nerve/public/availability?slug="+slug);
    assert.equal(availability.status,200,"Availability should be public");
    const data=await availability.json();
    assert.equal(data.doctor.full_name,"Doctor de prueba");
    const allSlots=Object.values(data.availableSlotsByDay).flat();
    assert.ok(allSlots.length>0,"Must advertise bookable dates");
    const slot=allSlots[0];
    const post=()=>fetch(base+"/api/nerve/public/book",{
      method:"POST",headers:{"Content-Type":"application/json","x-real-ip":testIp},
      body:JSON.stringify({
        slug,start_time:slot,name:"Paciente Prueba",phone:testPhone,
        email:"paciente-"+tag+"@example.invalid",appointment_type:"presencial",
      }),
    });
    const booked=await post();
    const result=await booked.json();
    assert.equal(booked.status,201,JSON.stringify(result));
    assert.ok(result.booking_id);
    assert.equal(result.video_url,undefined);
    assert.equal(result.payment_url,undefined);
    assert.equal(result.checkout_url,undefined);
    const conflict=await post();
    assert.equal(conflict.status,409,"Double booking must reject with 409");
    const updated=await fetch(base+"/api/nerve/public/availability?slug="+slug);
    assert.equal(updated.status,200);
    const updatedSlots=Object.values((await updated.json()).availableSlotsByDay).flat();
    assert.ok(!updatedSlots.includes(slot),"Occupied slot must disappear from public availability");
    assert.ok(updatedSlots.length>=2,"Need two additional availability slots for quota test");
    const second=await fetch(base+"/api/nerve/public/book",{
      method:"POST",headers:{"Content-Type":"application/json","x-real-ip":testIp},
      body:JSON.stringify({slug,start_time:updatedSlots[0],name:"Paciente Prueba",
        phone:testPhone,email:"paciente-"+tag+"@example.invalid"}),
    });
    assert.equal(second.status,201,JSON.stringify(await second.json()));
    const third=await fetch(base+"/api/nerve/public/book",{
      method:"POST",headers:{"Content-Type":"application/json","x-real-ip":testIp},
      body:JSON.stringify({slug,start_time:updatedSlots[1],name:"Paciente Prueba",
        phone:testPhone,email:"paciente-"+tag+"@example.invalid"}),
    });
    assert.equal(third.status,429,"Third booking from the same email or phone must be rejected");
    const freshPhone="9"+String(randomInt(100000000,999999999));
    const repeatedEmail=await fetch(base+"/api/nerve/public/book",{
      method:"POST",headers:{"Content-Type":"application/json","x-real-ip":testIp},
      body:JSON.stringify({slug,start_time:updatedSlots[1],name:"Paciente Prueba",
        phone:freshPhone,email:"paciente-"+tag+"@example.invalid"}),
    });
    assert.equal(repeatedEmail.status,429,"Changing the phone cannot evade the email quota");
    const repeatedPhone=await fetch(base+"/api/nerve/public/book",{
      method:"POST",headers:{"Content-Type":"application/json","x-real-ip":testIp},
      body:JSON.stringify({slug,start_time:updatedSlots[1],name:"Paciente Prueba",
        phone:testPhone,email:"other-"+tag+"@example.invalid"}),
    });
    assert.equal(repeatedPhone.status,429,"Changing email cannot evade phone quota");
    const changedEmail=await fetch(base+"/api/nerve/public/book",{
      method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({slug,start_time:updatedSlots[1],name:"Paciente Prueba",
        phone:testPhone,email:"different-"+tag+"@example.invalid"}),
    });
    assert.equal(changedEmail.status,429,"Phone-only matching must still block");
    const changedPhone=await fetch(base+"/api/nerve/public/book",{
      method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({slug,start_time:updatedSlots[1],name:"Paciente Prueba",
        phone:"9211234568",email:"paciente-"+tag+"@example.invalid"}),
    });
    assert.equal(changedPhone.status,429,"Email-only matching must still block");
    // A different telephone number must not evade the same-email cap.
    const newPhone=await fetch(base+"/api/nerve/public/book",{
      method:"POST",headers:{"Content-Type":"application/json","x-real-ip":testIp},
      body:JSON.stringify({slug,start_time:updatedSlots[1],name:"Paciente Prueba",
        phone:"8111234567",email:"paciente-"+tag+"@example.invalid"}),
    });
    assert.equal(newPhone.status,429,"Same email with a different phone must be blocked");
    // Likewise, changing email with the same phone cannot bypass the quota.
    const newEmail=await fetch(base+"/api/nerve/public/book",{
      method:"POST",headers:{"Content-Type":"application/json","x-real-ip":testIp},
      body:JSON.stringify({slug,start_time:updatedSlots[1],name:"Paciente Prueba",
        phone:testPhone,email:"otra-"+tag+"@example.invalid"}),
    });
    assert.equal(newEmail.status,429,"Same phone with a different email must be blocked");
    const db=await client.query(
      "SELECT count(*)::integer AS n FROM public.appointments WHERE clinic_id=$1",
      [clinicId],
    );
    assert.equal(db.rows[0].n,2);
    console.log("PASS: public profile, availability, confirmation, rejection of overlap, refreshed slots");
  }finally {
    if(clinicId){
      await client.query(
        "DELETE FROM nerve.notification_attempts WHERE clinic_id=$1",[clinicId],
      );
      await client.query(
        "DELETE FROM nerve.audit_log WHERE clinic_id=$1",[clinicId],
      );
      await client.query(
        "DELETE FROM nerve.public_booking_quota WHERE clinic_id=$1",[clinicId],
      );
      await client.query(
        "DELETE FROM public.appointments WHERE clinic_id=$1",[clinicId],
      );
      await client.query(
        "DELETE FROM public.patients WHERE clinic_id=$1",[clinicId],
      );
      await client.query(
        "DELETE FROM nerve.revenuecat_clinic_state WHERE clinic_id=$1",[clinicId],
      );
      await client.query(
        "DELETE FROM public.doctor_profiles WHERE clinic_id=$1",[clinicId],
      );
      await client.query(
        "DELETE FROM public.users WHERE clinic_id=$1",[clinicId],
      );
      await client.query(
        'DELETE FROM public."user" WHERE id=$1',[id],
      );
      await client.query(
        "DELETE FROM public.clinics WHERE id=$1",[clinicId],
      );
    }
    await client.end();
  }
});
