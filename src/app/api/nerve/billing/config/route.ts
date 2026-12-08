import { NextResponse } from "next/server";
import { apiError, getIdentity, requireRole } from "@/lib/autonomous/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function billingReady(env: NodeJS.ProcessEnv): boolean {
  const webAppId = env.NERVE_REVENUECAT_WEB_APP_ID ?? "";
  const allowedApps = (env.NERVE_REVENUECAT_APP_IDS ?? "").split(",").map(id => id.trim());
  const publicKey = env.NERVE_REVENUECAT_WEB_PUBLIC_KEY ?? "";
  return env.NERVE_WEB_BILLING_ENABLED === "true" &&
    env.NERVE_WEB_CONFIG_VERIFIED === "true" &&
    /^rcb_[A-Za-z0-9_-]{12,}$/.test(publicKey) &&
    (env.NERVE_REVENUECAT_WEBHOOK_TOKEN?.length ?? 0) >= 32 &&
    (env.NERVE_REVENUECAT_HMAC_SECRET?.length ?? 0) >= 32 &&
    webAppId.startsWith("app") &&
    allowedApps.includes(webAppId);
}

export async function GET(request: Request) {
  try {
    const actor = await getIdentity(request);
    requireRole(actor, ["admin"]);
    const enabled = billingReady(process.env);
    return NextResponse.json({
      enabled,
      publicKey: enabled ? process.env.NERVE_REVENUECAT_WEB_PUBLIC_KEY : null,
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiError(error);
  }
}
