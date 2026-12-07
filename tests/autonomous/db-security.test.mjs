import { assertIsolatedDevelopmentQA } from "./qa-guard.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
assertIsolatedDevelopmentQA();

const { Client } = pg;

async function mustReject(client, sql, values, label, codes = []) {
  await client.query("SAVEPOINT nerve_expected_rejection");
  let rejected = false;
  try {
    await client.query(sql, values);
  } catch (error) {
    rejected = true;
    if (codes.length) assert.ok(codes.includes(error.code), label + ": unexpected " + error.code);
  } finally {
    await client.query("ROLLBACK TO SAVEPOINT nerve_expected_rejection");
    await client.query("RELEASE SAVEPOINT nerve_expected_rejection");
  }
  assert.ok(rejected, label + " should be rejected by PostgreSQL");
}

test("NERVE PostgreSQL: tenant integrity, double booking and rollback", async () => {
  assert.ok(process.env.NERVE_DATABASE_URL, "NERVE_DATABASE_URL must be set for DB tests");
  const client = new Client({ connectionString: process.env.NERVE_DATABASE_URL });
  await client.connect();
  const tag = randomUUID().slice(0, 12);
  try {
    await client.query("BEGIN");
    const clinics = [];
    for (const label of ["A", "B"]) {
      const clinic = await client.query(
        "INSERT INTO public.clinics(name) VALUES($1) RETURNING id", ["Test " + label + " " + tag],
      );
      const clinicId = clinic.rows[0].id;
      const id = randomUUID();
      await client.query(
        'INSERT INTO public."user"(id,name,email,"emailVerified") VALUES($1,$2,$3,false)',
        [id, "Doctor " + label, "nerve-test-" + id + "@example.invalid"],
      );
      await client.query(
        "INSERT INTO public.users(id,clinic_id,role,first_name,last_name,email) " +
        "VALUES($1,$2,'doctor',$3,$4,$5)",
        [id, clinicId, "Doctor", label, "nerve-test-" + id + "@example.invalid"],
      );
      const patient = await client.query(
        "INSERT INTO public.patients(clinic_id,first_name,last_name) " +
        "VALUES($1,'Paciente',$2) RETURNING id",
        [clinicId,label],
      );
      clinics.push({ clinicId, doctorId:id, patientId:patient.rows[0].id });
    }
    const [a,b] = clinics;
    const start = new Date(Date.now()+2*86400000);
    start.setUTCHours(14,0,0,0);
    const end = new Date(start.getTime()+30*60000);
    const appointment = await client.query(
      "INSERT INTO public.appointments(clinic_id,doctor_id,patient_id,start_time,end_time) " +
      "VALUES($1,$2,$3,$4,$5) RETURNING id",
      [a.clinicId,a.doctorId,a.patientId,start,end],
    );
    assert.ok(appointment.rows[0].id);
    await mustReject(client,
      "INSERT INTO public.appointments(clinic_id,doctor_id,patient_id,start_time,end_time) " +
      "VALUES($1,$2,$3,$4,$5)",
      [a.clinicId,a.doctorId,b.patientId,new Date(start.getTime()+3600000),new Date(end.getTime()+3600000)],
      "Cross-clinic patient reference",["P0001"],
    );
    await mustReject(client,
      "INSERT INTO public.appointments(clinic_id,doctor_id,patient_id,start_time,end_time) " +
      "VALUES($1,$2,$3,$4,$5)",
      [a.clinicId,a.doctorId,a.patientId,new Date(start.getTime()+15*60000),new Date(end.getTime()+15*60000)],
      "Overlapping doctor booking",["23P01"],
    );
    await mustReject(client,
      "INSERT INTO public.medical_records(clinic_id,doctor_id,patient_id,clinical_notes) " +
      "VALUES($1,$2,$3,'test')",
      [a.clinicId,a.doctorId,b.patientId],
      "Cross-clinic medical record",["P0001"],
    );
    const record = await client.query(
      "INSERT INTO public.medical_records(clinic_id,doctor_id,patient_id,clinical_notes) " +
      "VALUES($1,$2,$3,'test') RETURNING id",
      [a.clinicId,a.doctorId,a.patientId],
    );
    await mustReject(client,
      "INSERT INTO public.prescriptions(clinic_id,doctor_id,patient_id,medical_record_id,details) " +
      "VALUES($1,$2,$3,$4,'[]'::jsonb)",
      [b.clinicId,b.doctorId,b.patientId,record.rows[0].id],
      "Cross-clinic prescription attachment",["P0001"],
    );
    await mustReject(client,
      "INSERT INTO public.medical_record_photos(clinic_id,patient_id,medical_record_id,file_path) " +
      "VALUES($1,$2,$3,'invalid.jpg')",
      [b.clinicId,b.patientId,record.rows[0].id],
      "Cross-clinic medical photo",["P0001"],
    );
    const valid = await client.query(
      "INSERT INTO public.prescriptions(clinic_id,doctor_id,patient_id,medical_record_id,details) " +
      "VALUES($1,$2,$3,$4,'[{\"medication\":\"test\",\"dosage\":\"1\"}]'::jsonb) RETURNING id",
      [a.clinicId,a.doctorId,a.patientId,record.rows[0].id],
    );
    assert.ok(valid.rows[0].id);
    console.log("PASS: two clinics, valid appointment and record, all five forbidden operations rejected");
  } finally {
    await client.query("ROLLBACK");
    await client.end();
  }
  const verify = new Client({ connectionString:process.env.NERVE_DATABASE_URL });
  await verify.connect();
  try {
    const remaining = await verify.query(
      "SELECT count(*)::int AS count FROM public.clinics WHERE name LIKE $1",
      ["Test % " + tag],
    );
    assert.equal(remaining.rows[0].count,0,"Test transaction must leave no data behind");
    console.log("PASS: rolled back all synthetic test records");
  } finally { await verify.end(); }
});
