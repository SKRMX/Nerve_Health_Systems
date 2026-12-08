"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

export default function AcceptClinicInvitation(){
 const [token,setToken]=useState("");
 const [sessionEmail,setSessionEmail]=useState("");
 const [checking,setChecking]=useState(true);
 const [saving,setSaving]=useState(false);
 const [error,setError]=useState("");
 const [success,setSuccess]=useState("");
 useEffect(()=>{
  const value=new URLSearchParams(window.location.search).get("token")||"";
  if(/^[A-Za-z0-9_-]{43}$/.test(value)){
   void Promise.resolve().then(()=>setToken(value));
   // Opaque invite is never retained in the visible URL after this page loads.
   window.history.replaceState(null,"","/autonomous-invite");
  }else{
   void Promise.resolve().then(()=>setError("Este enlace de invitación es inválido o está incompleto."));
  }
  fetch("/api/nerve/auth/get-session",{cache:"no-store",credentials:"include"})
   .then(r=>r.json()).then(data=>setSessionEmail(data?.user?.email||""))
   .catch(()=>setSessionEmail("")).finally(()=>setChecking(false));
 },[]);
 const accept=async()=>{
  setSaving(true);setError("");
  try {
   const r=await fetch("/api/nerve/team/invitations/accept",{
    method:"POST",credentials:"include",cache:"no-store",
    headers:{"Content-Type":"application/json"},body:JSON.stringify({token}),
   });
   const data=await r.json();
   if(!r.ok)throw new Error(data.error||"No se pudo aceptar la invitación");
   setSuccess("Ya formas parte de "+data.data.clinic_name+". Abriendo NERVE…");
   window.location.replace("/autonomous-dashboard");
  }catch(e){setError(e instanceof Error?e.message:"Error al aceptar");setSaving(false);}
 };
 const loginPath="/autonomous-login?next="+encodeURIComponent("/autonomous-invite?token="+token);
 return <main className="flex min-h-screen items-center justify-center bg-[#07121d] px-5 py-10 text-white">
  <div className="w-full max-w-lg space-y-5 rounded-3xl border border-white/10 bg-slate-900 p-8">
   <p className="text-sm font-semibold tracking-widest text-teal-300">NERVE · CLÍNICA</p>
   <h1 className="text-2xl font-bold">Incorporación a tu equipo médico</h1>
   <p className="text-sm text-slate-300">
    Para proteger los expedientes, solo puede aceptar la invitación una cuenta Google o Apple
    cuyo correo verificado coincida con el correo que invitó el administrador.
   </p>
   {checking?<p role="status">Comprobando tu sesión…</p>:
    sessionEmail?<p className="rounded-lg bg-white/5 p-3 text-sm">Sesión: {sessionEmail}</p>:
    <p className="rounded-lg bg-amber-900/20 p-3 text-sm text-amber-200">Primero inicia sesión con el correo invitado.</p>}
   {error&&<p role="alert" className="rounded-lg bg-red-950/40 p-3 text-sm text-red-200">{error}</p>}
   {success&&<p role="status" className="rounded-lg bg-teal-950/40 p-3 text-sm text-teal-200">{success}</p>}
   {token&&(sessionEmail?
    <button type="button" onClick={()=>void accept()} disabled={saving||checking}
     className="w-full rounded-xl bg-teal-600 px-5 py-3 font-semibold disabled:opacity-50">
     {saving?"Vinculando cuenta…":"Aceptar invitación y unirme"}</button>:
    <Link href={loginPath} className="block rounded-xl bg-teal-600 p-3 text-center font-semibold">
     Iniciar sesión con Google o Apple</Link>)}
   <p className="text-xs text-slate-400">
    Si tu cuenta Apple utiliza «Ocultar mi correo», pide una invitación para la dirección
    privada que aparece en tu cuenta.
   </p>
   <Link href="/autonomous-login" className="text-sm text-teal-300 underline">Volver a NERVE</Link>
  </div>
 </main>;
}
