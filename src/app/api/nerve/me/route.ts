import { NextResponse } from "next/server";
import { auth } from "@/lib/autonomous/auth";
import { getPool } from "@/lib/autonomous/db";
import { apiError } from "@/lib/autonomous/session";
import { getVerifiedPlan, planPublicData } from "@/lib/autonomous/plans";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    const result = await getPool().query(
      "SELECT u.*, c.name AS clinic_name, c.subscription_tier, c.subscription_status, c.current_period_end " +
      "FROM public.users u JOIN public.clinics c ON c.id = u.clinic_id WHERE u.id = $1",
      [session.user.id],
    );
    const profile = result.rows[0];
    if (!profile) {
      return NextResponse.json({
        user: { id: session.user.id, email: session.user.email, name: session.user.name },
        onboarding_required: true, profile: null, clinic: null,
      }, { headers: { "Cache-Control": "no-store" } });
    }
    if (!profile.active) return NextResponse.json({ error: "Cuenta desactivada" }, { status: 403 });
    const clinic = { id: profile.clinic_id, name: profile.clinic_name,
      subscription_tier: profile.subscription_tier,
      subscription_status: profile.subscription_status, current_period_end: profile.current_period_end };
    const verifiedPlan=await getVerifiedPlan(profile.clinic_id);
    if ((profile.role==="doctor" || profile.role==="receptionist") && verifiedPlan!=="clinic") {
      return NextResponse.json({error:"El acceso del equipo requiere un plan Clínica vigente"},
        {status:403,headers:{"Cache-Control":"no-store"}});
    }
    const { clinic_name: _omit, ...cleanProfile } = profile;
    void _omit;
    const plan = planPublicData(verifiedPlan);
    return NextResponse.json({ user: session.user, profile: cleanProfile, clinic, plan,
      onboarding_required: false }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return apiError(error); }
}
