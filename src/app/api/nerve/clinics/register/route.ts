import { NextResponse } from "next/server";
import { auth } from "@/lib/autonomous/auth";
import { transaction } from "@/lib/autonomous/db";
import { AccessError, apiError, requireText } from "@/lib/autonomous/session";

export const runtime = "nodejs";
export async function POST(request: Request) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user?.id || !session.user.email) {
      throw new AccessError(401, "Inicia sesión con Google o Apple primero");
    }
    const body = await request.json();
    const clinicName = requireText(body.clinic_name, "Nombre de la clínica", 160);
    const name = requireText(body.full_name || session.user.name, "Nombre", 160);
    const parts = name.split(/\s+/);
    const firstName = parts.shift() || name;
    const lastName = parts.join(" ") || "-";
    const specialty = typeof body.specialty === "string" ? body.specialty.trim().slice(0, 160) : "";
    const license = typeof body.license_number === "string" ? body.license_number.trim().slice(0, 80) : "";
    const result = await transaction(async (client) => {
      await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [session.user.id]);
      const exists = await client.query("SELECT id FROM public.users WHERE id=$1", [session.user.id]);
      if (exists.rows.length) throw new AccessError(409, "Ya tienes una clínica asignada");
      const clinics = await client.query<{ id: string }>(
        "INSERT INTO public.clinics (name, subscription_tier, subscription_status) " +
        "VALUES ($1, 'solo', 'inactive') RETURNING id", [clinicName],
      );
      const clinicId = clinics.rows[0].id;
      await client.query(
        "INSERT INTO public.users (id,clinic_id,role,first_name,last_name,email,phone) " +
        "VALUES ($1,$2,'admin',$3,$4,$5,$6)",
        [session.user.id, clinicId, firstName, lastName, session.user.email,
          typeof body.phone === "string" ? body.phone.slice(0, 35) : null],
      );
      const profile = await client.query<{ id: string }>(
        "INSERT INTO public.doctor_profiles " +
        "(clinic_id,user_id,full_name,specialty,license_number,clinic_email,clinic_phone) " +
        "VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id",
        [clinicId, session.user.id, name, specialty, license, session.user.email,
          typeof body.phone === "string" ? body.phone.slice(0, 35) : null],
      );
      return { clinicId, profileId: profile.rows[0].id };
    });
    return NextResponse.json(result, { status: 201 });
  } catch (error) { return apiError(error); }
}
