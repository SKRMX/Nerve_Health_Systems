import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const portal = readFileSync("src/components/autonomous/portal-layout.tsx", "utf8");
const config = readFileSync("src/components/autonomous/configuration.tsx", "utf8");

test("new users get a replayable guided journey through free clinical features", () => {
  for (const title of ["Bienvenido a tu consultorio", "Organiza la agenda", "Registra a tus pacientes", "Documenta cada consulta", "Prepara recetas", "Personaliza el consultorio"]) {
    assert.ok(portal.includes(title), `Missing tour section: ${title}`);
  }
  assert.match(portal, /nerve-tour-v1:/);
  assert.match(portal, /identity\.user\.id/);
  assert.match(portal, /Repetir guía de inicio/);
  assert.match(portal, /Omitir guía/);
});
test("locked premium items explain entitlement instead of bypassing server permissions", () => {
  assert.match(portal, /e\.preventDefault\(\); onPremium\(item\.feature\)/);
  for (const feature of ["public.booking", "video.consultation", "reminders.automated", "clinic.dashboard"]) {
    assert.ok(portal.includes(`"${feature}"`));
  }
  assert.match(portal, /La contratación desde la web todavía no está habilitada/);
  assert.match(config, /setPremiumPreview\("public.booking"\)/);
  assert.match(config, /PremiumExplainer feature=\{premiumPreview\}/);
});
