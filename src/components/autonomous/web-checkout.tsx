"use client";
import { useEffect, useState } from "react";
import { usePortal } from "./portal-layout";
import { primaryButton } from "./portal-api";

export type WebTier = "professional" | "clinic";
export type WebPeriod = "monthly" | "annual";
type BillingConfig = { enabled: boolean; publicKey: string | null };

const packageId: Record<WebTier, Record<WebPeriod, string>> = {
  professional: {
    monthly: "$rc_custom_nerve_solo_monthly",
    annual: "$rc_custom_nerve_solo_annual",
  },
  clinic: {
    monthly: "$rc_custom_nerve_clinic_monthly",
    annual: "$rc_custom_nerve_clinic_annual",
  },
};

let activeSdkUser: string | null = null;
async function readBillingConfig(): Promise<BillingConfig> {
  const response = await fetch("/api/nerve/billing/config", {
    credentials: "include", cache: "no-store",
  });
  if (!response.ok) throw new Error("No se pudo verificar la disponibilidad del pago seguro.");
  return response.json() as Promise<BillingConfig>;
}

export function NerveWebCheckout({ tier, period }: { tier: WebTier; period: WebPeriod }) {
  const { identity, refresh } = usePortal();
  const [config, setConfig] = useState<BillingConfig | null>(null);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState("");
  const [confirmationOpen, setConfirmationOpen] = useState(false);
  const amount = tier === "professional"
    ? (period === "monthly" ? 249 : 2490)
    : (period === "monthly" ? 1999 : 19990);
  const title = tier === "professional" ? "NERVE Profesional" : "NERVE Clínica";
  const cycle = period === "monthly" ? "mes" : "año";

  useEffect(() => {
    if (identity.profile.role !== "admin") return;
    let active = true;
    void readBillingConfig().then(data => { if (active) setConfig(data); })
      .catch(() => { if (active) setConfig({ enabled: false, publicKey: null }); });
    return () => { active = false; };
  }, [identity.profile.role, identity.user.id]);

  if (identity.profile.role !== "admin") {
    return <p className="text-xs text-slate-400">
      Solo el administrador del consultorio puede contratar o modificar planes.
    </p>;
  }
  if (identity.plan.tier === tier) {
    return <p className="text-xs font-medium text-teal-200">
      Suscripción vigente, verificada por NERVE. No es necesario volver a comprar.
    </p>;
  }
  if (identity.plan.tier !== "free") {
    return <p className="text-xs leading-relaxed text-slate-400">
      Ya tienes un plan de pago activo. Los cambios de categoría o periodicidad deben
      gestionarse sobre esa suscripción para evitar cargos duplicados.
    </p>;
  }
  if (!config?.enabled || !config.publicKey) {
    return <p className="text-xs leading-relaxed text-slate-400">
      Productos y precios preparados. El checkout se abrirá cuando la conexión con
      RevenueCat y la activación automática hayan superado la verificación final.
    </p>;
  }

  async function purchase() {
    if (working) return;
    setWorking(true);
    setMessage("");
    try {
      // Server-side readiness and the current tier are revalidated before checkout.
      const planRes = await fetch("/api/nerve/plan", { credentials: "include", cache: "no-store" });
      if (!planRes.ok) throw new Error("No se pudo verificar tu suscripción actual.");
      const verifiedPlan = await planRes.json() as { data?: { tier?: string } };
      if (verifiedPlan.data?.tier !== "free")
        throw new Error("Ya existe una suscripción. Actualiza Mi plan antes de contratar otra.");
      const updated = await readBillingConfig();
      if (!updated.enabled || !updated.publicKey)
        throw new Error("La contratación aún no está habilitada. No se realizará ningún cargo.");
      const { Purchases } = await import("@revenuecat/purchases-js");
      const userId = identity.user.id;
      if (activeSdkUser && activeSdkUser !== userId)
        throw new Error("Cambió la sesión. Recarga el portal antes de contratar.");
      const sdk = Purchases.isConfigured()
        ? Purchases.getSharedInstance()
        : Purchases.configure({ apiKey: updated.publicKey, appUserId: userId });
      if (sdk.getAppUserId() !== userId)
        throw new Error("La sesión de pagos no coincide con tu consultorio. Recarga la página.");
      activeSdkUser = userId;
      const offerings = await sdk.getOfferings({ currency: "MXN" });
      const selected = offerings.current?.availablePackages.find(
        p => p.identifier === packageId[tier][period],
      );
      if (!selected)
        throw new Error("El plan no está disponible para compras web. No se realizó ningún cargo.");

      // The payment provider displays the final amount and collects explicit authorization.
      await sdk.purchase({ rcPackage: selected, customerEmail: identity.user.email });
      setMessage("Pago confirmado por el proveedor. Verificando la activación en NERVE…");

      // Never grant Premium on a browser callback. Poll server-side verified state.
      for (let attempt = 0; attempt < 20; attempt++) {
        const response = await fetch("/api/nerve/plan", {
          credentials: "include", cache: "no-store",
        });
        if (response.ok) {
          const result = await response.json() as { data?: { tier?: string } };
          if (result.data?.tier === tier ||
              (tier === "professional" && result.data?.tier === "clinic")) {
            await refresh();
            setMessage("¡Suscripción activada! NERVE verificó el pago y habilitó tu plan.");
            return;
          }
        }
        await new Promise(resolve => setTimeout(resolve, 3000));
      }
      setMessage("El pago fue procesado, pero la activación sigue pendiente de sincronización. No repitas la compra. Conserva tu recibo y contacta a soporte.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "La compra no se completó.");
    } finally {
      setWorking(false);
    }
  }
  return <div className="space-y-3">
    <button type="button" className={primaryButton + " w-full justify-center"}
      onClick={() => { setMessage(""); setConfirmationOpen(true); }} disabled={working}>
      {working ? "Verificando suscripción…" : "Elegir " + (tier === "professional" ? "Profesional" : "Clínica")}
    </button>
    {message && <p role="status" className="text-xs leading-relaxed text-slate-300">{message}</p>}
    <p className="text-xs leading-relaxed text-slate-400">
      Pago seguro con RevenueCat y Stripe. Puedes pagar con tarjeta y con las carteras
      compatibles con tu navegador.
    </p>
    {confirmationOpen && <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 px-4 py-8 backdrop-blur-sm"
      role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !working) setConfirmationOpen(false); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="nerve-checkout-title"
        className="w-full max-w-md rounded-3xl border border-teal-400/20 bg-[#101e30] p-6 shadow-2xl shadow-black/60 sm:p-7">
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-teal-300">Confirmar selección</p>
        <h3 id="nerve-checkout-title" className="mt-2 text-xl font-bold text-white">{title}</h3>
        <p className="mt-2 text-sm text-slate-400">
          Tu consultorio contratará una suscripción recurrente. Revisa los datos
          antes de abrir el checkout seguro.
        </p>
        <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.035] p-5">
          <p className="text-sm font-medium text-slate-300">{period === "monthly" ? "Pago mensual" : "Pago anual"}</p>
          <p className="mt-1 text-3xl font-bold text-white">
            {new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(amount)}
            <span className="ml-1 text-sm font-normal text-slate-400">/ {cycle}</span>
          </p>
          <p className="mt-3 text-xs text-slate-400">Se renueva automáticamente hasta que canceles.</p>
        </div>
        <p className="mt-4 text-xs leading-relaxed text-slate-400">
          El importe final, impuestos y condiciones aparecerán en el checkout del
          proveedor. NERVE habilitará Premium después de verificar el pago.
          <a className="ml-1 text-teal-300 underline underline-offset-2"
            href="https://nervehealthsystems.com/legal/terminos" target="_blank" rel="noopener noreferrer">Términos y condiciones</a>
        </p>
        <div className="mt-6 flex gap-3">
          <button type="button" onClick={() => setConfirmationOpen(false)} disabled={working}
            className="min-h-11 flex-1 rounded-xl border border-white/10 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-white/10 disabled:opacity-50">
            Volver
          </button>
          <button type="button" onClick={() => { setConfirmationOpen(false); void purchase(); }}
            disabled={working} className={primaryButton + " min-h-11 flex-[1.6]"}>
            Continuar al pago seguro
          </button>
        </div>
      </div>
    </div>}
  </div>;
}
