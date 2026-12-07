"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { authClient } from "@/lib/autonomous/auth-client";

export default function AutonomousLogin() {
  const [pending,setPending]=useState<"google"|"apple"|null>(null);
  const [error,setError]=useState("");
  useEffect(()=>{
    authClient.getSession().then(({data})=>{
      if(data?.session) window.location.replace("/autonomous-register");
    }).catch(()=>{});
  },[]);
  const connect=async(provider:"google"|"apple")=>{
    try{
      setPending(provider);setError("");
      const result=await authClient.signIn.social({
        provider,callbackURL:"/autonomous-register",
        errorCallbackURL:"/autonomous-login",
      });
      if(result.error) throw new Error(result.error.message||"Error al iniciar sesión");
    }catch(e) {
      setError(e instanceof Error?e.message:"No pudimos conectar con el proveedor");
      setPending(null);
    }
  };
  return (
    <main className="min-h-screen bg-[#050b14] text-white flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-3xl border border-white/10 bg-slate-900/70 shadow-2xl p-8">
        <div className="flex flex-col items-center gap-3 mb-8">
          <Image src="/logo_nerve.svg" alt="NERVE" width={60} height={60}/>
          <h1 className="text-3xl font-semibold tracking-wider">NERVE</h1>
          <p className="text-center text-sm text-slate-400">Acceso seguro a tu clínica</p>
        </div>
        <div className="space-y-3">
          <button type="button" disabled={pending!==null} onClick={()=>connect("google")}
            className="w-full p-4 rounded-xl bg-white text-slate-900 font-semibold disabled:opacity-60">
            {pending==="google"?"Conectando…":"Continuar con Google"}
          </button>
          <button type="button" disabled={pending!==null} onClick={()=>connect("apple")}
            className="w-full p-4 rounded-xl bg-black border border-white/30 font-semibold disabled:opacity-60">
            {pending==="apple"?"Conectando…":"Continuar con Apple"}
          </button>
        </div>
        {error&&<p role="alert" className="text-red-300 text-sm mt-4">{error}</p>}
        <p className="text-sm text-slate-400 mt-7 text-center">
          Tu sesión se administra en NERVE. Google y Apple únicamente validan tu identidad.
        </p>
        <p className="text-xs text-slate-500 mt-5 text-center">
          Al acceder aceptas los <Link className="underline" href="/legal/terminos">términos</Link> y
          la <Link className="underline" href="/legal/privacidad">política de privacidad</Link>.
        </p>
      </div>
    </main>
  );
}
