import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

function source(path) {
  return readFileSync(new URL("../../" + path, import.meta.url), "utf8");
}

// This contract catches visual placeholders and disconnected paths.
// It does not replace a real Xcode build or authenticated integration tests.
test("Settings exposes every supported clinical group without AI mockups", () => {
  const view = source("native-ios/NERVE/Views/Main/PerfilView.swift");
  for (const heading of [
    "Consultorio",
    "Recetas y documentos",
    "Gestión del consultorio",
    "Cuenta y facturación",
  ]) {
    assert.ok(view.includes(heading), heading);
  }
  assert.doesNotMatch(view, /Nerve AI|NERVE AI|AssistantAIConsultSheet/);
  assert.doesNotMatch(view, /Picker\("Categorías de Configuración"/);
});

test("Prescription preview uses the real PDF renderer and PDFKit controls", () => {
  const settings = source("native-ios/NERVE/Views/Main/PerfilView.swift");
  const records = source("native-ios/NERVE/Views/Main/ExpedientesView.swift");
  assert.match(settings, /import PDFKit/);
  assert.match(settings, /private struct NerveLivePDFPreview: UIViewRepresentable/);
  assert.match(settings, /PDFDocument\(data: data\)/);
  assert.match(settings, /PrescriptionPDFHelper\.generatePrescriptionPDF/);
  assert.match(settings, /PrescriptionPDFHelper\.printPrescription/);
  assert.match(settings, /PrescriptionPDFHelper\.sharePrescription/);
  assert.doesNotMatch(settings, /Paracetamol 500mg - 1 tableta/);
  assert.match(records, /doctor\?\.templateStyle \?\? "classic"/);
  assert.match(records, /doctor\?\.pageSize == "half"/);
});

test("Native inventory editing has tenant-scoped and audited API routes", () => {
  const client = source("native-ios/NERVE/Core/SupabaseManager.swift");
  const view = source("native-ios/NERVE/Views/Main/PerfilView.swift");
  const api = source("src/app/api/nerve/inventory/[id]/route.ts");

  assert.match(client, /method == "PATCH" \|\| method == "DELETE"/);
  assert.match(client, /func removeInventoryItem/);
  assert.match(view, /private func saveInventoryItem\(\) async -> Bool/);
  assert.match(view, /private func deleteInventoryItem/);

  assert.match(api, /requireRole\(actor, \["admin", "doctor"\]\)/);
  assert.match(api, /WHERE clinic_id=\$1 AND id=\$2/);
  assert.match(api, /inventory\.update/);
  assert.match(api, /inventory\.delete/);
  assert.doesNotMatch(api, /disableCSRFCheck|disableOriginCheck/);
});
