import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { transaction } from "@/lib/autonomous/db";
import { apiError } from "@/lib/autonomous/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type WebhookEvent = {
  id?: string; app_id?: string; app_user_id?: string; type?: string;
  environment?: string; event_timestamp_ms?: number;
  expiration_at_ms?: number | null; entitlement_ids?: string[] | null;
  entitlement_id?: string | null; product_id?: string | null;
};

function constantTime(a: string, b: string) {
  const left = Buffer.from(a), right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

function verifyHmac(raw: string, header: string, secret: string) {
  const params = Object.fromEntries(header.split(",").map(s => s.trim().split("=", 2)));
  if (!/^\d{9,13}$/.test(params.t ?? "") ||
      !/^[0-9a-f]{64}$/i.test(params.v1 ?? "") ||
      Math.abs(Date.now() / 1000 - Number(params.t)) > 300) return false;
  const calculated = createHmac("sha256", secret).update(params.t + "." + raw).digest("hex");
  return constantTime(calculated, params.v1.toLowerCase());
}

const activeEvents = new Set([
  "INITIAL_PURCHASE", "RENEWAL", "PRODUCT_CHANGE", "UNCANCELLATION",
  "SUBSCRIPTION_EXTENDED", "TEMPORARY_ENTITLEMENT_GRANT",
]);

export async function POST(request: Request) {
  // Fails closed until configured. Production also requires signed payloads.
  const token = process.env.NERVE_REVENUECAT_WEBHOOK_TOKEN;
  const hmacSecret = process.env.NERVE_REVENUECAT_HMAC_SECRET;
  if (!token || token.length < 32 ||
      (process.env.NODE_ENV === "production" && !hmacSecret)) {
    return NextResponse.json({ error: "Integración no configurada" }, { status: 503 });
  }
  if (!constantTime(request.headers.get("authorization") ?? "", "Bearer " + token)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const raw = await request.text();
  if (Buffer.byteLength(raw, "utf8") > 65536) {
    return NextResponse.json({ error: "Solicitud demasiado grande" }, { status: 413 });
  }
  if (hmacSecret && !verifyHmac(raw, request.headers.get("x-revenuecat-webhook-signature") ?? "", hmacSecret)) {
    return NextResponse.json({ error: "Firma no válida" }, { status: 401 });
  }

  let event: WebhookEvent;
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object" || !("event" in value)) throw Error("Invalid");
    event = (value as {event: WebhookEvent}).event;
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }
  if (!event || typeof event.id !== "string" || !event.id || event.id.length > 255 ||
      typeof event.app_user_id !== "string" || !event.app_user_id || event.app_user_id.length > 255 ||
      typeof event.type !== "string" || event.type.length > 100 ||
      !Number.isSafeInteger(event.event_timestamp_ms) ||
      (event.event_timestamp_ms ?? 0) <= 0 ||
      !["SANDBOX", "PRODUCTION"].includes(event.environment ?? "")) {
    return NextResponse.json({ error: "Evento incompleto" }, { status: 400 });
  }

  if (process.env.NODE_ENV === "production" && event.environment !== "PRODUCTION") {
    return NextResponse.json({ received: true, ignored: "sandbox" });
  }
  const appIds = (process.env.NERVE_REVENUECAT_APP_IDS ?? "").split(",").map(s => s.trim()).filter(Boolean);
  if (process.env.NODE_ENV === "production" && appIds.length === 0) {
    return NextResponse.json({ error: "Aplicaciones permitidas no configuradas" }, { status: 503 });
  }
  if (appIds.length && !appIds.includes(event.app_id ?? "")) {
    return NextResponse.json({ received: true, ignored: "app_id" });
  }

  // RevenueCat occasionally includes only entitlement_id on a lifecycle
  // event. Known product IDs are a safe fallback after signature verification.
  const productEntitlement: Record<string, "nerve_solo" | "nerve_clinic"> = {
    "nerve_professional_web_monthly": "nerve_solo",
    "nerve_professional_web_annual": "nerve_solo",
    "nerve_clinic_web_monthly": "nerve_clinic",
    "nerve_clinic_web_annual": "nerve_clinic",
    "com.nervehealth.app.professional.monthly": "nerve_solo",
    "com.nervehealth.app.professional.annual": "nerve_solo",
    "com.nervehealth.app.clinic.monthly": "nerve_clinic",
    "com.nervehealth.app.clinic.annual": "nerve_clinic",
    "nerve_solo_test_monthly": "nerve_solo",
    "nerve_solo_test_annual": "nerve_solo",
    "nerve_clinic_test_monthly": "nerve_clinic",
    "nerve_clinic_test_annual": "nerve_clinic",
  };
  const entitlements = [
    ...(Array.isArray(event.entitlement_ids) ? event.entitlement_ids : []),
    event.entitlement_id,
    event.product_id ? productEntitlement[event.product_id] : null,
  ];
  const entitlement = entitlements.includes("nerve_clinic") ? "nerve_clinic"
    : entitlements.includes("nerve_solo") ? "nerve_solo" : null;
  const isActivation = activeEvents.has(event.type);
  const actionable = isActivation || event.type === "EXPIRATION";
  const expiry = typeof event.expiration_at_ms === "number" && Number.isSafeInteger(event.expiration_at_ms)
    ? new Date(event.expiration_at_ms) : null;
  const status = isActivation && expiry && expiry.getTime() > Date.now() ? "active" : "expired";
  const tier = entitlement === "nerve_clinic" ? "pro" : "solo";

  try {
    const data = await transaction(async (db) => {
      const membership = await db.query<{clinic_id: string}>(
        "SELECT clinic_id FROM public.users WHERE id=$1 AND role='admin' AND active",
        [event.app_user_id],
      );
      const clinicId = membership.rows[0]?.clinic_id ?? null;
      const inserted = await db.query(
        "INSERT INTO nerve.revenuecat_events" +
        "(event_id,app_user_id,clinic_id,app_id,environment,event_type,event_timestamp_ms)" +
        " VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(event_id) DO NOTHING RETURNING event_id",
        [event.id,event.app_user_id,clinicId,event.app_id ?? null,
          event.environment,event.type,event.event_timestamp_ms],
      );
      if (!inserted.rowCount) return { received: true, duplicate: true };
      if (!clinicId || !entitlement || !actionable) return { received: true, processed: false };

      const latest = await db.query(
        "INSERT INTO nerve.revenuecat_clinic_state " +
        "(clinic_id,app_user_id,entitlement_key,subscription_status,period_end,last_event_timestamp_ms,last_event_id) " +
        "VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(clinic_id) DO UPDATE SET " +
        "app_user_id=EXCLUDED.app_user_id, entitlement_key=EXCLUDED.entitlement_key, " +
        "subscription_status=EXCLUDED.subscription_status, period_end=EXCLUDED.period_end, " +
        "last_event_timestamp_ms=EXCLUDED.last_event_timestamp_ms, last_event_id=EXCLUDED.last_event_id, " +
        "updated_at=now() WHERE nerve.revenuecat_clinic_state.last_event_timestamp_ms < EXCLUDED.last_event_timestamp_ms " +
        "RETURNING clinic_id",
        [clinicId,event.app_user_id,entitlement,status,expiry?.toISOString() ?? null,
          event.event_timestamp_ms,event.id],
      );
      if (latest.rowCount) {
        await db.query(
          "UPDATE public.clinics SET subscription_status=$2, subscription_tier=$3, " +
          "current_period_end=$4, updated_at=now() WHERE id=$1",
          [clinicId,status,tier,expiry?.toISOString() ?? null],
        );
      }
      return { received: true, processed: Boolean(latest.rowCount) };
    });
    return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return apiError(error); }
}
