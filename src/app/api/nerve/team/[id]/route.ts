import { NextResponse } from "next/server";
import { transaction } from "@/lib/autonomous/db";
import { getIdentity, requireRole, requireText, AccessError, apiError } from "@/lib/autonomous/session";
import { requirePlanFeature, planLimits } from "@/lib/autonomous/plans";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };

// An administrator may activate/deactivate existing staff; onboarding
// invitations remain separate and must verify the invited identity.
export async function PATCH(request: Request, { params }: Params) {
  try {
    const actor = await getIdentity(request);
    requireRole(actor, ["admin"]);
    const plan = await requirePlanFeature(actor, "team.view");
    const targetId = requireText((await params).id, "Colaborador", 255);
    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        Object.keys(body).some(k => k !== "active") ||
        typeof (body as { active?: unknown }).active !== "boolean") {
      throw new AccessError(400, "Solo se permite cambiar el estado activo");
    }
    const active = (body as { active: boolean }).active;
    if (targetId === actor.userId) {
      throw new AccessError(403, "No puedes desactivar tu propia cuenta administrativa");
    }

    const changed = await transaction(async client => {
      // Serialize seat changes within a clinic; concurrent requests
      // cannot activate more doctors than the verified plan allows.
      await client.query("SELECT id FROM public.clinics WHERE id=$1 FOR UPDATE", [actor.clinicId]);
      const member = await client.query<{id:string;role:string;active:boolean}>(
        "SELECT id,role,active FROM public.users WHERE id=$1 AND clinic_id=$2 FOR UPDATE",
        [targetId, actor.clinicId],
      );
      const target = member.rows[0];
      if (!target) throw new AccessError(404, "Colaborador no encontrado");
      if (!["doctor","receptionist"].includes(target.role)) {
        throw new AccessError(403, "No puedes modificar cuentas administrativas");
      }
      if (target.role === "doctor" && active && !target.active) {
        const count = await client.query<{total:number}>(
          "SELECT count(*)::int AS total FROM public.users " +
          "WHERE clinic_id=$1 AND role IN('admin','doctor') AND active",
          [actor.clinicId],
        );
        if (count.rows[0].total >= planLimits[plan].maxDoctors) {
          throw new AccessError(409, "Se alcanzó el límite de médicos activos del plan");
        }
      }
      const result = await client.query(
        "UPDATE public.users SET active=$3,updated_at=now() " +
        "WHERE id=$1 AND clinic_id=$2 RETURNING id,first_name,last_name,email,role,active",
        [targetId,actor.clinicId,active],
      );
      await client.query(
        "INSERT INTO nerve.audit_log(clinic_id,actor_id,action,target_type,target_id) " +
        "VALUES($1,$2,$3,'user',$4)",
        [actor.clinicId,actor.userId,active?"team.activate":"team.deactivate",targetId],
      );
      return result.rows[0];
    });
    return NextResponse.json({data:changed}, {headers:{"Cache-Control":"private, no-store"}});
  } catch (error) { return apiError(error); }
}
