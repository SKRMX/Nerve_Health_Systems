import "server-only";
import { NextResponse } from "next/server";
import { auth } from "./auth";
import { getPool } from "./db";

export type NerveRole = "admin" | "doctor" | "receptionist" | "superadmin";
export interface TenantIdentity {
  userId: string;
  clinicId: string;
  role: NerveRole;
  active: boolean;
  email: string;
}

export class AccessError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = "AccessError";
  }
}

export async function getIdentity(request: Request): Promise<TenantIdentity> {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session?.user?.id) throw new AccessError(401, "Inicia sesión para continuar");

  const result = await getPool().query<{
    id: string; clinic_id: string; role: NerveRole; active: boolean; email: string;
  }>(
    "SELECT id, clinic_id, role, active, email FROM public.users WHERE id = $1",
    [session.user.id],
  );
  const profile = result.rows[0];
  if (!profile || !profile.active || !profile.clinic_id) {
    throw new AccessError(403, "No tienes una membresía activa de clínica");
  }
  // The clinic owner retains the free clinical record after a plan expires,
  // but additional employee seats are only available with a verified Clinic plan.
  if (profile.role === "doctor" || profile.role === "receptionist") {
    const activeSeat = await getPool().query(
      "SELECT 1 FROM nerve.revenuecat_clinic_state " +
      "WHERE clinic_id=$1 AND entitlement_key='nerve_clinic' " +
      "AND subscription_status='active' AND period_end>now()",
      [profile.clinic_id],
    );
    if (!activeSeat.rowCount) {
      throw new AccessError(403, "El acceso del equipo requiere un plan Clínica vigente");
    }
  }
  return {
    userId: profile.id,
    clinicId: profile.clinic_id,
    role: profile.role,
    active: profile.active,
    email: profile.email,
  };
}

export function requireRole(identity: TenantIdentity, roles: NerveRole[]): void {
  if (!roles.includes(identity.role)) {
    throw new AccessError(403, "Esta acción no está autorizada para tu rol");
  }
}

export function apiError(error: unknown): NextResponse {
  if (error instanceof AccessError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if ((error as { code?: string })?.code === "23P01" ||
      (error as { code?: string })?.code === "23505") {
    return NextResponse.json(
      { error: "La operación entra en conflicto con un registro existente" },
      { status: 409 },
    );
  }
  if ((error as { code?: string })?.code === "23503") {
    return NextResponse.json(
      { error: "El registro está vinculado a otra entidad o no existe" },
      { status: 409 },
    );
  }
  // Never return database SQL, connection strings or record contents to clients.
  console.error("[NERVE autonomous API]", error instanceof Error ? error.message : "unknown");
  return NextResponse.json({ error: "Ocurrió un error interno" }, { status: 500 });
}

export function parseUuid(value: unknown, field: string): string {
  if (typeof value !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) {
    throw new AccessError(400, field + " debe ser un identificador válido");
  }
  return value;
}

export function requireText(value: unknown, field: string, max = 200): string {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max) {
    throw new AccessError(400, field + " es obligatorio (máx. " + max + " caracteres)");
  }
  return value.trim();
}
