import { assertIsolatedDevelopmentQA } from "./qa-guard.mjs";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
assertIsolatedDevelopmentQA();

const base = "http://localhost:3001";
const db = new pg.Pool({ connectionString: process.env.NERVE_DATABASE_URL });
const runId = randomUUID().slice(0, 12);
const users = [
  { email: "nerve-smoke-a-" + runId + "@example.invalid", password: "NerveQA!" + randomUUID() },
  { email: "nerve-smoke-b-" + runId + "@example.invalid", password: "NerveQA!" + randomUUID() },
];
const clinicIds = [];
let success = false;
const output = (...items) => console.log("[NERVE smoke]", ...items);

async function api(path, method = "GET", body, cookie = "", bearer = "") {
  const headers = { origin: base, accept: "application/json" };
  if (body !== undefined) headers["content-type"] = "application/json";
  if (cookie) headers.cookie = cookie;
  if (bearer) headers.authorization = "Bearer " + bearer;
  const res = await fetch(base + path, {
    method, headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: "manual",
  });
  const data = await res.json().catch(() => null);
  const cookies = res.headers.getSetCookie().map(x => x.split(";")[0]).join("; ");
  const token = res.headers.get("set-auth-token");
  return { status: res.status, data, cookies, token };
}

try {
  const health = await api("/api/nerve/health");
  assert.equal(health.status, 200);
  assert.equal(health.data.status, "ok");
  output("postgres health OK");

  const noAuth = await api("/api/nerve/patients");
  assert.equal(noAuth.status, 401);
  output("anonymous denial OK");

  for (const [index, account] of users.entries()) {
    const wrong = await api("/api/nerve/auth/sign-in/email", "POST", {
      email: account.email, password: "WrongPassword!!",
    });
    assert.notEqual(wrong.status, 200);
    const signup = await api("/api/nerve/auth/sign-up/email", "POST", {
      email: account.email, password: account.password, name: "NERVE Prueba " + index,
    });
    assert.equal(signup.status, 200, "Signup: " + signup.status + " " + JSON.stringify(signup.data));
    account.cookie = signup.cookies;
    account.bearer = signup.token;
    assert.ok(account.cookie || account.bearer, "no session cookie or bearer");
    output("signup", index, "OK, bearer", Boolean(account.bearer));

    const me = await api("/api/nerve/me", "GET", undefined, account.cookie);
    assert.equal(me.status, 200, "me: " + JSON.stringify(me.data));
    assert.equal(me.data.onboarding_required, true);

    const clinic = await api("/api/nerve/clinics/register", "POST", {
      clinic_name: "Pruebas NERVE " + index,
      full_name: "Dra Prueba " + index, specialty: "Medicina General",
      license_number: "TEST-ONLY",
    }, index === 0 ? "" : account.cookie, index === 0 ? account.bearer : "");
    assert.equal(clinic.status, 201, "clinic: " + JSON.stringify(clinic.data));
    clinicIds.push(clinic.data.clinicId);
    output("clinic", index, "OK");

    const after = await api("/api/nerve/me", "GET", undefined, account.cookie);
    assert.equal(after.status, 200);
    assert.equal(after.data.onboarding_required, false);
    assert.equal(after.data.clinic.id, clinic.data.clinicId);
    const patient = await api("/api/nerve/patients", "POST", {
      first_name: "PacientePrueba", last_name: String(index),
    }, account.cookie);
    assert.equal(patient.status, 201, "patient: " + JSON.stringify(patient.data));
    account.patientId = patient.data.data.id;
    output("patient", index, "OK");

    if (account.bearer) {
      const bearerSession = await api("/api/nerve/auth/get-session", "GET", undefined, "", account.bearer);
      assert.equal(bearerSession.status, 200);
      assert.ok(bearerSession.data?.user?.id, "native session not restored");
      const bearerProfile = await api("/api/nerve/doctor/profile", "GET", undefined, "", account.bearer);
      assert.equal(bearerProfile.status, 200);
      assert.ok(bearerProfile.data?.data?.clinic_id, "native doctor profile not found");
      const bearerPatient = await api("/api/nerve/patients", "GET", undefined, "", account.bearer);
      assert.equal(bearerPatient.status, 200, "bearer denied: " + JSON.stringify(bearerPatient.data));
      output("native bearer auth", index, "OK");
    }
  }

  const different = await api("/api/nerve/patients", "GET", undefined, users[1].cookie);
  assert.equal(different.status, 200);
  assert.equal(different.data.data.length, 1);
  assert.equal(different.data.data[0].id, users[1].patientId);
  assert.notEqual(different.data.data[0].id, users[0].patientId);
  output("multi-clinic isolation OK");

  const duplicate = await api("/api/nerve/clinics/register", "POST", {
    clinic_name: "Duplicada", full_name: "Prueba",
  }, users[0].cookie);
  assert.equal(duplicate.status, 409);
  output("duplicate onboarding denial OK");
  success = true;
} catch (error) {
  console.error("[NERVE smoke] FAILED", error.message);
  process.exitCode = 1;
} finally {
  try {
    for (const id of clinicIds) {
      await db.query("DELETE FROM public.patients WHERE clinic_id = $1", [id]);
      await db.query("DELETE FROM public.doctor_profiles WHERE clinic_id = $1", [id]);
      await db.query("DELETE FROM public.users WHERE clinic_id = $1", [id]);
      await db.query("DELETE FROM public.clinics WHERE id = $1", [id]);
    }
    for (const account of users) {
      await db.query('DELETE FROM public."user" WHERE email = $1', [account.email]);
    }
    output("test accounts and fixtures removed");
  } catch (e) {
    console.error("[NERVE smoke] cleanup error:", e.code || e.message);
    process.exitCode = 1;
  }
  await db.end();
}
if (success) output("ALL CHECKS PASSED");
