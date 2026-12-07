import { NextResponse } from "next/server";
import { apiError, getIdentity } from "@/lib/autonomous/session";
import { getVerifiedPlan, planPublicData } from "@/lib/autonomous/plans";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  try {
    const actor = await getIdentity(request);
    return NextResponse.json({
      data: planPublicData(await getVerifiedPlan(actor.clinicId)),
      role: actor.role,
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) { return apiError(error); }
}
