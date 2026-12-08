"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { authClient } from "@/lib/autonomous/auth-client";

function AppleMark() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6 shrink-0 fill-current">
    <path d="M17.05 12.54c.02 2.14 1.88 2.86 1.9 2.87-.02.05-.3 1.02-.98 2.02-.59.87-1.2 1.74-2.16 1.76-.95.02-1.26-.57-2.35-.57-1.1 0-1.44.55-2.34.59-.94.03-1.65-.94-2.25-1.8-1.23-1.78-2.17-5.04-.91-7.23.62-1.09 1.73-1.78 2.93-1.8.92-.02 1.79.63 2.35.63.55 0 1.6-.78 2.69-.66.46.02 1.77.19 2.6 1.41-.07.05-1.55.91-1.53 2.78Zm-1.85-5.36c.5-.61.84-1.46.75-2.3-.72.03-1.58.48-2.09 1.08-.46.53-.86 1.4-.75 2.22.8.06 1.6-.41 2.09-1Z"/>
  </svg>;
}

function GoogleMark() {
  return <svg aria-hidden="true" viewBox="0 0 48 48" className="h-6 w-6 shrink-0">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.79 7.18l7.73 6C44.39 38.03 46.98 31.87 46.98 24.55z"/>
    <path fill="#FBBC05" d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.6.27-3.15.77-4.59l-7.98-6.2A23.85 23.85 0 0 0 0 24c0 3.87.93 7.53 2.56 10.78l7.97-6.19z"/>
    <path fill="#34A853" d="M24 48c6.48 0 11.92-2.13 15.89-5.8l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
  </svg>;
}

function safePostLoginPath(){
  const next=new URLSearchParams(window.location.search).get("next")||"";
  return /^\/autonomous-invite\?token=[A-Za-z0-9_-]{43}$/.test(next)
    ? next : "/autonomous-register";
}

export default function AutonomousLogin() {
  const [provider, setProvider] = useState<"apple" | "google" | null>(null);
  const [error, setError] = useState("");
  const [providers, setProviders] = useState<{ apple: boolean; google: boolean } | null>(null);

  useEffect(() => {
    fetch("/api/nerve/auth-capabilities", { cache: "no-store" })
      .then(async response => {
        if (!response.ok) throw new Error("No se pudieron verificar los proveedores");
        return response.json() as Promise<{ apple: boolean; google: boolean }>;
      })
      .then(setProviders)
      .catch(() => setProviders({ apple: false, google: false }));
    authClient.getSession()
      .then(({ data }) => {
        if (data?.session) window.location.replace(safePostLoginPath());
      })
      .catch(() => {});
  }, []);

  const connect = async (selected: "apple" | "google") => {
    try {
      setProvider(selected);
      setError("");
      const response = await authClient.signIn.social({
        provider: selected,
        callbackURL: safePostLoginPath(),
        errorCallbackURL: "/autonomous-login",
      });
      if (response.error) {
        throw new Error(response.error.message || "No fue posible iniciar sesión.");
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No pudimos completar el acceso.");
      setProvider(null);
    }
  };

  return (
    <main className="relative isolate flex min-h-screen items-center justify-center overflow-hidden bg-[#050b14] p-5 text-white sm:p-6">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="nerve-auth-orb absolute -left-32 -top-40 h-[34rem] w-[34rem] rounded-full bg-teal-500/20 blur-[110px]" />
        <div className="nerve-auth-orb-delayed absolute -bottom-52 -right-28 h-[38rem] w-[38rem] rounded-full bg-indigo-600/20 blur-[120px]" />
        <div className="nerve-auth-orb-slow absolute right-[16%] top-[15%] h-[20rem] w-[20rem] rounded-full bg-cyan-400/10 blur-[95px]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_25%,#050b14_95%)]" />
      </div>
      <div className="relative z-10 w-full max-w-md rounded-3xl border border-white/15 bg-[#0d1729]/85 p-7 shadow-2xl shadow-black/40 backdrop-blur-2xl sm:p-9">
        <div className="flex flex-col items-center gap-3 mb-10">
          <Image src="/logo_nerve.svg" alt="NERVE" width={76} height={76}/>
          <h1 className="text-4xl font-semibold tracking-[0.18em]">NERVE</h1>
          <p className="text-center text-sm text-slate-400">Tu consultorio, bajo control.</p>
        </div>
        <h2 className="text-2xl font-semibold text-center">Bienvenido a NERVE</h2>
        <p className="text-sm text-center text-slate-400 mt-2 mb-7">
          Inicia sesión o crea tu cuenta en segundos.
        </p>
        <div className="space-y-3">
          <button type="button" onClick={() => connect("google")} disabled={provider !== null || !providers?.google}
            className="flex min-h-14 w-full items-center justify-center gap-3 rounded-full border border-[#dadce0] bg-white px-5 text-[15px] font-semibold text-[#1f1f1f] shadow-sm transition hover:bg-[#f8fafd] hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-300 disabled:cursor-not-allowed disabled:opacity-60">
            <GoogleMark />
            <span>{provider === "google" ? "Conectando con Google…" : providers?.google ? "Continuar con Google" : "Google · Configuración pendiente"}</span>
          </button>
          <button type="button" onClick={() => connect("apple")} disabled={provider !== null || !providers?.apple}
            className="flex min-h-14 w-full items-center justify-center gap-3 rounded-full border border-[#dadce0] bg-white px-5 text-[15px] font-semibold text-black shadow-sm transition hover:bg-[#f5f5f7] hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-300 disabled:cursor-not-allowed disabled:opacity-60">
            <AppleMark />
            <span>{provider === "apple" ? "Conectando con Apple…" : providers?.apple ? "Continuar con Apple" : "Apple · Configuración pendiente"}</span>
          </button>
        </div>
        {providers && !providers.apple && !providers.google && (
          <p role="status" className="mt-5 rounded-xl border border-amber-600/30 bg-amber-950/20 p-3 text-sm text-amber-200">
            El acceso mediante Google y Apple todavía requiere vincular sus credenciales oficiales. No se realizarán registros ni cobros hasta completar la configuración.
          </p>
        )}
        {error && <p role="alert" className="mt-5 rounded-xl border border-red-900/50 bg-red-950/40 p-3 text-sm text-red-200">{error}</p>}
        <p className="text-center text-sm text-slate-400 mt-7">
          Completarás tus datos profesionales desde Perfil y Configuración.
        </p>
        <p className="text-xs text-slate-500 mt-8 text-center">
          Al continuar aceptas los <Link href="/legal/terminos" className="underline">términos</Link> y la{" "}
          <Link href="/legal/privacidad" className="underline">política de privacidad</Link>.
        </p>
      </div>
      <style jsx>{`
        @keyframes auth-float { 0%, 100% { transform: translate3d(0,0,0) scale(1); } 50% { transform: translate3d(45px,-25px,0) scale(1.11); } }
        .nerve-auth-orb { animation: auth-float 19s ease-in-out infinite; }
        .nerve-auth-orb-delayed { animation: auth-float 25s ease-in-out -9s infinite reverse; }
        .nerve-auth-orb-slow { animation: auth-float 30s ease-in-out -5s infinite; }
        @media (prefers-reduced-motion: reduce) { .nerve-auth-orb, .nerve-auth-orb-delayed, .nerve-auth-orb-slow { animation: none; } }
      `}</style>
    </main>
  );
}
