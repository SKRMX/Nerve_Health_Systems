import { NextResponse } from "next/server";
import { requirePlanFeature } from "@/lib/autonomous/plans";
import { transaction } from "@/lib/autonomous/db";
import {
  getIdentity, requireRole, parseUuid, requireText, AccessError, apiError,
} from "@/lib/autonomous/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };
type Field = "name" | "sku" | "stock" | "purchase_price" | "sale_price" | "min_stock_alert";

const returnFields =
  "id,clinic_id,name,sku,stock," +
  "purchase_price::double precision AS purchase_price," +
  "sale_price::double precision AS sale_price,min_stock_alert,created_at";

function validateUpdate(data: unknown): Partial<Record<Field, string | number | null>> {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new AccessError(400, "Datos de inventario inválidos");
  }
  const payload = data as Record<string, unknown>;
  const changes: Partial<Record<Field, string | number | null>> = {};
  const allowed: Field[] = [
    "name", "sku", "stock", "purchase_price", "sale_price", "min_stock_alert",
  ];
  for (const key of Object.keys(payload)) {
    if (!allowed.includes(key as Field)) {
      throw new AccessError(400, "Campo de inventario no permitido");
    }
    const value = payload[key];
    if (key === "name") {
      changes.name = requireText(value, "Nombre de producto", 200);
    } else if (key === "sku") {
      if (value !== null && (typeof value !== "string" || value.length > 100)) {
        throw new AccessError(400, "SKU inválido");
      }
      changes.sku = value === null ? null : (value as string).trim();
    } else if (key === "stock" || key === "min_stock_alert") {
      if (typeof value !== "number" || !Number.isSafeInteger(value) ||
          value < 0 || value > 10_000_000) {
        throw new AccessError(400, "La existencia debe ser un entero positivo");
      }
      changes[key] = value;
    } else if (key === "purchase_price" || key === "sale_price") {
      if (typeof value !== "number" || !Number.isFinite(value) ||
          value < 0 || value > 10_000_000 ||
          Math.abs(value * 100 - Math.round(value * 100)) > 1e-7) {
        throw new AccessError(400, "El precio debe tener máximo dos decimales");
      }
      changes[key] = value;
    }
  }
  if (Object.keys(changes).length === 0) {
    throw new AccessError(400, "No hay campos para actualizar");
  }
  return changes;
}

export async function PATCH(request: Request, { params }: Params) {
  try {
    const actor = await getIdentity(request);
    requireRole(actor, ["admin", "doctor"]);
    await requirePlanFeature(actor, "inventory.write");
    const id = parseUuid((await params).id, "Insumo");
    const changes = validateUpdate(await request.json());
    const fields = Object.keys(changes) as Field[];
    const updates = fields.map((name, i) => name + "=$" + (i + 3)).join(",");
    const values = fields.map(name => changes[name]);
    const updated = await transaction(async db => {
      const result = await db.query(
        "UPDATE public.inventory_items SET " + updates +
        " WHERE clinic_id=$1 AND id=$2 RETURNING " + returnFields,
        [actor.clinicId, id, ...values],
      );
      if (!result.rowCount) throw new AccessError(404, "Insumo no encontrado");
      await db.query(
        "INSERT INTO nerve.audit_log(clinic_id,actor_id,action,target_type,target_id) " +
        "VALUES($1,$2,'inventory.update','inventory_item',$3)",
        [actor.clinicId, actor.userId, id],
      );
      return result.rows[0];
    });
    return NextResponse.json({ data: updated }, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) { return apiError(error); }
}

export async function DELETE(request: Request, { params }: Params) {
  try {
    const actor = await getIdentity(request);
    requireRole(actor, ["admin", "doctor"]);
    await requirePlanFeature(actor, "inventory.write");
    const id = parseUuid((await params).id, "Insumo");
    await transaction(async db => {
      const result = await db.query(
        "DELETE FROM public.inventory_items WHERE clinic_id=$1 AND id=$2 RETURNING id",
        [actor.clinicId, id],
      );
      if (!result.rowCount) throw new AccessError(404, "Insumo no encontrado");
      await db.query(
        "INSERT INTO nerve.audit_log(clinic_id,actor_id,action,target_type,target_id) " +
        "VALUES($1,$2,'inventory.delete','inventory_item',$3)",
        [actor.clinicId, actor.userId, id],
      );
    });
    return NextResponse.json({ success: true }, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) { return apiError(error); }
}
