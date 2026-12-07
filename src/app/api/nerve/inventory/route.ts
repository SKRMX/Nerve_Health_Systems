import { NextResponse } from "next/server";
import { requirePlanFeature } from "@/lib/autonomous/plans";
import { getPool, transaction } from "@/lib/autonomous/db";
import { getIdentity, requireRole, requireText, AccessError, apiError } from "@/lib/autonomous/session";

export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(request:Request){
 try{
  const actor=await getIdentity(request);requireRole(actor,["admin","doctor","receptionist"]);
  await requirePlanFeature(actor,"inventory.read");
  const {rows}=await getPool().query(
    "SELECT id,clinic_id,name,sku,stock,purchase_price::double precision AS purchase_price,sale_price::double precision AS sale_price,min_stock_alert,created_at " +
    "FROM public.inventory_items WHERE clinic_id=$1 ORDER BY name LIMIT 1000",[actor.clinicId],
  );
  return NextResponse.json({data:rows},{headers:{"Cache-Control":"private, no-store"}});
 }catch(error){return apiError(error);}
}
export async function POST(request:Request){
 try{
  const actor=await getIdentity(request);requireRole(actor,["admin","doctor"]);
  await requirePlanFeature(actor,"inventory.write");
  const body=await request.json();
  const name=requireText(body.name,"Nombre de producto",200);
  const sku=typeof body.sku==="string"?body.sku.slice(0,100):null;
  const stock=Number(body.stock??0),buy=Number(body.purchase_price??0),
    sell=Number(body.sale_price??0),min=Number(body.min_stock_alert??5);
  if(!Number.isInteger(stock)||stock<0||!Number.isInteger(min)||min<0||
     !Number.isFinite(buy)||buy<0||!Number.isFinite(sell)||sell<0) {
    throw new AccessError(400,"Existencia, precios o stock mínimo inválidos");
  }
  const row=await transaction(async client=>{
    const result=await client.query(
      "INSERT INTO public.inventory_items" +
      "(clinic_id,name,sku,stock,purchase_price,sale_price,min_stock_alert) " +
      "VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id,clinic_id,name,sku,stock,purchase_price::double precision AS purchase_price,sale_price::double precision AS sale_price,min_stock_alert,created_at",
      [actor.clinicId,name,sku,stock,buy,sell,min],
    );
    await client.query(
      "INSERT INTO nerve.audit_log(clinic_id,actor_id,action,target_type,target_id) " +
      "VALUES($1,$2,'inventory.create','inventory_item',$3)",
      [actor.clinicId,actor.userId,result.rows[0].id],
    );
    return result.rows[0];
  });
  return NextResponse.json({data:row},{status:201});
 }catch(error){return apiError(error);}
}
