import { NextResponse } from "next/server";
import { getPool } from "@/lib/autonomous/db";
import { getIdentity, requireRole, requireText, AccessError, apiError } from "@/lib/autonomous/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const actor = await getIdentity(request);
    requireRole(actor, ["admin", "doctor", "receptionist"]);
    const url = new URL(request.url);
    const search = (url.searchParams.get("q") || "").trim().slice(0, 120);
    const parsedLimit = Number(url.searchParams.get("limit") || 100);
    const limit = Number.isFinite(parsedLimit) ? Math.min(Math.max(parsedLimit, 1), 250) : 100;
    const { rows } = await getPool().query(
      "SELECT id,clinic_id,first_name,last_name,email,phone,birth_date,created_at " +
      "FROM public.patients WHERE clinic_id=$1 AND " +
      "($2='' OR position(lower($2) in lower(first_name || ' ' || last_name))>0 OR " +
      "position(lower($2) in lower(coalesce(email,'')))>0) ORDER BY created_at DESC LIMIT $3",
      [actor.clinicId, search, limit],
    );
    return NextResponse.json({ data: rows }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return apiError(error); }
}
export async function POST(request: Request) {
  try {
    const actor = await getIdentity(request);
    requireRole(actor, ["admin", "doctor", "receptionist"]);
    const body = await request.json();
    const first = requireText(body.first_name, "Nombre", 150);
    const last = requireText(body.last_name, "Apellidos", 150);
    const email = typeof body.email === "string" ? body.email.trim().slice(0, 240) : null;
    const phone = typeof body.phone === "string" ? body.phone.trim().slice(0, 35) : null;
    const date = body.birth_date || null;
    if (date && (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date))) {
      throw new AccessError(400, "Fecha de nacimiento inválida");
    }
    const result = await getPool().query(
      "INSERT INTO public.patients(clinic_id,first_name,last_name,email,phone,birth_date) " +
      "VALUES($1,$2,$3,$4,$5,$6) RETURNING id,clinic_id,first_name,last_name,email,phone,birth_date,created_at",
      [actor.clinicId, first, last, email, phone, date],
    );
    return NextResponse.json({ data: result.rows[0] }, { status: 201 });
  } catch (error) { return apiError(error); }
}
