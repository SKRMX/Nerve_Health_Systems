import { NextResponse } from "next/server";
import { getPool, transaction } from "@/lib/autonomous/db";
import { getIdentity, requireRole, AccessError, apiError, requireText } from "@/lib/autonomous/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Explicit allowlist of fields readable by the doctor.
// A practice name belongs to clinics, not doctor_profiles.
const profileColumns = [
  "id","user_id","clinic_id","slug","full_name","specialty",
  "license_number","university","bio","profile_photo_url",
  "gallery_images","social_links","schedule_settings",
  "clinic_subtitle","clinic_address","clinic_phone","clinic_email",
  "clinic_city","clinic_state","clinic_postal_code","timezone",
  "footer_text","signature_label","template_style","page_size",
  "teleconsulta_enabled","teleconsulta_price","payment_required",
  "payment_mode","anticipo_amount","currency","country_code",
  "booking_enabled","whatsapp_reminders_enabled",
];

// PostgreSQL numeric(12,2) is serialized by node-postgres as a string.
// The native SwiftUI DoctorProfileModel expects JSON numbers for display.
// Convert read-only amounts to numbers; write paths still retain numeric precision.
const nativeNumericFields = new Set(["teleconsulta_price", "anticipo_amount"]);
const selected = profileColumns.map(column =>
  nativeNumericFields.has(column)
    ? "p." + column + "::double precision AS " + column
    : "p." + column
).join(",") + ",c.name AS clinic_name";
const queryProfile =
  "SELECT " + selected + " FROM public.doctor_profiles p " +
  "JOIN public.clinics c ON c.id=p.clinic_id " +
  "WHERE p.clinic_id=$1 AND p.user_id=$2";

export async function GET(request: Request) {
  try {
    const actor = await getIdentity(request);
    requireRole(actor, ["admin","doctor"]);
    const { rows } = await getPool().query(queryProfile, [actor.clinicId, actor.userId]);
    if (!rows[0]) throw new AccessError(404, "Perfil médico no encontrado");
    return NextResponse.json({ data: rows[0] }, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) { return apiError(error); }
}

export async function PATCH(request: Request) {
  try {
    const actor = await getIdentity(request);
    requireRole(actor, ["admin","doctor"]);
    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      throw new AccessError(400, "Datos de perfil inválidos");
    }
    const input = body as Record<string, unknown>;
    const changes: Record<string, unknown> = {};
    const strings = [
      "full_name","specialty","license_number","university","bio",
      "clinic_subtitle","clinic_address","clinic_phone","clinic_email",
      "clinic_city","clinic_state","clinic_postal_code","timezone",
      "footer_text","signature_label","template_style","page_size",
    ];

    for (const field of strings) {
      if (!Object.hasOwn(input, field)) continue;
      if (typeof input[field] !== "string" || input[field].length > 2500) {
        throw new AccessError(400, "Campo inválido: " + field);
      }
      changes[field] = input[field].trim();
    }
    if (Object.hasOwn(input, "slug")) {
      if (input.slug !== null && (typeof input.slug !== "string"
          || !/^[a-z0-9-]{3,100}$/.test(input.slug))) {
        throw new AccessError(400, "El enlace debe contener letras, números o guiones");
      }
      changes.slug = input.slug;
    }
    for (const field of ["booking_enabled", "teleconsulta_enabled", "whatsapp_reminders_enabled"]) {
      if (!Object.hasOwn(input, field)) continue;
      if (typeof input[field] !== "boolean") {
        throw new AccessError(400, "Valor inválido: " + field);
      }
      changes[field] = input[field];
    }
    if (Object.hasOwn(input, "schedule_settings")) {
      const schedule = input.schedule_settings;
      if (!schedule || typeof schedule !== "object" || Array.isArray(schedule)) {
        throw new AccessError(400, "Configuración de horario inválida");
      }
      const value = schedule as Record<string, unknown>;
      const duration = Number(value.duration);
      if (!Number.isInteger(duration) || duration < 10 || duration > 120) {
        throw new AccessError(400, "La duración debe ser de 10 a 120 minutos");
      }
      const days = value.days;
      if (!days || typeof days !== "object" || Array.isArray(days)) {
        throw new AccessError(400, "Los días de atención son obligatorios");
      }
      for (const [key, rawDay] of Object.entries(days)) {
        if (!/^[0-6]$/.test(key) || !rawDay || typeof rawDay !== "object") {
          throw new AccessError(400, "Día de atención inválido");
        }
        const day = rawDay as Record<string, unknown>;
        if (typeof day.active !== "boolean" ||
            typeof day.start !== "string" || !/^\d\d:\d\d$/.test(day.start) ||
            typeof day.end !== "string" || !/^\d\d:\d\d$/.test(day.end) ||
            day.start >= day.end) {
          throw new AccessError(400, "Horario inválido");
        }
      }
      changes.schedule_settings = JSON.stringify(schedule);
    }

    let newClinicName: string | null = null;
    if (Object.hasOwn(input, "clinic_name")) {
      requireRole(actor, ["admin"]);
      newClinicName = requireText(input.clinic_name, "Nombre del consultorio", 160);
    }
    if (Object.keys(changes).length === 0 && !newClinicName) {
      throw new AccessError(400, "Sin campos para actualizar");
    }

    const profile = await transaction(async client => {
      if (newClinicName) {
        await client.query(
          "UPDATE public.clinics SET name=$2,updated_at=now() WHERE id=$1",
          [actor.clinicId, newClinicName],
        );
      }
      if (Object.keys(changes).length > 0) {
        const values: unknown[] = [actor.clinicId, actor.userId];
        const assignments = Object.keys(changes).map(field => {
          values.push(changes[field]);
          return field + "=$" + values.length +
            (field === "schedule_settings" ? "::jsonb" : "");
        });
        const enforceBooking = changes.booking_enabled === true;
        values.push(enforceBooking, changes.slug ?? null);
        const response = await client.query(
          "UPDATE public.doctor_profiles SET " + assignments.join(",") +
          ",updated_at=now() WHERE clinic_id=$1 AND user_id=$2 AND " +
          "(NOT $" + (values.length - 1) + "::boolean OR slug IS NOT NULL OR $" +
          values.length + "::text IS NOT NULL) RETURNING id",
          values,
        );
        if (!response.rowCount) {
          throw new AccessError(409, "No puedes publicar sin un enlace configurado");
        }
      }
      const { rows } = await client.query(queryProfile, [actor.clinicId, actor.userId]);
      if (!rows[0]) throw new AccessError(404, "Perfil médico no encontrado");
      return rows[0];
    });

    return NextResponse.json({ data: profile }, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) { return apiError(error); }
}
