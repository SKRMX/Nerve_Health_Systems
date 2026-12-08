import { NextResponse } from "next/server";
import { auth } from "@/lib/autonomous/auth";
import { getPool, transaction } from "@/lib/autonomous/db";
import { AccessError, apiError } from "@/lib/autonomous/session";

export const runtime="nodejs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer"};

async function sessionIdentity(request:Request){
 const session=await auth.api.getSession({headers:request.headers});
 if(!session?.user?.id||!session.user.email)
  throw new AccessError(401,"Inicia sesión para solicitar la eliminación");
 return {userId:session.user.id,email:session.user.email.trim().toLowerCase()};
}
type RequestRow={id:string;status:string;requested_at:Date};
export async function GET(request:Request){
 try{
  const {userId}=await sessionIdentity(request);
  const {rows}=await getPool().query<RequestRow>(
   "SELECT id,status,requested_at FROM nerve.account_deletion_requests "+
   "WHERE user_id=$1 ORDER BY requested_at DESC LIMIT 1",[userId],
  );
  return NextResponse.json({data:rows[0]||null},{headers});
 }catch(error){return apiError(error);}
}
export async function POST(request:Request){
 try{
  const {userId,email}=await sessionIdentity(request);
  // Medical records must not be destroyed by an unattended request:
  // identity, entitlement, clinical retention and account ownership require review.
  const record=await transaction(async client=>{
   await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))",[userId]);
   const existing=await client.query<RequestRow>(
    "SELECT id,status,requested_at FROM nerve.account_deletion_requests "+
    "WHERE user_id=$1 AND status='pending' FOR UPDATE",[userId],
   );
   if(existing.rows[0])return existing.rows[0];
   const {rows}=await client.query<RequestRow>(
    "INSERT INTO nerve.account_deletion_requests(user_id,clinic_id,account_email) "+
    "VALUES($1,(SELECT clinic_id FROM public.users WHERE id=$1),$2) "+
    "RETURNING id,status,requested_at",[userId,email],
   );
   return rows[0];
  });
  return NextResponse.json({
   data:{request_id:record.id,status:record.status,requested_at:record.requested_at},
   notice:"Tu solicitud quedó registrada. Soporte revisará tu identidad y las obligaciones de conservación de expedientes; la cuenta y sus datos no se eliminan automáticamente.",
  },{status:202,headers});
 }catch(error){return apiError(error);}
}
