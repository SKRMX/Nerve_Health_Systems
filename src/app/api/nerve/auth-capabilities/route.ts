import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Public configuration readiness only; never return identifiers or secrets.
// A valid native Apple bundle ID does not imply web OAuth is configured.
export async function GET() {
  return NextResponse.json({
    google: Boolean(process.env.NERVE_GOOGLE_CLIENT_ID &&
      process.env.NERVE_GOOGLE_CLIENT_SECRET),
    apple: Boolean(process.env.NERVE_APPLE_CLIENT_ID &&
      process.env.NERVE_APPLE_TEAM_ID &&
      process.env.NERVE_APPLE_KEY_ID &&
      process.env.NERVE_APPLE_PRIVATE_KEY),
  }, { headers: { "Cache-Control": "no-store" } });
}
