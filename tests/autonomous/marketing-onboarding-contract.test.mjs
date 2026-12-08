import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";

const read = path => readFileSync(resolve(process.cwd(), path), "utf8");
const landing = read("src/app/page.tsx");
const destination = "https://app.nervehealthsystems.com/autonomous-login";

test("marketing registration and login use the same autonomous OAuth entry", () => {
  assert.ok((landing.match(new RegExp(destination, "g")) ?? []).length >= 5);
  assert.doesNotMatch(landing, /href=["']\/(?:login|registro)/);
  for (const name of ["login", "registro"]) {
    const page = read("src/app/" + name + "/page.tsx");
    assert.match(page, /next\/navigation/);
    assert.match(page, /redirect\(/);
    assert.ok(page.includes(destination));
    assert.doesNotMatch(page, /supabase|signInWithPassword|createUser|checkout/i);
  }
});

test("public pricing reflects a free permanent plan and optional premium", () => {
  assert.match(landing, /name: "Inicio"[^}]*price: "0"/s);
  assert.match(landing, /name: "Profesional"[^}]*price: "249"/s);
  assert.match(landing, /name: "Clínica"[^}]*price: "1,999"/s);
  assert.match(landing, /Gratis para siempre/);
  assert.match(landing, /Premium son opcionales/);
  for (const legacy of [/\$149/, /1,299/, /14 días/, /Mercado Pago/, /\+150 doctores/, /ratingCount/, /SLA 99\.9/, /testimonial[s]?\.map/]) {
    assert.doesNotMatch(landing, legacy);
  }
});

test("marketing distinguishes features and does not assert unsupported medical certifications", () => {
  assert.ok(landing.includes('href="https://app.nervehealthsystems.com/autonomous-login"'));
  assert.match(landing, /Su contratación se habilitará/);
  assert.doesNotMatch(landing, /RLS en cada tabla|infraestructura Supabase|Seguridad de Grado Médico/);
});
