import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const file = path => readFileSync(new URL("../../" + path, import.meta.url), "utf8");

test("Dashboard focuses on clinical operations, not subscription upsells", () => {
  const dashboard = file("native-ios/NERVE/Views/Main/DashboardView.swift");
  assert.doesNotMatch(dashboard, /SUSCRIPCIÓN AÚN NO VERIFICADA/);
  assert.doesNotMatch(dashboard, /Ver Plan de Suscripción/);
  assert.doesNotMatch(dashboard, /showSubscriptionSheet/);
  assert.doesNotMatch(dashboard, /defaultFee|600\.0/);
  assert.doesNotMatch(dashboard, /notificarán por WhatsApp al instante/);
  assert.doesNotMatch(dashboard, /suscripción está verificada en RevenueCat/);
  assert.match(dashboard, /Resumen de hoy/);
  assert.match(dashboard, /paymentStatus\?\.lowercased\(\) == "pagado"/);
});

test("Plans stay available from Profile and never claim basic medical data is paywalled", () => {
  const profile = file("native-ios/NERVE/Views/Main/PerfilView.swift");
  assert.match(profile, /Plan y suscripción/);
  assert.match(profile, /Text\("Ver planes"\)/);
  assert.match(profile, /Agenda y pacientes básicos", value: "Sin pago"/);
  assert.match(profile, /Notas y recetas básicas", value: "Sin pago"/);
  assert.match(profile, /El plan Inicio incluye agenda interna/);
  assert.match(profile, /suscripción vigente/);
  assert.match(profile, /Hasta 10 médicos activos/);
  assert.match(profile, /annual/);
  assert.match(profile, /Gestionar o cancelar suscripción/);
  assert.match(profile, /https:\/\/app\.nervehealthsystems\.com\/legal\/privacidad/);
});

test("No fake subscription expiration alarms threaten access to medical records", () => {
  const notifications = file("native-ios/NERVE/Core/NotificationManager.swift");
  assert.doesNotMatch(notifications, /Suscríbete al Plan Individual/);
  assert.doesNotMatch(notifications, /para continuar usando tus expedientes y agenda/);
  assert.match(notifications, /removePendingNotificationRequests/);
});

test("iOS account deletion is a verified API request, not only a mailto link", () => {
  const profile=file("native-ios/NERVE/Views/Main/PerfilView.swift");
  const api=file("native-ios/NERVE/Core/SupabaseManager.swift");
  const server=file("src/app/api/nerve/account/deletion-request/route.ts");
  const privacy=file("src/app/legal/privacidad/page.tsx");
  const proxy=file("proxy.ts");
  assert.match(profile,/submitAccountDeletionRequest\(\)/);
  assert.match(profile,/SupabaseManager\.shared\.requestAccountDeletion\(\)/);
  assert.doesNotMatch(profile,/mailto:soporte@nervehealthsystems\.com/);
  assert.match(api,/path: "\/api\/nerve\/account\/deletion-request"/);
  assert.match(server,/auth\.api\.getSession/);
  assert.match(server,/SELECT pg_advisory_xact_lock/);
  assert.match(privacy,/Eliminación de cuenta y conservación de expedientes/);
  assert.match(proxy,/pathname === "\/autonomous-account"/);
});
