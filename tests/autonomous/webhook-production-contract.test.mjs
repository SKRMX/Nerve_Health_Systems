import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { Script, createContext } from "node:vm";
import test from "node:test";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const webhook = readFileSync("src/app/api/nerve/integrations/revenuecat/route.ts", "utf8");
const configRoute = readFileSync("src/app/api/nerve/billing/config/route.ts", "utf8");
const billingUi = readFileSync("src/components/autonomous/web-checkout.tsx", "utf8");

function runTS(source, dependencies, env) {
  const compiled = ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
  } }).outputText;
  const module = { exports: {} };
  const ctx = createContext({
    module, exports: module.exports, process: { env },
    Buffer, Date, URL, console,
    require: name => {
      if (name === "node:crypto") return require("node:crypto");
      if (dependencies[name]) return dependencies[name];
      throw Error("Unexpected module: " + name);
    },
  });
  new Script(compiled).runInContext(ctx);
  return module.exports;
}
const response = { NextResponse: { json: (body, opts = {}) => ({
  status: opts.status ?? 200, body,
}) } };
const APP = "app02a29183fe";
const secret = "WEBHOOK_TOKEN_" + "a".repeat(52);
const hmac = "HMAC_SECRET_" + "b".repeat(52);
const future = Date.now() + 30 * 86400000;
const past = Date.now() - 86400000;

function webhookHarness(overrides = {}) {
  const state = { events: new Set(), plan: null, clinic: null };
  const env = { NODE_ENV: "production",
    NERVE_REVENUECAT_WEBHOOK_TOKEN: secret,
    NERVE_REVENUECAT_HMAC_SECRET: hmac,
    NERVE_REVENUECAT_APP_IDS: APP + ",app5e82bd8e82",
    ...overrides,
  };
  const db = { query: async (sql, params) => {
    if (sql.includes("SELECT clinic_id FROM public.users"))
      return { rows: params[0] === "doctor-account-1" ? [{ clinic_id: "clinic-1" }] : [] };
    if (sql.startsWith("INSERT INTO nerve.revenuecat_events")) {
      const id = params[0];
      if (state.events.has(id)) return { rowCount: 0 };
      state.events.add(id);
      return { rowCount: 1 };
    }
    if (sql.startsWith("INSERT INTO nerve.revenuecat_clinic_state")) {
      const timestamp = Number(params[5]);
      if (state.plan && state.plan.timestamp >= timestamp) return { rowCount: 0 };
      state.plan = {
        tier: params[2], status: params[3], expiry: params[4],
        timestamp,
      };
      return { rowCount: 1 };
    }
    if (sql.startsWith("UPDATE public.clinics")) {
      state.clinic = { status: params[1], tier: params[2], expiry: params[3] };
      return { rowCount: 1 };
    }
    throw Error("Unexpected SQL " + sql.slice(0, 80));
  } };
  const route = runTS(webhook, {
    "next/server": response,
    "@/lib/autonomous/db": { transaction: fn => fn(db) },
    "@/lib/autonomous/session": { apiError: err => ({ status: 500, body: { error: err.message } }) },
  }, env);
  let sequence = 0;
  const event = (type, extra = {}) => ({
    event: {
      id: "event-" + ++sequence,
      app_id: APP,
      app_user_id: "doctor-account-1",
      environment: "PRODUCTION",
      event_timestamp_ms: Date.now() + sequence * 1000,
      expiration_at_ms: future,
      type,
      entitlement_ids: ["nerve_solo"],
      product_id: "nerve_professional_web_monthly",
      ...extra,
    },
  });
  const send = async (body, { token = secret, signed = true, timestamp } = {}) => {
    const raw = JSON.stringify(body);
    const tsValue = timestamp || String(Math.floor(Date.now() / 1000));
    const digest = createHmac("sha256", hmac).update(tsValue + "." + raw).digest("hex");
    const header = signed ? digest : "0".repeat(64);
    const request = new Request("https://app.nervehealthsystems.com/api/nerve/integrations/revenuecat", {
      method: "POST", body: raw,
      headers: {
        Authorization: "Bearer " + token,
        "x-revenuecat-webhook-signature": "t=" + tsValue + ",v1=" + header,
        "Content-Type": "application/json",
      },
    });
    return route.POST(request);
  };
  return { state, env, route, event, send };
}

test("webhook must fail closed without both production secrets", async () => {
  for (const env of [{NERVE_REVENUECAT_HMAC_SECRET: ""},
    {NERVE_REVENUECAT_WEBHOOK_TOKEN: ""}]) {
    const h = webhookHarness(env);
    assert.equal((await h.send(h.event("INITIAL_PURCHASE"))).status, 503);
    assert.equal(h.state.events.size, 0);
  }
});
test("webhook rejects incorrect header, modified payload, stale timestamp", async () => {
  const h = webhookHarness();
  const message = h.event("INITIAL_PURCHASE");
  assert.equal((await h.send(message, {token:"wrong"})).status, 401);
  assert.equal((await h.send(message, {signed:false})).status, 401);
  assert.equal((await h.send(message, {timestamp:"1700000000"})).status, 401);
  assert.equal(h.state.events.size, 0);
});
test("signed web purchase unlocks professional and verified clinic upgrade", async () => {
  const h = webhookHarness();
  const bought = h.event("INITIAL_PURCHASE");
  let res = await h.send(bought);
  assert.equal(res.status, 200);
  assert.equal(res.body.processed, true);
  assert.equal(h.state.plan.tier, "nerve_solo");
  assert.equal(h.state.clinic.tier, "solo");
  assert.equal(h.state.clinic.status, "active");
  res = await h.send(bought);
  assert.equal(res.body.duplicate, true);
  assert.equal(h.state.events.size, 1);
  const changed = h.event("PRODUCT_CHANGE", {
    entitlement_ids: [], entitlement_id: null,
    product_id: "nerve_clinic_web_annual",
  });
  res = await h.send(changed);
  assert.equal(res.status, 200);
  assert.equal(h.state.plan.tier, "nerve_clinic");
  assert.equal(h.state.clinic.tier, "pro");
  assert.equal(h.state.events.size, 2);
});
test("cancellation keeps paid access, later expiration revokes, stale events don't reactivate", async () => {
  const h = webhookHarness();
  const bought = h.event("INITIAL_PURCHASE");
  await h.send(bought);
  const cancel = h.event("CANCELLATION");
  assert.equal((await h.send(cancel)).body.processed, false);
  assert.equal(h.state.clinic.status, "active");
  const expired = h.event("EXPIRATION", {
    entitlement_ids: [], entitlement_id: null,
    product_id: "nerve_professional_web_monthly",
    expiration_at_ms: past,
  });
  assert.equal((await h.send(expired)).body.processed, true);
  assert.equal(h.state.clinic.status, "expired");
  const older = h.event("RENEWAL", { event_timestamp_ms: bought.event.event_timestamp_ms - 500 });
  assert.equal((await h.send(older)).body.processed, false);
  assert.equal(h.state.clinic.status, "expired");
});
test("sandbox events, unauthorised app and unlinked patients cannot activate", async () => {
  const h = webhookHarness();
  assert.equal((await h.send(h.event("INITIAL_PURCHASE", {
    environment: "SANDBOX",
  }))).body.ignored, "sandbox");
  assert.equal((await h.send(h.event("INITIAL_PURCHASE", {
    app_id: "app_not_nerve",
  }))).body.ignored, "app_id");
  const unknown = await h.send(h.event("INITIAL_PURCHASE", {
    app_user_id: "unknown-user",
  }));
  assert.equal(unknown.body.processed, false);
  assert.equal(h.state.clinic, null);
});

test("billing readiness permits only enrolled admins and requires active signed production web config", async () => {
  let role = "admin";
  const env = {
    NERVE_WEB_BILLING_ENABLED: "true",
    NERVE_WEB_CONFIG_VERIFIED: "true",
    NERVE_REVENUECAT_WEB_APP_ID: APP,
    NERVE_REVENUECAT_APP_IDS: APP,
    NERVE_REVENUECAT_WEBHOOK_TOKEN: secret,
    NERVE_REVENUECAT_HMAC_SECRET: hmac,
    NERVE_REVENUECAT_WEB_PUBLIC_KEY: "rcb_test_publickey_1234567890",
  };
  const route = runTS(configRoute, {
    "next/server": response,
    "@/lib/autonomous/session": {
      getIdentity: async () => ({role}),
      requireRole: (_, allowed) => { if (!allowed.includes(role)) throw Error("forbidden"); },
      apiError: () => ({status:403,body:{error:"forbidden"}}),
    },
  }, env);
  assert.equal(route.billingReady(env), true);
  assert.equal((await route.GET(new Request("https://test.invalid"))).body.enabled,true);
  role = "doctor";
  assert.equal((await route.GET(new Request("https://test.invalid"))).status,403);
  role = "admin";
  for (const key of ["NERVE_WEB_BILLING_ENABLED","NERVE_WEB_CONFIG_VERIFIED",
    "NERVE_REVENUECAT_WEB_APP_ID","NERVE_REVENUECAT_APP_IDS",
    "NERVE_REVENUECAT_WEBHOOK_TOKEN","NERVE_REVENUECAT_HMAC_SECRET",
    "NERVE_REVENUECAT_WEB_PUBLIC_KEY"]) {
    const broken = { ...env, [key]: "" };
    assert.equal(route.billingReady(broken), false, key + " must be mandatory");
  }
  assert.match(billingUi,/sdk.getAppUserId\(\) !== userId/);
  assert.match(billingUi,/await sdk.purchase\(\{/);
  assert.match(billingUi,/htmlTarget,/);
  assert.match(billingUi,/brandingAppearanceOverride:/);
  assert.match(billingUi,/\/api\/nerve\/plan/);
});
