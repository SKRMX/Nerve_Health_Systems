import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";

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
} catch (error) {
  console.error("FAIL: " + error.stack);
  process.exitCode = 1;
} finally {
  try {
    if (clinicId) {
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
