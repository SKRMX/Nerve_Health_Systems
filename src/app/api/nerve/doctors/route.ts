import { NextResponse } from "next/server";
import { getPool } from "@/lib/autonomous/db";
import { getIdentity, requireRole, apiError } from "@/lib/autonomous/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Non-sensitive staff directory for scheduling, available to authorized
// receptionists even when they cannot access admin/team management.
export async function GET(request: Request) {
  try {
    const actor = await getIdentity(request);
    requireRole(actor, ["admin", "doctor", "receptionist"]);
    const { rows } = await getPool().query(
      "SELECT u.id,u.first_name,u.last_name,u.role,d.specialty " +
      "FROM public.users u LEFT JOIN public.doctor_profiles d ON " +
      "d.clinic_id=u.clinic_id AND d.user_id=u.id " +
      "WHERE u.clinic_id=$1 AND u.active=true AND u.role IN('admin','doctor') " +
      "ORDER BY u.first_name,u.last_name LIMIT 100",
      [actor.clinicId],
    );
    return NextResponse.json({data:rows}, {headers:{"Cache-Control":"private, no-store"}});
  } catch (error) { return apiError(error); }
}
