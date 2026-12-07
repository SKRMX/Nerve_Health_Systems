import { assertIsolatedDevelopmentQA } from "./qa-guard.mjs";
import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import pg from "pg";
assertIsolatedDevelopmentQA();

const base = "http://localhost:3001";
const db = new pg.Pool({ connectionString: process.env.NERVE_DATABASE_URL });
const auth = process.env.NERVE_REVENUECAT_WEBHOOK_TOKEN;
const signing = process.env.NERVE_REVENUECAT_HMAC_SECRET;
const stamp = randomUUID().slice(0, 10);
const email = "nerve-rc-test-" + stamp + "@example.invalid";
const password = "Nerve-Webhook-Testing-" + randomUUID();
let clinicId = null;
let userId = null;

async function call(path, body, cookie = "", extra = {}) {
  const response = await fetch(base + path, {
    method: "POST", redirect: "manual",
    headers: {
      "content-type": "application/json",
      origin: base,
      ...(cookie ? { cookie } : {}),
      ...extra,
    },
    body: JSON.stringify(body),
  });
  return {
    status: response.status,
    cookies: response.headers.getSetCookie().map(v => v.split(";")[0]).join("; "),
    data: await response.json().catch(() => null),
  };
}

function eventBody(type, when, expires, id = randomUUID(), app = "app329d410795") {
  return { event: {
    id, app_user_id: userId, app_id: app, environment: "SANDBOX",
    type, event_timestamp_ms: when, expiration_at_ms: expires,
    entitlement_ids: ["nerve_solo"], product_id: "nerve_solo_test_monthly",
  } };
}

async function sendEvent(payload, valid = true) {
  const raw = JSON.stringify(payload), timestamp = String(Math.floor(Date.now() / 1000));
  const signature = createHmac("sha256", signing).update(timestamp + "." + raw).digest("hex");
  return call("/api/nerve/integrations/revenuecat", payload, "", {
    authorization: "Bearer " + auth,
    "x-revenuecat-webhook-signature": "t=" + timestamp + ",v1=" + (valid ? signature : "0".repeat(64)),
  });
}

async function clinicStatus() {
  const query = await db.query(
    "SELECT subscription_status,subscription_tier,current_period_end FROM public.clinics WHERE id=$1",
    [clinicId],
  );
  return query.rows[0];
}

try {
  assert.ok(auth?.length >= 32 && signing?.length >= 32);
  const unauthenticated = await call("/api/nerve/integrations/revenuecat", {event: {}});
  assert.equal(unauthenticated.status, 401);
  const signup = await call("/api/nerve/auth/sign-up/email", {
    name: "Doctor prueba RevenueCat", email, password,
  });
  assert.equal(signup.status, 200, JSON.stringify(signup.data));
  userId = signup.data.user.id;
  const clinic = await call("/api/nerve/clinics/register", {
    clinic_name: "Consultorio RC Prueba " + stamp, full_name: "Doctor prueba RevenueCat",
  }, signup.cookies);
  assert.equal(clinic.status, 201, JSON.stringify(clinic.data));
  clinicId = clinic.data.clinicId;
  assert.equal((await clinicStatus()).subscription_status, "inactive");
  console.log("PASS: clinic starts inactive; no fake trial");

  const now = Date.now();
  const exp = now + 30 * 86400000;
  const purchased = eventBody("INITIAL_PURCHASE", now, exp);
  const invalid = await sendEvent(purchased, false);
  assert.equal(invalid.status, 401);
  assert.equal((await clinicStatus()).subscription_status, "inactive");
  console.log("PASS: invalid signature rejected");

  const first = await sendEvent(purchased);
  assert.equal(first.status, 200, JSON.stringify(first.data));
  assert.equal(first.data.processed, true);
  assert.equal((await clinicStatus()).subscription_status, "active");
  const duplicate = await sendEvent(purchased);
  assert.equal(duplicate.data.duplicate, true);
  console.log("PASS: real signature, activation, duplicate event ignored");

  const oldExpiration = await sendEvent(eventBody("EXPIRATION", now - 1000, now - 1500));
  assert.equal(oldExpiration.status, 200);
  assert.equal((await clinicStatus()).subscription_status, "active");
  const cancellation = await sendEvent(eventBody("CANCELLATION", now + 1000, exp));
  assert.equal(cancellation.status, 200);
  assert.equal((await clinicStatus()).subscription_status, "active");
  console.log("PASS: stale expiration and cancellation cannot revoke early");

  const expired = await sendEvent(eventBody("EXPIRATION", now + 2000, now - 1000));
  assert.equal(expired.status, 200);
  assert.equal((await clinicStatus()).subscription_status, "expired");
  const wrongApp = await sendEvent(eventBody("INITIAL_PURCHASE", now + 3000, exp, randomUUID(), "app_unauthorized"));
  assert.equal(wrongApp.data.ignored, "app_id");
  assert.equal((await clinicStatus()).subscription_status, "expired");
  console.log("PASS: expiration and isolation to NERVE app only");
} catch (error) {
  console.error("FAIL:", error);
  process.exitCode = 1;
} finally {
  try {
    if (clinicId) {
      await db.query("DELETE FROM nerve.revenuecat_events WHERE clinic_id=$1", [clinicId]);
      await db.query("DELETE FROM nerve.revenuecat_clinic_state WHERE clinic_id=$1", [clinicId]);
      await db.query("DELETE FROM public.doctor_profiles WHERE clinic_id=$1", [clinicId]);
      await db.query("DELETE FROM public.users WHERE clinic_id=$1", [clinicId]);
      await db.query("DELETE FROM public.clinics WHERE id=$1", [clinicId]);
    }
    if (userId) await db.query('DELETE FROM public."user" WHERE id=$1', [userId]);
    console.log("Cleanup: test identities and records removed");
  } catch (error) {
    console.error("CLEANUP_ERROR", error.message);
    process.exitCode = 1;
  }
  await db.end();
}
