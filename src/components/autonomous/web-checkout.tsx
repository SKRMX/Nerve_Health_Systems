"use client";
import { useState } from "react";
import { usePortal } from "./portal-layout";
import { primaryButton } from "./portal-api";

export type WebTier = "professional" | "clinic";
export type WebPeriod = "monthly" | "annual";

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

// Web billing remains disabled until the verified RevenueCat webhook
// and web checkout branding/config have passed isolated QA.
const configuredKey = process.env.NEXT_PUBLIC_NERVE_RC_WEB_PUBLIC_KEY ?? "";
const paymentEnabled =
  process.env.NEXT_PUBLIC_NERVE_WEB_BILLING_ENABLED === "true" &&
  configuredKey.length > 12;

let activeSdkUser: string | null = null;

export function NerveWebCheckout({ tier, period }: { tier: WebTier; period: WebPeriod }) {
  const { identity, refresh } = usePortal();
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState("");
  if (identity.profile.role !== "admin") {
    return <p className="text-xs text-slate-400">Solo el administrador del consultorio puede contratar o modificar planes.</p>;
  }
  if (!paymentEnabled) {
    return <p className="text-xs leading-relaxed text-slate-400">
      Productos configurados. La contratación estará disponible cuando termine la validación de pagos y activación automática.
    </p>;
  }
  async function purchase() {
    if (working) return;
    setWorking(true);
    setMessage("");
    try {
      const { Purchases } = await import("@revenuecat/purchases-js");
      const userId = identity.user.id;
      if (activeSdkUser && activeSdkUser !== userId) {
        throw new Error("La sesión cambió. Recarga el portal antes de contratar.");
      }
      const sdk = Purchases.isConfigured()
        ? Purchases.getSharedInstance()
        : Purchases.configure({ apiKey: configuredKey, appUserId: userId });
      activeSdkUser = userId;
      const offerings = await sdk.getOfferings({ currency: "MXN" });
      const selected = offerings.current?.availablePackages.find(
        p => p.identifier === packageId[tier][period],
      );
      if (!selected) throw new Error("Este plan no está disponible para compras web. No se realizó ningún cargo.");
      await sdk.purchase({ rcPackage: selected, customerEmail: identity.user.email });
      // The server, not the browser, decides if an entitlement becomes active.
      await refresh();
      setMessage("Compra procesada. NERVE está verificando la suscripción con el servidor; si todavía ves Inicio, vuelve a consultar Mi plan.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se completó la compra.");
    } finally {
      setWorking(false);
    }
  }
  return <div className="space-y-3">
    <button type="button" className={primaryButton+" w-full justify-center"}
      onClick={()=>void purchase()} disabled={working}>
      {working ? "Conectando con RevenueCat…" : "Continuar al pago seguro"}
    </button>
    {message&&<p role="status" className="text-xs leading-relaxed text-slate-300">{message}</p>}
    <p className="text-xs leading-relaxed text-slate-400">
      Pago gestionado por RevenueCat Billing y Stripe. Consulta el importe, la periodicidad y la renovación antes de confirmarlo.
    </p>
  </div>;
}
