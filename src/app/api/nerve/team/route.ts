import { NextResponse } from "next/server";
import { requirePlanFeature } from "@/lib/autonomous/plans";
import { getPool } from "@/lib/autonomous/db";
import { getIdentity, requireRole, apiError } from "@/lib/autonomous/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Only tenant-scoped collaborators, no credential hashes or secrets.
export async function GET(request: Request) {
  try {
    const actor = await getIdentity(request);
    requireRole(actor, ["admin"]);
    await requirePlanFeature(actor, "team.view");
    const { rows } = await getPool().query(
      "SELECT id,clinic_id,first_name,last_name,email,role,active " +
      "FROM public.users WHERE clinic_id=$1 ORDER BY created_at ASC LIMIT 150",
      [actor.clinicId],
    );
    return NextResponse.json({ data: rows }, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) { return apiError(error); }
}
