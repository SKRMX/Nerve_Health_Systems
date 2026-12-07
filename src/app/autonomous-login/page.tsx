"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { authClient } from "@/lib/autonomous/auth-client";

export default function AutonomousLogin() {
  const [provider, setProvider] = useState<"apple" | "google" | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    authClient.getSession()
      .then(({ data }) => {
        if (data?.session) window.location.replace("/autonomous-register");
      })
      .catch(() => {});
  }, []);

  const connect = async (selected: "apple" | "google") => {
    try {
      setProvider(selected);
      setError("");
      const response = await authClient.signIn.social({
        provider: selected,
        callbackURL: "/autonomous-register",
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
    <main className="min-h-screen bg-[#050b14] text-white flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-3xl border border-white/10 bg-slate-900/70 p-8 shadow-2xl">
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
          <button type="button" onClick={() => connect("apple")} disabled={provider !== null}
            className="w-full min-h-14 rounded-xl bg-white text-black font-semibold disabled:opacity-60">
            {provider === "apple" ? "Conectando con Apple…" : "Continuar con Apple"}
          </button>
          <button type="button" onClick={() => connect("google")} disabled={provider !== null}
            className="w-full min-h-14 rounded-xl border border-white/20 bg-white/10 font-semibold disabled:opacity-60">
            {provider === "google" ? "Conectando con Google…" : "Continuar con Google"}
          </button>
        </div>
        {error && <p role="alert" className="mt-5 rounded-xl border border-red-900/50 bg-red-950/40 p-3 text-sm text-red-200">{error}</p>}
        <p className="text-center text-sm text-slate-400 mt-7">
          Completarás tus datos profesionales desde Perfil y Configuración.
        </p>
        <p className="text-xs text-slate-500 mt-8 text-center">
          Al continuar aceptas los <Link href="/legal/terminos" className="underline">términos</Link> y la{" "}
          <Link href="/legal/privacidad" className="underline">política de privacidad</Link>.
        </p>
      </div>
    </main>
  );
}
