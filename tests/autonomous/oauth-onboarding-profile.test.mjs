import { assertIsolatedDevelopmentQA } from "./qa-guard.mjs";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
assertIsolatedDevelopmentQA();

const base = "http://localhost:3001";
const client = new pg.Pool({ connectionString: process.env.NERVE_DATABASE_URL });
const email = "nerve-oauth-onboarding-" + randomUUID().slice(0, 10) + "@example.invalid";
const password = "Nerve-Only-Test-" + randomUUID();
let userId = null, clinicId = null;

async function request(path, method = "GET", payload, cookie = "") {
  const result = await fetch(base + path, {
    method, redirect: "manual",
    headers: {
      origin: base, "content-type": "application/json",
      ...(cookie ? { cookie } : {}),
    },
    body: payload ? JSON.stringify(payload) : undefined,
  });
  return {
    status: result.status,
    data: await result.json().catch(() => null),
    cookie: result.headers.getSetCookie().map(x => x.split(";")[0]).join("; "),
  };
}

try {
  const bogus = await request("/api/nerve/auth/sign-in/social", "POST", {
    provider: "apple", idToken: { token: "not-a-real-apple-token" },
  });
  assert.notEqual(bogus.status, 200);
  console.log("PASS: invalid Apple token rejected");

  const unauth = await request("/api/nerve/doctor/profile", "PATCH", {
    specialty: "Impostor"
  });
  assert.equal(unauth.status, 401);
  console.log("PASS: profile modifications require verified session");

  const signup = await request("/api/nerve/auth/sign-up/email", "POST", {
    name: "Profesional de Prueba",
    email, password,
  });
  assert.equal(signup.status, 200, JSON.stringify(signup.data));
  userId = signup.data.user.id;
  const cookie = signup.cookie;
  const clinic = await request("/api/nerve/clinics/register", "POST", {
    clinic_name: "Mi consultorio",
    full_name: "Profesional de Prueba",
    specialty: "",
    license_number: "",
  }, cookie);
  assert.equal(clinic.status, 201, JSON.stringify(clinic.data));
  clinicId = clinic.data.clinicId;

  const initial = await request("/api/nerve/doctor/profile", "GET", undefined, cookie);
  assert.equal(initial.status, 200, JSON.stringify(initial.data));
  assert.equal(initial.data.data.clinic_name, "Mi consultorio");
  assert.equal(initial.data.data.booking_enabled, false);
  assert.equal(initial.data.data.license_number, "");
  assert.equal(initial.data.data.slug, null);
  // Native SwiftUI Decodable expects Number for Double?, not pg numeric strings.
  assert.equal(typeof initial.data.data.teleconsulta_price, "number");
  assert.equal(typeof initial.data.data.anticipo_amount, "number");
  assert.equal(initial.data.data.teleconsulta_price, 0);
  assert.equal(initial.data.data.anticipo_amount, 0);
  const established = await request("/api/nerve/me", "GET", undefined, cookie);
  assert.equal(established.status, 200);
  assert.equal(established.data.onboarding_required, false);
  console.log("PASS: numeric profile types match SwiftUI and server detects existing clinic");
  const state = await client.query("SELECT subscription_status FROM public.clinics WHERE id=$1", [clinicId]);
  assert.equal(state.rows[0].subscription_status, "inactive");
  console.log("PASS: OAuth-style quick onboarding is private, unpublished, unpaid");

  const edited = await request("/api/nerve/doctor/profile", "PATCH", {
    clinic_name: "Consultorio de pruebas",
    full_name: "Dr. Ejemplo de Pruebas",
    specialty: "Medicina General",
    license_number: "CEDULA-PRUEBA",
    university: "Universidad Ficticia",
    clinic_phone: "0000000000",
  }, cookie);
  assert.equal(edited.status, 200, JSON.stringify(edited.data));
  assert.equal(edited.data.data.clinic_name, "Consultorio de pruebas");
  assert.equal(edited.data.data.license_number, "CEDULA-PRUEBA");
  assert.equal(edited.data.data.specialty, "Medicina General");
  assert.equal(edited.data.data.university, "Universidad Ficticia");
  const later = await request("/api/nerve/doctor/profile", "GET", undefined, cookie);
  assert.equal(later.status, 200);
  assert.equal(later.data.data.clinic_name, "Consultorio de pruebas");
  console.log("PASS: profile completed later, fields persist in NERVE PostgreSQL");

  // Verify the freemium boundary before granting synthetic Premium access.
  const freePublicPage = await request("/api/nerve/doctor/profile", "PATCH", {
    booking_enabled: true
  }, cookie);
  assert.equal(freePublicPage.status, 403);
  const freeInventory = await request("/api/nerve/inventory", "GET", undefined, cookie);
  assert.equal(freeInventory.status, 403);
  console.log("PASS: free tier retains clinical basics but restricts paid services");

  // Synthetic entitlement for DEV test only. Never grant in production.
  await client.query(
    "INSERT INTO nerve.revenuecat_clinic_state " +
    "(clinic_id,app_user_id,entitlement_key,subscription_status,period_end,last_event_timestamp_ms,last_event_id) " +
    "VALUES($1,$2,'nerve_clinic','active',now()+interval '30 days',$3,$4)",
    [clinicId,userId,Date.now(),randomUUID()],
  );
  const settings = await request("/api/nerve/doctor/profile", "PATCH", {
    social_links: { website: "https://example.com" },
    schedule_settings: {
      duration: 30,
      break_enabled: false,
      break_start: "14:00",
      break_end: "15:00",
      days: { "1": { active: true, start: "09:00", end: "18:00" } }
    },
    presencial_price: 350,
    teleconsulta_price: 0,
    booking_enabled: false
  }, cookie);
  assert.equal(settings.status, 200, JSON.stringify(settings.data));
  assert.equal(settings.data.data.schedule_settings.duration, 30);
  assert.equal(settings.data.data.social_links.website, "https://example.com");
  assert.equal(settings.data.data.presencial_price, 350);
  console.log("PASS: mobile schedule, networks, service pricing persist");

  const team = await request("/api/nerve/team", "GET", undefined, cookie);
  assert.equal(team.status, 200, JSON.stringify(team.data));
  assert.ok(team.data.data.some(member => member.id === userId));
  console.log("PASS: mobile team directory includes the doctor in own clinic");

  const inventory = await request("/api/nerve/inventory", "POST", {
    name: "Elemento ficticio para prueba NERVE",
    sku: "NERVE-QA",
    stock: 3,
    purchase_price: 12.5,
    sale_price: 19.5,
    min_stock_alert: 1
  }, cookie);
  assert.equal(inventory.status, 201, JSON.stringify(inventory.data));
  const storedItems = await request("/api/nerve/inventory", "GET", undefined, cookie);
  assert.equal(storedItems.status, 200, JSON.stringify(storedItems.data));
  assert.equal(typeof storedItems.data.data[0].sale_price, "number");

  const inventoryId = inventory.data.data.id;
  const invalidStock = await request("/api/nerve/inventory/" + inventoryId, "PATCH", {
    stock: -1
  }, cookie);
  assert.equal(invalidStock.status, 400, JSON.stringify(invalidStock.data));
  const unlistedField = await request("/api/nerve/inventory/" + inventoryId, "PATCH", {
    clinic_id: clinicId
  }, cookie);
  assert.equal(unlistedField.status, 400, JSON.stringify(unlistedField.data));
  const modifiedItem = await request("/api/nerve/inventory/" + inventoryId, "PATCH", {
    name: "Producto sintético actualizado", stock: 5, purchase_price: 17.25,
    sale_price: 24.75, min_stock_alert: 2
  }, cookie);
  assert.equal(modifiedItem.status, 200, JSON.stringify(modifiedItem.data));
  assert.equal(modifiedItem.data.data.stock, 5);
  assert.equal(modifiedItem.data.data.purchase_price, 17.25);
  assert.equal(modifiedItem.data.data.min_stock_alert, 2);
  const removedItem = await request("/api/nerve/inventory/" + inventoryId, "DELETE", undefined, cookie);
  assert.equal(removedItem.status, 200, JSON.stringify(removedItem.data));
  const afterRemove = await request("/api/nerve/inventory", "GET", undefined, cookie);
  assert.equal(afterRemove.status, 200);
  assert.ok(!afterRemove.data.data.some(item => item.id === inventoryId));
  console.log("PASS: native inventory create/edit/delete, invalid stock and forbidden fields");

  const expense = await request("/api/nerve/expenses", "POST", {
    concept: "Material sintético QA",
    category: "Pruebas",
    amount: 23.5
  }, cookie);
  assert.equal(expense.status, 201, JSON.stringify(expense.data));
  const storedExpenses = await request("/api/nerve/expenses", "GET", undefined, cookie);
  assert.equal(storedExpenses.status, 200, JSON.stringify(storedExpenses.data));
  assert.equal(typeof storedExpenses.data.data[0].amount, "number");
  console.log("PASS: inventory and expense CRUD persisted with native numeric types");

  const newPatient = await request("/api/nerve/patients", "POST", {
    first_name: "Paciente", last_name: "Sintético QA"
  }, cookie);
  assert.equal(newPatient.status, 201, JSON.stringify(newPatient.data));
  const patientId = newPatient.data.data.id;

  const record = await request("/api/nerve/records", "POST", {
    patient_id: patientId,
    diagnosis: "Validación automatizada",
    clinical_notes: "Nota técnica ficticia sin información médica real",
    prescription_details: [{
      medication: "Insumo ficticio QA",
      dosage: "No aplica",
      instructions: "Validación exclusivamente técnica"
    }]
  }, cookie);
  assert.equal(record.status, 201, JSON.stringify(record.data));
  const medical = await request("/api/nerve/records", "GET", undefined, cookie);
  assert.equal(medical.status, 200);
  assert.ok(medical.data.data.some(item => item.id === record.data.data.id));

  const prescriptions = await request(
    "/api/nerve/prescriptions?patient_id=" + patientId, "GET", undefined, cookie
  );
  assert.equal(prescriptions.status, 200);
  assert.ok(prescriptions.data.data.some(item =>
    item.medical_record_id === record.data.data.id
  ));
  console.log("PASS: record and prescription saved atomically and readable");

  const start = new Date(Date.now() + 2 * 86400000);
  start.setUTCHours(14, 0, 0, 0);
  const end = new Date(start.getTime() + 30 * 60000);
  const appointment = await request("/api/nerve/appointments", "POST", {
    patient_id: patientId, doctor_id: userId,
    title: "Cita técnica de pruebas", appointment_type: "presencial",
    start_time: start.toISOString(), end_time: end.toISOString()
  }, cookie);
  assert.equal(appointment.status, 201, JSON.stringify(appointment.data));
  const appointmentId = appointment.data.data.id;
  const list = await request(
    "/api/nerve/appointments?from=" +
      encodeURIComponent(new Date(start.getTime() - 3600000).toISOString()) +
      "&to=" + encodeURIComponent(new Date(end.getTime() + 3600000).toISOString()),
    "GET", undefined, cookie
  );
  assert.equal(list.status, 200, JSON.stringify(list.data));
  assert.ok(list.data.data.some(item => item.id === appointmentId));

  const badDate = await request("/api/nerve/appointments/" + appointmentId, "PATCH", {
    start_time: end.toISOString(), end_time: start.toISOString()
  }, cookie);
  assert.equal(badDate.status, 400, JSON.stringify(badDate.data));

  const updatedStart = new Date(start.getTime() + 30 * 60000);
  const updatedEnd = new Date(end.getTime() + 30 * 60000);
  const rescheduled = await request("/api/nerve/appointments/" + appointmentId, "PATCH", {
    start_time: updatedStart.toISOString(), end_time: updatedEnd.toISOString(),
    title: "Motivo de cita reprogramada", notes: "Fecha verificada"
  }, cookie);
  assert.equal(rescheduled.status, 200, JSON.stringify(rescheduled.data));
  assert.equal(new Date(rescheduled.data.data.start_time).getTime(), updatedStart.getTime());
  assert.equal(rescheduled.data.data.title, "Motivo de cita reprogramada");
  console.log("PASS: rescheduling edits actual appointment and rejects reversed dates");

  const status = await request("/api/nerve/appointments/" + appointmentId, "PATCH", {
    status: "Completado"
  }, cookie);
  assert.equal(status.status, 200, JSON.stringify(status.data));
  assert.equal(status.data.data.status, "completed");
  const canceled = await request(
    "/api/nerve/appointments/" + appointmentId, "DELETE", undefined, cookie
  );
  assert.equal(canceled.status, 200, JSON.stringify(canceled.data));
  assert.equal(canceled.data.data.status, "cancelled");
  console.log("PASS: agenda creates, lists, completes and cancels appointments");

  const reports = await request(
    "/api/nerve/reports/summary?from=" +
      encodeURIComponent(new Date(start.getTime() - 86400000).toISOString()) +
      "&to=" + encodeURIComponent(new Date(end.getTime() + 86400000).toISOString()),
    "GET", undefined, cookie
  );
  assert.equal(reports.status, 200, JSON.stringify(reports.data));
  assert.equal(reports.data.data.total_appointments, 1);
  assert.equal(reports.data.data.cancelled_appointments, 1);
  assert.equal(reports.data.data.total_patients, 1);
  assert.ok(reports.data.data.doctors.some(doctor => doctor.id === userId));
  console.log("PASS: period-filtered report and doctor stats use real DB records");
} catch (error) {
  console.error("FAIL: " + error.stack);
  process.exitCode = 1;
} finally {
  try {
    if (clinicId) {
      await client.query("DELETE FROM nerve.audit_log WHERE clinic_id=$1", [clinicId]);
      await client.query("DELETE FROM public.prescriptions WHERE clinic_id=$1", [clinicId]);
      await client.query("DELETE FROM public.medical_records WHERE clinic_id=$1", [clinicId]);
      await client.query("DELETE FROM public.appointments WHERE clinic_id=$1", [clinicId]);
      await client.query("DELETE FROM public.patients WHERE clinic_id=$1", [clinicId]);
      await client.query("DELETE FROM public.inventory_items WHERE clinic_id=$1", [clinicId]);
      await client.query("DELETE FROM public.clinic_expenses WHERE clinic_id=$1", [clinicId]);
      await client.query("DELETE FROM nerve.revenuecat_clinic_state WHERE clinic_id=$1", [clinicId]);
      await client.query("DELETE FROM public.doctor_profiles WHERE clinic_id=$1", [clinicId]);
      await client.query("DELETE FROM public.users WHERE clinic_id=$1", [clinicId]);
      await client.query("DELETE FROM public.clinics WHERE id=$1", [clinicId]);
    }
    if (userId) await client.query('DELETE FROM public."user" WHERE id=$1', [userId]);
    console.log("CLEANUP: deleted synthetic doctor and clinic");
  } catch (error) {
    console.error("CLEANUP FAILURE", error.message);
    process.exitCode = 1;
  }
  await client.end();
}
