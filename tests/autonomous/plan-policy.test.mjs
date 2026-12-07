import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { Script, createContext } from "node:vm";
import { fileURLToPath } from "node:url";
import { resolve, dirname } from "node:path";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const file = resolve(root, "src/lib/autonomous/plans.ts");
const compiled = ts.transpileModule(readFileSync(file, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
let databaseRow = null;
const module = { exports: {} };
const context = createContext({
  module, exports: module.exports,
  require(moduleName) {
    if (moduleName === "server-only") return {};
    if (moduleName === "./db") return { getPool: () => ({
      query: async (_sql, params) => {
        assert.equal(params[0], "clinic-alpha");
        return { rows: databaseRow ? [databaseRow] : [] };
      },
    }) };
    if (moduleName === "./session") return {
      AccessError: class AccessError extends Error {
        constructor(status, message) { super(message); this.status = status; }
      },
    };
    throw new Error("Unexpected dependency: " + moduleName);
  },
});
new Script(compiled, { filename: "plans.js" }).runInContext(context);
const policy = module.exports;
const now = Date.parse("2026-12-07T15:00:00Z");
const future = "2027-01-01T00:00:00Z";
const past = "2026-12-06T00:00:00Z";
const record = (key, status = "active", period_end = future) =>
  ({ entitlement_key: key, subscription_status: status, period_end });

assert.equal(policy.planFromVerifiedRecord(null, now), "free");
assert.equal(policy.planFromVerifiedRecord(record("nerve_solo"), now), "professional");
assert.equal(policy.planFromVerifiedRecord(record("nerve_clinic"), now), "clinic");
for (const invalid of [
  record("nerve_clinic", "expired"),
  record("nerve_clinic", "active", past),
  record("unexpected"),
  record("nerve_solo", "active", null),
]) assert.equal(policy.planFromVerifiedRecord(invalid, now), "free");
assert.equal(policy.hasPlanFeature("free", "clinical.basic"), true);
for (const feature of ["public.booking","video.consultation","reminders.automated",
  "files.upload","inventory.read","inventory.write","finance.advanced",
  "reports.advanced","clinic.dashboard"]) {
  assert.equal(policy.hasPlanFeature("free",feature),false,"Free must not grant "+feature);
}
for (const feature of ["clinical.basic","files.read"]) {
  assert.equal(policy.hasPlanFeature("free",feature),true);
}
assert.equal(policy.nervePricesMXN.professional.monthly,249);
assert.equal(policy.nervePricesMXN.professional.annual,2490);
assert.equal(policy.nervePricesMXN.clinic.monthly,1999);
assert.equal(policy.nervePricesMXN.clinic.annual,19990);
assert.equal(policy.hasPlanFeature("professional", "inventory.write"), true);
assert.equal(policy.hasPlanFeature("professional", "team.view"), false);
assert.equal(policy.hasPlanFeature("clinic", "clinic.dashboard"), true);
assert.equal(policy.planPublicData("clinic").limits.maxDoctors, 10);
const actor = { clinicId: "clinic-alpha", role: "admin", userId: "admin-one" };
databaseRow = record("nerve_clinic", "expired");
await assert.rejects(() => policy.requirePlanFeature(actor, "clinic.dashboard"),
  e => e.status === 403);
databaseRow = record("nerve_clinic", "active", "2099-12-31T23:59:59Z");
assert.equal(await policy.requirePlanFeature(actor, "clinic.dashboard"), "clinic");
databaseRow = null;
assert.equal(await policy.getVerifiedPlan("clinic-alpha"), "free");
console.log("PASS: free, professional, clinic, expiry, server feature guards and seat limits");
