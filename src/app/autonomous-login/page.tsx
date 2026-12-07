"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { authClient } from "@/lib/autonomous/auth-client";

const devEmailAuth = process.env.NEXT_PUBLIC_NERVE_DEV_EMAIL_AUTH === "true";

export default function AutonomousLogin() {
  const [provider, setProvider] = useState<"google" | "apple" | null>(null);
  const [loading, setLoading] = useState(false);
  const [register, setRegister] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    authClient.getSession().then(({ data }) => {
      if (data?.session) window.location.replace("/autonomous-register");
    }).catch(() => {});
  }, []);

  const connect = async (selected: "google" | "apple") => {
    try {
      setProvider(selected); setError("");
      const result = await authClient.signIn.social({
        provider: selected,
        callbackURL: "/autonomous-register",
        errorCallbackURL: "/autonomous-login",
      });
      if (result.error) throw new Error(result.error.message || "Error al iniciar sesión");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No pudimos conectar con el proveedor");
      setProvider(null);
    }
  };

  const submitEmail = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!devEmailAuth) return;
    setLoading(true); setError("");
    try {
      if (password.length < 12) throw new Error("La contraseña debe tener al menos 12 caracteres");
      const result = register
        ? await authClient.signUp.email({ name: name.trim(), email: email.trim().toLowerCase(), password })
        : await authClient.signIn.email({ email: email.trim().toLowerCase(), password });
      if (result.error) throw new Error(result.error.message || "No se pudo autenticar");
      setPassword("");
      window.location.replace("/autonomous-register");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo autenticar");
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#050b14] text-white flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-3xl border border-white/10 bg-slate-900/70 shadow-2xl p-8">
        <div className="flex flex-col items-center gap-3 mb-8">
          <Image src="/logo_nerve.svg" alt="NERVE" width={60} height={60} />
          <h1 className="text-3xl font-semibold tracking-wider">NERVE</h1>
          <p className="text-center text-sm text-slate-400">Gestión segura de tu consultorio</p>
        </div>
        {devEmailAuth && (
          <>
            <p className="text-xs text-teal-300 mb-4 rounded-xl border border-teal-800/50 p-3 bg-teal-950/40">
              Entorno local de pruebas · Better Auth + PostgreSQL. Las cuentas creadas aquí no son de producción.
            </p>
            <div className="grid grid-cols-2 gap-2 mb-5">
              <button onClick={() => { setRegister(false); setError(""); }} className={register ? "border border-slate-700 rounded-xl py-2 text-slate-400" : "bg-teal-700 rounded-xl py-2"}>Iniciar sesión</button>
              <button onClick={() => { setRegister(true); setError(""); }} className={!register ? "border border-slate-700 rounded-xl py-2 text-slate-400" : "bg-teal-700 rounded-xl py-2"}>Crear cuenta</button>
            </div>
            <form onSubmit={submitEmail} className="space-y-3">
              {register && (
                <label className="block text-sm text-slate-300">Nombre completo
                  <input required minLength={3} maxLength={160} value={name} onChange={e => setName(e.target.value)}
                    autoComplete="name" className="mt-1 block w-full rounded-xl border border-slate-700 bg-slate-950 p-3" />
                </label>
              )}
              <label className="block text-sm text-slate-300">Correo electrónico
                <input required type="email" value={email} onChange={e => setEmail(e.target.value)}
                  autoComplete="email" className="mt-1 block w-full rounded-xl border border-slate-700 bg-slate-950 p-3" />
              </label>
              <label className="block text-sm text-slate-300">Contraseña
                <input required type="password" minLength={12} maxLength={128} value={password} onChange={e => setPassword(e.target.value)}
                  autoComplete={register ? "new-password" : "current-password"}
                  className="mt-1 block w-full rounded-xl border border-slate-700 bg-slate-950 p-3" />
              </label>
              <button disabled={loading} type="submit"
                className="w-full p-3 rounded-xl bg-teal-700 hover:bg-teal-600 font-semibold disabled:opacity-50">
                {loading ? "Validando…" : register ? "Crear cuenta de prueba" : "Entrar al consultorio"}
              </button>
            </form>
            <div className="border-t border-slate-700 my-6" />
          </>
        )}
        <div className="space-y-3">
          <button type="button" disabled={provider !== null} onClick={() => connect("google")}
            className="w-full p-4 rounded-xl bg-white text-slate-900 font-semibold disabled:opacity-60">
            {provider === "google" ? "Conectando…" : "Continuar con Google"}
          </button>
          <button type="button" disabled={provider !== null} onClick={() => connect("apple")}
            className="w-full p-4 rounded-xl bg-black border border-white/30 font-semibold disabled:opacity-60">
            {provider === "apple" ? "Conectando…" : "Continuar con Apple"}
          </button>
        </div>
        {error && <p role="alert" className="text-red-300 text-sm mt-4">{error}</p>}
        <p className="text-xs text-slate-500 mt-6 text-center">
          Al acceder aceptas los <Link className="underline" href="/legal/terminos">términos</Link> y la{" "}
          <Link className="underline" href="/legal/privacidad">política de privacidad</Link>.
        </p>
      </div>
    </main>
  );
}
