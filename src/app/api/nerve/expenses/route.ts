import { NextResponse } from "next/server";
import { requirePlanFeature } from "@/lib/autonomous/plans";
import { getPool,transaction } from "@/lib/autonomous/db";
import { getIdentity,requireRole,requireText,AccessError,apiError } from "@/lib/autonomous/session";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(request:Request){
 try{
  const actor=await getIdentity(request);requireRole(actor,["admin"]);
  await requirePlanFeature(actor,"finance.advanced");
  const {rows}=await getPool().query(
   "SELECT id,concept,category,amount::double precision AS amount,expense_date,created_at FROM public.clinic_expenses " +
   "WHERE clinic_id=$1 ORDER BY expense_date DESC LIMIT 1000",[actor.clinicId],
  );
  return NextResponse.json({data:rows},{headers:{"Cache-Control":"private, no-store"}});
 }catch(error){return apiError(error);}
}
export async function POST(request:Request){
 try{
  const actor=await getIdentity(request);requireRole(actor,["admin"]);
  await requirePlanFeature(actor,"finance.advanced");
  const body=await request.json();
  const concept=requireText(body.concept,"Concepto",200);
  const category=requireText(body.category,"Categoría",80);
  const amount=Number(body.amount);
  if(!Number.isFinite(amount)||amount<0||amount>1000000000)
   throw new AccessError(400,"Monto inválido");
  const date=body.expense_date||new Date().toISOString().slice(0,10);
  if(typeof date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(date))
   throw new AccessError(400,"Fecha inválida");
  const row=await transaction(async client=>{
   const r=await client.query(
    "INSERT INTO public.clinic_expenses(clinic_id,concept,category,amount,expense_date) " +
    "VALUES($1,$2,$3,$4,$5) RETURNING id,concept,category,amount::double precision AS amount,expense_date,created_at",
    [actor.clinicId,concept,category,amount,date],
   );
   await client.query(
     "INSERT INTO nerve.audit_log(clinic_id,actor_id,action,target_type,target_id) " +
     "VALUES($1,$2,'expense.create','clinic_expense',$3)",
     [actor.clinicId,actor.userId,r.rows[0].id],
   );
   return r.rows[0];
  });
  return NextResponse.json({data:row},{status:201});
 }catch(error){return apiError(error);}
}
