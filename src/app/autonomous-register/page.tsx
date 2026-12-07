"use client";

import { useEffect, useState } from "react";
import { authClient } from "@/lib/autonomous/auth-client";

// Social OAuth is the ONLY user-facing entry.
// Provision a private, unpublished consultorio without collecting professional
// credentials during login; medical details belong in Perfil / Configuración.
export default function AutonomousRegister() {
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    const provision = async () => {
      try {
        const response = await fetch("/api/nerve/me", { credentials: "include", cache: "no-store" });
        if (response.status === 401) {
          window.location.replace("/autonomous-login");
          return;
        }
        if (!response.ok) throw Error("No se pudo comprobar tu cuenta.");
        const account: {
          onboarding_required?: boolean;
          user?: { name?: string };
        } = await response.json();

        if (account.onboarding_required) {
          const name = account.user?.name?.trim() || "Profesional de salud";
          const result = await fetch("/api/nerve/clinics/register", {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              clinic_name: "Mi consultorio",
              full_name: name,
              specialty: "",
              license_number: "",
            }),
          });
          if (!result.ok && result.status !== 409) {
            const data = await result.json().catch(() => ({}));
            throw Error(data.error || "No fue posible crear tu consultorio.");
          }
        }
        if (!cancelled) window.location.replace("/autonomous-dashboard");
      } catch (caught) {
        if (!cancelled) setError(caught instanceof Error ? caught.message : "No se pudo abrir tu consultorio.");
      }
    };
    void provision();
    return () => { cancelled = true; };
  }, []);

  return (
    <main className="min-h-screen bg-[#050b14] text-white flex items-center justify-center p-5">
      <section className="w-full max-w-md rounded-3xl border border-white/10 bg-slate-900 p-8 text-center">
        <h1 className="text-2xl font-semibold">Preparando tu consultorio</h1>
        {error ? (
          <>
            <p role="alert" className="text-sm text-red-300 mt-5">{error}</p>
            <button onClick={() => { void authClient.signOut().finally(() => window.location.replace("/autonomous-login")); }}
              className="mt-6 px-4 py-2 rounded-lg border border-white/30">Volver al acceso</button>
          </>
        ) : (
          <p className="text-sm text-slate-400 mt-4">Tu cuenta está verificada. Los datos médicos y de tu clínica los agregarás después desde Perfil.</p>
        )}
      </section>
    </main>
  );
}
