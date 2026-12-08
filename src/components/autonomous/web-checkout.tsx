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
  if (identity.plan.tier === "clinic" && tier === "professional") {
    return <p className="text-xs text-slate-400">
      Tu clínica ya incluye las funciones de Profesional. Evitamos contratar dos planes al mismo tiempo.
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
      // Server-side readiness is revalidated immediately before the purchase.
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
      onClick={() => void purchase()} disabled={working}>
      {working ? "Verificando suscripción…" : "Contratar con pago seguro"}
    </button>
    {message && <p role="status" className="text-xs leading-relaxed text-slate-300">{message}</p>}
    <p className="text-xs leading-relaxed text-slate-400">
      Checkout de RevenueCat Billing procesado por Stripe. Revisa el importe y la
      renovación antes de confirmar tu pago. No se cobra por utilizar NERVE Inicio.
    </p>
  </div>;
}
