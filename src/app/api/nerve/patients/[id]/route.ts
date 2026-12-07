import { NextResponse } from "next/server";
import { getPool } from "@/lib/autonomous/db";
import { getIdentity, requireRole, parseUuid, AccessError, apiError, requireText } from "@/lib/autonomous/session";

export const runtime = "nodejs";
type Params = { params: Promise<{ id: string }> };
export async function GET(request: Request, { params }: Params) {
  try {
    const actor = await getIdentity(request); requireRole(actor, ["admin","doctor","receptionist"]);
    const id = parseUuid((await params).id, "Paciente");
    const result = await getPool().query(
      "SELECT id,clinic_id,first_name,last_name,email,phone,birth_date,created_at " +
      "FROM public.patients WHERE id=$1 AND clinic_id=$2", [id,actor.clinicId],
    );
    if (!result.rowCount) throw new AccessError(404,"Paciente no encontrado");
    return NextResponse.json({data:result.rows[0]},{headers:{"Cache-Control":"no-store"}});
  } catch(error) { return apiError(error); }
}
export async function PATCH(request: Request, { params }: Params) {
  try {
    const actor = await getIdentity(request); requireRole(actor, ["admin","doctor","receptionist"]);
    const id = parseUuid((await params).id, "Paciente");
    const body = await request.json();
    const updates: string[] = [];
    const values: unknown[] = [id,actor.clinicId];
    const allowed = ["first_name","last_name","email","phone","birth_date"] as const;
    for (const field of allowed) if (Object.hasOwn(body,field)) {
      let value=body[field];
      if (field==="first_name" || field==="last_name") value=requireText(value,field,150);
      else if (value!==null && typeof value!=="string") throw new AccessError(400,"Valor inválido: "+field);
      if (typeof value==="string" && value.length>240) throw new AccessError(400,"Valor demasiado largo");
      if (field==="birth_date" && value && !/^\d{4}-\d{2}-\d{2}$/.test(String(value))) throw new AccessError(400,"Fecha inválida");
      values.push(value||null); updates.push(field+"=$"+values.length);
    }
    if(!updates.length) throw new AccessError(400,"No hay campos para actualizar");
    const result=await getPool().query(
      "UPDATE public.patients SET "+updates.join(",")+",updated_at=now() WHERE id=$1 AND clinic_id=$2 " +
      "RETURNING id,clinic_id,first_name,last_name,email,phone,birth_date,created_at",values,
    );
    if(!result.rowCount) throw new AccessError(404,"Paciente no encontrado");
    return NextResponse.json({data:result.rows[0]});
  } catch(error) { return apiError(error); }
}
export async function DELETE(request: Request, { params }: Params) {
  try {
    const actor=await getIdentity(request); requireRole(actor, ["admin","doctor"]);
    const id=parseUuid((await params).id,"Paciente");
    const result=await getPool().query(
      "DELETE FROM public.patients WHERE id=$1 AND clinic_id=$2 RETURNING id",[id,actor.clinicId],
    );
    if(!result.rowCount) throw new AccessError(404,"Paciente no encontrado");
    return NextResponse.json({deleted:true});
  } catch(error) { return apiError(error); }
}
