"use client";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { usePortal } from "./portal-layout";
import { primaryButton } from "./portal-api";

export type WebTier = "professional" | "clinic";
export type WebPeriod = "monthly" | "annual";
type BillingConfig = { enabled: boolean; publicKey: string | null };
type CheckoutStage = "review" | "checkout" | "verifying" | "completed";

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
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutSlow, setCheckoutSlow] = useState(false);
  const [message, setMessage] = useState("");
  const [confirmationOpen, setConfirmationOpen] = useState(false);
  const [stage, setStage] = useState<CheckoutStage>("review");
  const checkoutTargetRef = useRef<HTMLDivElement>(null);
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

  function closeDialog() {
    if (working) {
      // The provider owns the active checkout session. Navigating away is the
      // only reliable cancellation when a custom htmlTarget is used.
      if (stage === "checkout" && window.confirm(
        "¿Salir del formulario de pago? Si ya confirmaste una compra, revisa tu suscripción antes de intentarlo de nuevo."
      )) window.location.reload();
      return;
    }
    setConfirmationOpen(false);
    setStage("review");
    setMessage("");
  }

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
    const htmlTarget = checkoutTargetRef.current;
    if (!htmlTarget) {
      setMessage("No pudimos iniciar el pago dentro de NERVE. Intenta nuevamente.");
      return;
    }
    setWorking(true);
    setCheckoutLoading(true);
    setCheckoutSlow(false);
    setMessage("");
    // The target MUST already be visible/mounted before RevenueCat starts.
    // React rendering is asynchronous, so opening the dialog is done with
    // flushSync from the user click BEFORE invoking purchase().
    const observer = new MutationObserver(() => {
      // Only hide the spinner after secure payment fields are in a visible
      // RevenueCat layout. Svelte mounts early, before the layout is ready.
      const panel = htmlTarget.querySelector(".rcb-ui-container");
      const providerReady = panel instanceof HTMLElement &&
        panel.getBoundingClientRect().height > 200 &&
        htmlTarget.querySelectorAll("iframe").length >= 2;
      if (providerReady) {
        setCheckoutLoading(false);
        setCheckoutSlow(false);
      }
    });
    observer.observe(htmlTarget, { childList: true, subtree: true });
    const slowTimer = window.setTimeout(() => {
      const panel = htmlTarget.querySelector(".rcb-ui-container");
      if (!(panel instanceof HTMLElement) ||
          panel.getBoundingClientRect().height < 200) {
        setCheckoutSlow(true);
      }
    }, 12000);
    try {
      const planRes = await fetch("/api/nerve/plan", {
        credentials: "include", cache: "no-store",
      });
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

      // RevenueCat mounts its secure checkout into NERVE's own dialog instead
      // of creating a full-screen overlay at the document body.
      await sdk.purchase({
        rcPackage: selected,
        htmlTarget,
        customerEmail: identity.user.email,
        selectedLocale: "es",
        defaultLocale: "es",
        skipSuccessPage: true,
        termsAndConditionsUrl: "https://nervehealthsystems.com/legal/terminos",
        brandingAppearanceOverride: {
          // Keep the left summary light, but use a dark payment form.
          // RevenueCat defaults to light text within its form, which was
          // previously invisible against a white payment background.
          color_page_bg: "#081524",
          color_product_info_bg: "#E6F5F2",
          color_form_bg: "#101F31",
          color_buttons_primary: "#008F82",
          color_buttons_primary_text: "#FFFFFF",
          color_accent: "#27CCB4",
          color_error: "#FB7185",
          shapes: "rounded",
        },
      });

      setStage("verifying");
      setMessage("Pago procesado. Verificando la activación en NERVE…");

      // The webhook controls server-side access; the checkout callback never does.
      for (let attempt = 0; attempt < 20; attempt++) {
        const response = await fetch("/api/nerve/plan", {
          credentials: "include", cache: "no-store",
        });
        if (response.ok) {
          const result = await response.json() as { data?: { tier?: string } };
          if (result.data?.tier === tier ||
              (tier === "professional" && result.data?.tier === "clinic")) {
            await refresh();
            setStage("completed");
            setMessage("Tu suscripción ya está activa. NERVE verificó el pago y habilitó tu plan.");
            return;
          }
        }
        await new Promise(resolve => setTimeout(resolve, 3000));
      }
      setStage("completed");
      setMessage("El pago fue procesado, pero la activación sigue pendiente de sincronización. No repitas la compra. Conserva tu recibo y contacta a soporte.");
    } catch (error) {
      setStage("review");
      setMessage(error instanceof Error ? error.message : "No se completó la compra.");
    } finally {
      observer.disconnect();
      window.clearTimeout(slowTimer);
      setCheckoutLoading(false);
      setWorking(false);
    }
  }

  function openPayment() {
    if (working) return;
    // Guarantees the SDK receives a connected, visible HTML element.
    flushSync(() => setStage("checkout"));
    void purchase();
  }

  return <div className="space-y-3">
    <button type="button" className={primaryButton + " w-full justify-center"}
      onClick={() => { setMessage(""); setStage("review"); setConfirmationOpen(true); }}
      disabled={working}>
      {working ? "Verificando suscripción…" : "Elegir " + (tier === "professional" ? "Profesional" : "Clínica")}
    </button>
    <p className="text-xs leading-relaxed text-slate-400">
      Contratación integrada en NERVE. Pago protegido por RevenueCat y Stripe.
    </p>
    {confirmationOpen && <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#030a13]/90 px-3 py-5 backdrop-blur-md sm:px-6"
      role="presentation"
      onMouseDown={(event) => { if (event.target === event.currentTarget) closeDialog(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="nerve-checkout-title"
        className={"max-h-[95dvh] w-full overflow-y-auto rounded-3xl border border-teal-400/20 bg-[#0a1828] shadow-2xl shadow-black/70 " +
          (stage === "review" ? "max-w-md p-6 sm:p-7" : "max-w-7xl p-3 sm:p-5")}>
        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="text-xs font-bold uppercase tracking-[0.15em] text-teal-300">
            {stage === "review" ? "Confirmar selección" : "NERVE · Pago seguro"}
          </p>
          <button type="button" onClick={closeDialog} disabled={working && stage !== "checkout"}
            aria-label="Cerrar contratación"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 text-lg text-slate-300 transition hover:bg-white/10 disabled:opacity-40">×</button>
        </div>
        {stage === "review" && <>
          <h3 id="nerve-checkout-title" className="mt-2 text-xl font-bold text-white">{title}</h3>
          <p className="mt-2 text-sm text-slate-400">
            Tu consultorio contratará una suscripción recurrente. Revisa los datos
            antes de continuar al formulario seguro.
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
            El precio final, los impuestos y las condiciones aparecerán en el formulario de
            pago. NERVE habilitará Premium después de verificar la transacción.
            <a className="ml-1 text-teal-300 underline underline-offset-2"
              href="https://nervehealthsystems.com/legal/terminos" target="_blank" rel="noopener noreferrer">Términos y condiciones</a>
          </p>
          {message && <p role="alert" className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">{message}</p>}
          <div className="mt-6 flex gap-3">
            <button type="button" onClick={closeDialog}
              className="min-h-11 flex-1 rounded-xl border border-white/10 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-white/10">
              Volver
            </button>
            <button type="button" onClick={openPayment}
              disabled={working} className={primaryButton + " min-h-11 flex-[1.6]"}>
              Continuar al pago
            </button>
          </div>
        </>}
        {stage !== "review" && <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 id="nerve-checkout-title" className="text-xl font-bold text-white">{title}</h3>
              <p className="mt-1 text-sm text-slate-400">
                {new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(amount)} / {cycle}
              </p>
            </div>
            <span className="rounded-full border border-teal-500/25 bg-teal-500/10 px-3 py-1.5 text-xs font-semibold text-teal-200">
              {stage === "checkout" ? "Pago protegido" : "Validación de suscripción"}
            </span>
          </div>
          {stage === "checkout" && <p className="text-xs text-slate-400">
            Ingresa tus datos de pago en el formulario protegido. NERVE no almacena números de tarjeta.
          </p>}
          {(stage === "verifying" || stage === "completed") &&
            <p role="status" className="rounded-2xl border border-teal-500/20 bg-teal-500/10 p-4 text-sm text-teal-100">
              {message}
            </p>}
        </div>}
        {stage === "checkout" && <div className="relative mt-4 w-full overflow-hidden rounded-2xl border border-white/10 bg-[#101F31]">
          {checkoutLoading && <div role="status" aria-live="polite"
            className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[#101F31] text-center text-sm text-slate-100">
            <span className="h-9 w-9 animate-spin rounded-full border-2 border-teal-500/20 border-t-teal-400" aria-hidden="true"/>
            <span>Preparando el formulario de pago seguro…</span>
            {checkoutSlow && <span className="max-w-sm px-6 text-xs leading-relaxed text-amber-200">
              RevenueCat está tardando más de lo normal. No cierres ni repitas una compra si ya la confirmaste.
            </span>}
          </div>}
          <div ref={checkoutTargetRef} aria-label="Formulario de pago seguro RevenueCat"
            className="relative w-full bg-[#101F31]"
            style={{ height: "min(78dvh, 850px)", minHeight: "560px" }}/>
        </div>}
        {stage === "checkout" && <p className="mt-3 text-center text-xs text-slate-400">
          Los métodos de pago dependen del navegador: tarjeta, Apple Pay y Google Pay cuando estén disponibles.
        </p>}
        {stage === "completed" && <button type="button" onClick={closeDialog} disabled={working}
          className={primaryButton + " mt-5 w-full"}>Volver a NERVE</button>}
      </div>
    </div>}
  </div>;
}
