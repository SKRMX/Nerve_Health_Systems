import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";

const {Client}=pg;
const base=process.env.NERVE_TEST_BASE_URL||"http://127.0.0.1:3001";
const connectionString=process.env.NERVE_DATABASE_URL;

test("public doctor page and booking API end-to-end",async()=>{
  assert.ok(connectionString,"Set NERVE_DATABASE_URL before testing");
  const client=new Client({connectionString});
  await client.connect();
  const id=randomUUID(),tag=randomUUID().slice(0,12);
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
      "VALUES($1,$2,'Doctor de prueba',$3,true,'Medicina general',true)",
      [clinicId,id,slug],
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
      method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({
        slug,start_time:slot,name:"Paciente Prueba",phone:"9211234567",
        appointment_type:"presencial",
      }),
    });
    const booked=await post();
    const result=await booked.json();
    assert.equal(booked.status,201,JSON.stringify(result));
    assert.ok(result.booking_id);
    assert.equal(result.video_url,undefined);
    const conflict=await post();
    assert.equal(conflict.status,409,"Double booking must reject with 409");
    const updated=await fetch(base+"/api/nerve/public/availability?slug="+slug);
    assert.equal(updated.status,200);
    const updatedSlots=Object.values((await updated.json()).availableSlotsByDay).flat();
    assert.ok(!updatedSlots.includes(slot),"Occupied slot must disappear from public availability");
    const db=await client.query(
      "SELECT count(*)::integer AS n FROM public.appointments WHERE clinic_id=$1",
      [clinicId],
    );
    assert.equal(db.rows[0].n,1);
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
        "DELETE FROM public.appointments WHERE clinic_id=$1",[clinicId],
      );
      await client.query(
        "DELETE FROM public.patients WHERE clinic_id=$1",[clinicId],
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
