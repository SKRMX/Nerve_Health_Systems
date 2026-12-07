import { NextResponse } from "next/server";
import { getPool } from "@/lib/autonomous/db";
import { getVerifiedPlan } from "@/lib/autonomous/plans";
import { AccessError, apiError } from "@/lib/autonomous/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Params = { params: Promise<{ slug: string }> };

export async function GET(_request: Request, { params }: Params) {
  try {
    const slug = (await params).slug;
    if (!/^[a-z0-9-]{3,100}$/.test(slug)) throw new AccessError(404,"Perfil no encontrado");
    // Explicit allowlist: never expose bank account, payment tokens, email of staff,
    // credential, unpublished appointment or patient data to the public.
    const result = await getPool().query(
      "SELECT d.user_id,d.slug,d.full_name,d.specialty,d.bio,d.profile_photo_url," +
      "d.gallery_images,d.social_links,d.schedule_settings,d.clinic_address,d.clinic_city," +
      "d.clinic_state,d.timezone,d.teleconsulta_enabled,d.teleconsulta_price,d.clinic_id," +
      "d.currency,d.country_code,c.name AS clinic_name " +
      "FROM public.doctor_profiles d JOIN public.clinics c ON c.id=d.clinic_id " +
      "JOIN public.users u ON u.id=d.user_id WHERE d.slug=$1 AND d.booking_enabled=true " +
      "AND u.active=true",
      [slug],
    );
    if (!result.rowCount) throw new AccessError(404,"Perfil no encontrado");
    if((await getVerifiedPlan(result.rows[0].clinic_id))==="free")
      throw new AccessError(404,"Perfil no disponible");
    const {clinic_id: _internalClinicId, ...publicDoctor}=result.rows[0];
    void _internalClinicId;
    return NextResponse.json({ doctor: {...publicDoctor,payment_required:false,payment_mode:"ninguno"} }, {
      headers: { "Cache-Control": "public, max-age=30" },
    });
  } catch(error) { return apiError(error); }
}
