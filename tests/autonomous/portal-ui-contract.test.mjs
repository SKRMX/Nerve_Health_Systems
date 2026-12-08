import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";

const root = process.cwd();
const read = path => readFileSync(resolve(root,path), "utf8");
const pathModules = [
  "src/components/autonomous/portal-layout.tsx",
  "src/components/autonomous/portal-api.ts",
  "src/components/autonomous/patients.tsx",
  "src/components/autonomous/agenda.tsx",
  "src/components/autonomous/configuration.tsx",
  "src/components/autonomous/administration.tsx",
  "src/app/autonomous-dashboard/page.tsx",
  "src/app/autonomous-dashboard/layout.tsx",
  "src/app/autonomous-dashboard/[section]/page.tsx",
];

test("autonomous portal never directly depends on legacy Supabase auth or client",()=>{
  for (const file of pathModules) {
    const source=read(file);
    assert.ok(!source.includes("@/lib/supabase"),file);
    assert.ok(!source.includes("supabase."),file);
  }
});

test("portal navigation includes all clinical modules and correct access gates",()=>{
  const sidebar=read("src/components/autonomous/portal-layout.tsx");
  const route=read("src/app/autonomous-dashboard/[section]/page.tsx");
  for (const section of ["agenda","pacientes","expedientes","recetas","inventario",
    "finanzas","reportes","configuracion","planes"]) {
    assert.match(sidebar,new RegExp('path: "'+section+'"'));
    assert.ok(route.includes('case "'+section+'":'));
  }
  assert.ok(route.includes('<FeatureGate feature="finance.advanced">'));
  assert.ok(route.includes('<FeatureGate feature="reports.advanced">'));
  assert.ok(sidebar.includes('identity.plan.tier === "clinic" && identity.profile.role === "admin"'));
});

test("patient clinical read/write and account persistence use autonomous endpoints",()=>{
  const src=read("src/components/autonomous/patients.tsx");
  for (const route of ["/api/nerve/patients","/api/nerve/records",
    "/api/nerve/prescriptions","/api/nerve/attachments"]) assert.ok(src.includes(route));
  assert.ok(src.includes('method:"PATCH"'));
  assert.ok(src.includes('method:"POST"'));
  assert.ok(!src.includes('method:"DELETE"')); // avoid accidental clinical record removal
  assert.ok(src.includes('formElement.reset()'));
});

test("agenda uses authorized staff and prevents overlapping appointments server-side",()=>{
  const ui=read("src/components/autonomous/agenda.tsx");
  assert.ok(ui.includes("/api/nerve/doctors"));
  assert.ok(ui.includes('status:"checked_in"') || ui.includes('setStatus(a,"checked_in")'));
  const route=read("src/app/api/nerve/appointments/route.ts");
  const update=read("src/app/api/nerve/appointments/[id]/route.ts");
  assert.ok(route.includes("pg_advisory_xact_lock"));
  assert.ok(route.includes("El médico ya tiene una cita en ese horario"));
  assert.ok(update.includes("pg_advisory_xact_lock"));
  assert.ok(update.includes("El médico ya tiene una cita en ese horario"));
  const doctors=read("src/app/api/nerve/doctors/route.ts");
  assert.ok(doctors.includes("WHERE u.clinic_id=$1"));
  assert.ok(doctors.includes("requireRole(actor"));
});

test("settings cannot publish empty booking profile; premium remains backend protected",()=>{
  const settings=read("src/components/autonomous/configuration.tsx");
  assert.ok(settings.includes("/api/nerve/doctor/profile"));
  assert.ok(settings.includes("schedule_settings:"));
  const backend=read("src/app/api/nerve/doctor/profile/route.ts");
  assert.ok(backend.includes("Antes de publicar completa tu nombre"));
  for (const path of ["src/app/api/nerve/inventory/route.ts",
    "src/app/api/nerve/expenses/route.ts","src/app/api/nerve/reports/summary/route.ts"]) {
    assert.ok(read(path).includes("requirePlanFeature"));
  }
});

test("all autonomous clinical routes bypass legacy Supabase middleware",()=>{
  const middleware=read("proxy.ts");
  assert.match(middleware,/pathname\.startsWith\("\/autonomous-dashboard\/"\)/);
  assert.match(middleware,/pathname === "\/autonomous-clinic"/);
  assert.match(middleware,/pathname === "\/autonomous-invite"/);
  assert.match(middleware,/pathname\.startsWith\("\/api\/nerve\/"\)/);
  assert.ok(middleware.indexOf('pathname.startsWith("/autonomous-dashboard/")') <
    middleware.indexOf("return await updateSession(request)"));
});

import "./guided-onboarding-contract.test.mjs";

import "./reminder-video-contract.test.mjs";

import "./web-billing-contract.test.mjs";

import "./webhook-production-contract.test.mjs";
