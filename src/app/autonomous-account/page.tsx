"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

type RequestStatus={id:string;status:string;requested_at:string};
export default function AccountAndPrivacy(){
 const [request,setRequest]=useState<RequestStatus|null>(null);
 const [loading,setLoading]=useState(true);
 const [confirm,setConfirm]=useState(false);
 const [sending,setSending]=useState(false);
 const [message,setMessage]=useState("");
 const [error,setError]=useState("");
 useEffect(()=>{
  const ac=new AbortController();
  fetch("/api/nerve/account/deletion-request",{credentials:"include",cache:"no-store",signal:ac.signal})
   .then(async response=>{
    if(response.status===401){window.location.replace("/autonomous-login");return null;}
    const payload=await response.json();
    if(!response.ok)throw new Error(payload.error||"No pudimos comprobar tu cuenta");
    return payload;
   }).then(payload=>{if(payload)setRequest(payload.data||null);})
   .catch(e=>{if(!ac.signal.aborted)setError(e instanceof Error?e.message:"Error de conexión");})
   .finally(()=>{if(!ac.signal.aborted)setLoading(false);});
  return()=>ac.abort();
 },[]);
 const send=async()=>{
  if(!confirm||sending)return;
  setSending(true);setError("");setMessage("");
  try{
   const r=await fetch("/api/nerve/account/deletion-request",{
    method:"POST",credentials:"include",cache:"no-store",
   });
   const payload=await r.json();
   if(!r.ok)throw new Error(payload.error||"No pudimos registrar la solicitud");
   setRequest({id:payload.data.request_id,status:payload.data.status,requested_at:payload.data.requested_at});
   setMessage(payload.notice);
  }catch(e){setError(e instanceof Error?e.message:"Error al enviar solicitud");}
  finally{setSending(false);}
 };
 return <main className="flex min-h-screen items-center justify-center bg-[#07121d] px-5 py-12 text-white">
  <div className="w-full max-w-2xl space-y-5 rounded-3xl border border-white/10 bg-slate-900 p-7">
   <p className="text-sm font-bold tracking-widest text-teal-300">NERVE · PRIVACIDAD</p>
   <h1 className="text-2xl font-bold">Mi cuenta y solicitud de eliminación</h1>
   <p className="text-sm leading-relaxed text-slate-300">Puedes iniciar la eliminación de tu cuenta desde aquí. Debido a la naturaleza sanitaria de NERVE, nuestro equipo revisará la solicitud, la identidad y la obligación de conservar expedientes clínicos antes de efectuar cualquier eliminación permitida por la ley.</p>
   <p className="rounded-xl border border-amber-500/30 bg-amber-900/15 p-4 text-sm text-amber-100">
    Enviar una solicitud <strong>no elimina automáticamente</strong> expedientes, recetas ni citas. Si administras una clínica, antes de cerrar tu cuenta se deberá verificar cómo se conservará la información médica de tus pacientes.
   </p>
   {loading?<p role="status">Consultando tus solicitudes…</p>:request?.status==="pending"?
     <p role="status" className="rounded-xl bg-teal-950/40 p-4 text-teal-200">Solicitud recibida el {new Date(request.requested_at).toLocaleDateString("es-MX")}. Estado: pendiente de revisión.</p>:
     <div className="space-y-4">
      <label className="flex gap-3 text-sm text-slate-300">
       <input type="checkbox" checked={confirm} onChange={e=>setConfirm(e.target.checked)}
        className="mt-1 accent-teal-500"/>
       Confirmo que deseo iniciar el proceso de eliminación de mi cuenta y que entiendo que se revisará la conservación legal de los registros médicos.
      </label>
      <button type="button" disabled={!confirm||sending} onClick={()=>void send()}
       className="w-full rounded-xl bg-rose-700 px-5 py-3 font-bold disabled:cursor-not-allowed disabled:opacity-50">
       {sending?"Registrando solicitud…":"Solicitar eliminación de mi cuenta"}
      </button>
     </div>}
   {message&&<p role="status" className="text-sm text-teal-200">{message}</p>}
   {error&&<p role="alert" className="text-sm text-rose-300">{error}</p>}
   <p className="text-xs text-slate-400">Para conocer el seguimiento de tu solicitud: soporte@nervehealthsystems.com.</p>
   <div className="flex flex-wrap gap-4 text-sm text-teal-300">
    <Link href="/autonomous-dashboard">Volver al consultorio</Link>
    <Link href="/legal/privacidad">Política de privacidad</Link>
    <Link href="/legal/terminos">Términos de uso</Link>
   </div>
  </div>
 </main>;
}
