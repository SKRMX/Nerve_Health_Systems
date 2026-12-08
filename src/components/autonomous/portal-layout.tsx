"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import {
  LayoutDashboard, CalendarDays, UsersRound, ClipboardList, FileText, Boxes,
  Wallet, ChartNoAxesCombined, Settings2, ShieldCheck, LogOut, Menu, X,
  ChevronRight, LockKeyhole, Stethoscope, ArrowUpRight, BadgeCheck,
} from "lucide-react";
import { authClient } from "@/lib/autonomous/auth-client";
import { type Identity } from "./portal-api";

type PortalValue = {
  identity: Identity;
  refresh: () => Promise<void>;
  allowed: (feature: string) => boolean;
};
const Context = createContext<PortalValue | null>(null);
function canUse(identity: Identity, feature: string): boolean {
  const role = identity.profile.role;
  const byRole: Record<string, string[]> = {
    "finance.advanced": ["admin"],
    "reports.advanced": ["admin", "doctor"],
    "inventory.write": ["admin", "doctor"],
    "profile.branding": ["admin", "doctor"],
    "clinic.dashboard": ["admin"],
    "team.view": ["admin"],
  };
  return Boolean(identity.plan.capabilities?.[feature]) &&
    (!byRole[feature] || byRole[feature].includes(role));
}
export function usePortal() {
  const value = useContext(Context);
  if (!value) throw new Error("NERVE portal context missing");
  return value;
}

type MenuItem = { path: string; label: string; icon: typeof LayoutDashboard; feature?: string };
const items: MenuItem[] = [
  { path: "", label: "Inicio", icon: LayoutDashboard },
  { path: "agenda", label: "Agenda", icon: CalendarDays },
  { path: "pacientes", label: "Pacientes", icon: UsersRound },
  { path: "expedientes", label: "Expedientes", icon: ClipboardList },
  { path: "recetas", label: "Recetas", icon: FileText },
  { path: "inventario", label: "Inventario", icon: Boxes, feature: "inventory.read" },
  { path: "finanzas", label: "Finanzas", icon: Wallet, feature: "finance.advanced" },
  { path: "reportes", label: "Reportes", icon: ChartNoAxesCombined, feature: "reports.advanced" },
  { path: "configuracion", label: "Configuración", icon: Settings2 },
  { path: "planes", label: "Mi plan", icon: ShieldCheck },
];
export const navURL = (path: string) => "/autonomous-dashboard" + (path ? "/" + path : "");
function Sidebar({ identity, onNavigate, signOut, pathname }: {
  identity: Identity; onNavigate: () => void; signOut: () => Promise<void>; pathname: string;
}) {
  const clinicAdmin = identity.plan.tier === "clinic" && identity.profile.role === "admin";
  return <div className="flex h-full min-h-0 flex-col">
    <div className="flex items-center gap-3 border-b border-white/[0.06] px-5 py-6">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-teal-500/20 bg-teal-500/10">
        <Image src="/logo_nerve.svg" alt="NERVE" width={28} height={28} />
      </div>
      <div className="min-w-0">
        <div className="text-lg font-bold tracking-[0.16em] text-white">NERVE</div>
        <div className="text-[10px] font-medium tracking-[0.12em] text-teal-300">HEALTH SYSTEMS</div>
      </div>
    </div>
    <div className="space-y-1 px-3 pt-6">
      <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">Consultorio</p>
      {items.map(item => {
        const href = navURL(item.path);
        const active = pathname === href;
        const locked = item.feature ? !canUse(identity, item.feature) : false;
        const Icon = item.icon;
        return <Link key={item.path} href={href} onClick={onNavigate}
          aria-current={active ? "page" : undefined}
          className={"flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition " +
            (active ? "border border-teal-400/15 bg-teal-500/12 font-semibold text-teal-200" :
              "text-slate-400 hover:bg-white/[0.045] hover:text-white")}>
          <Icon size={19} strokeWidth={active ? 2.2 : 1.8} />
          <span className="flex-1">{item.label}</span>
          {locked && <LockKeyhole size={13} className="text-slate-600" />}
          {active && <ChevronRight size={14} />}
        </Link>;
      })}
      {clinicAdmin && <Link href="/autonomous-clinic" onClick={onNavigate}
        className="mt-2 flex items-center gap-3 rounded-xl border border-teal-500/15 bg-teal-500/10 px-3 py-3 text-sm font-semibold text-teal-200 hover:bg-teal-500/20">
        <Stethoscope size={19} /><span className="flex-1">Administrar clínica</span><ArrowUpRight size={15} />
      </Link>}
    </div>
    <div className="mt-auto px-3 pb-5 pt-4">
      <div className="mb-3 rounded-2xl border border-white/[0.07] bg-[#111d30] p-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-teal-300">
          <BadgeCheck size={14} />{identity.plan.name}
        </div>
        <p className="mt-1 truncate text-xs text-slate-500">{identity.clinic.name}</p>
        <Link href={navURL("planes")} onClick={onNavigate} className="mt-3 block text-xs font-medium text-teal-200 hover:underline">Ver mi plan</Link>
      </div>
      <Link href="/autonomous-account" onClick={onNavigate}
        className="mb-1 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-400 hover:bg-white/[0.05] hover:text-white">
        Mi cuenta y privacidad
      </Link>
      <button type="button" onClick={() => void signOut()}
        className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-400 hover:bg-white/[0.05] hover:text-white">
        <LogOut size={18} /> Cerrar sesión
      </button>
      <p className="mt-3 px-3 text-[10px] text-slate-600">NERVE · Plataforma clínica segura</p>
    </div>
  </div>;
}

export function PortalLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [identity, setIdentity] = useState<Identity | null>(null);
  const [loadError, setLoadError] = useState("");
  const [mobile, setMobile] = useState(false);
  const [loading, setLoading] = useState(true);

  async function refresh() {
    const response = await fetch("/api/nerve/me", { credentials: "include", cache: "no-store" });
    if (response.status === 401) {
      window.location.replace("/autonomous-login");
      return;
    }
    if (!response.ok) throw new Error("No se pudo verificar tu sesión y consultorio");
    const me = await response.json() as Identity;
    if (me.onboarding_required) {
      window.location.replace("/autonomous-register");
      return;
    }
    setIdentity(me);
  }
  useEffect(() => {
    let mounted = true;
    void Promise.resolve().then(refresh).catch(error => { if (mounted) setLoadError(error instanceof Error ? error.message : "Error al verificar sesión"); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, []);
  const signOut = async () => {
    await authClient.signOut();
    window.location.replace("/autonomous-login");
  };

  if (!identity) return <main className="flex min-h-screen items-center justify-center bg-[#060e19] px-6 text-slate-200">
    <div className="max-w-sm space-y-4 text-center">
      <Image src="/logo_nerve.svg" alt="NERVE" width={60} height={60} className="mx-auto" />
      <h1 className="text-2xl font-bold tracking-widest">NERVE</h1>
      <p className="text-sm text-slate-400" role={loadError ? "alert" : "status"}>
        {loadError || (loading ? "Preparando tu consultorio…" : "Verificando acceso…")}
      </p>
      {loadError && <button type="button" onClick={() => window.location.reload()}
        className="rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold">Reintentar</button>}
    </div>
  </main>;

  const value: PortalValue = {
    identity, refresh, allowed: (feature: string) => canUse(identity, feature),
  };
  const section = items.find(item => navURL(item.path) === pathname)?.label ?? "Mi consultorio";
  return <Context.Provider value={value}>
    <div className="flex min-h-screen bg-[#060e19] text-white">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-white/[0.065] bg-[#091322] lg:block">
        <Sidebar identity={identity} pathname={pathname} onNavigate={() => setMobile(false)} signOut={signOut} />
      </aside>
      {mobile && <div className="fixed inset-0 z-50 lg:hidden">
        <button type="button" className="absolute inset-0 bg-black/75" aria-label="Cerrar menú" onClick={() => setMobile(false)} />
        <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-[#091322] shadow-2xl">
          <button type="button" onClick={() => setMobile(false)} aria-label="Cerrar" className="absolute right-3 top-4 z-10 p-2 text-slate-400">
            <X size={22}/>
          </button>
          <Sidebar identity={identity} pathname={pathname} onNavigate={() => setMobile(false)} signOut={signOut} />
        </aside>
      </div>}
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex h-[75px] items-center justify-between border-b border-white/[0.065] bg-[#080f1c]/95 px-5 backdrop-blur-xl md:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button type="button" aria-label="Abrir menú" onClick={() => setMobile(true)}
              className="rounded-xl p-2 text-slate-300 hover:bg-white/10 lg:hidden"><Menu size={22}/></button>
            <div>
              <p className="text-xs text-slate-500">Mi consultorio <span className="mx-1 text-slate-700">/</span></p>
              <p className="truncate text-sm font-semibold sm:text-base">{section}</p>
            </div>
          </div>
          <div className="flex min-w-0 items-center gap-3">
            <div className="hidden max-w-[240px] text-right sm:block">
              <p className="truncate text-sm font-semibold">{identity.profile.first_name} {identity.profile.last_name}</p>
              <p className="truncate text-[11px] text-slate-400">{identity.clinic.name}</p>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-full border border-teal-500/30 bg-teal-600/20 text-xs font-bold text-teal-100">
              {[identity.profile.first_name?.[0], identity.profile.last_name?.[0]].filter(Boolean).join("").toUpperCase() || "N"}
            </div>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1500px] px-5 pb-20 pt-7 sm:px-8 sm:pt-9">{children}</main>
      </div>
    </div>
  </Context.Provider>;
}

export function SectionHeader({ eyebrow, title, description, action }: {
  eyebrow?: string; title: string; description?: string; action?: ReactNode;
}) {
  return <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
    <div>
      {eyebrow && <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-teal-400">{eyebrow}</p>}
      <h1 className="text-2xl font-bold tracking-tight text-white sm:text-[30px]">{title}</h1>
      {description && <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-400">{description}</p>}
    </div>
    {action}
  </div>;
}
export function ErrorNotice({ message }: { message: string }) {
  return message ? <p role="alert" className="rounded-xl border border-amber-500/25 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">{message}</p> : null;
}
export function EmptyState({ title, description, children }: {
  title: string; description: string; children?: ReactNode;
}) {
  return <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] px-6 py-14 text-center">
    <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-500/10 text-teal-300"><ClipboardList size={23}/></div>
    <p className="font-semibold text-slate-200">{title}</p>
    <p className="mx-auto mt-2 max-w-sm text-sm text-slate-400">{description}</p>
    {children && <div className="mt-5">{children}</div>}
  </div>;
}
export function FeatureGate({ feature, children }: { feature: string; children: ReactNode }) {
  const { allowed } = usePortal();
  if (allowed(feature)) return <>{children}</>;
  return <div className="mx-auto max-w-lg rounded-2xl border border-teal-500/20 bg-[#111d30] p-8 text-center">
    <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-500/10 text-teal-300"><LockKeyhole size={27}/></div>
    <h2 className="text-xl font-bold">Disponible en un plan superior</h2>
    <p className="mt-3 text-sm leading-relaxed text-slate-400">Esta función necesita una suscripción vigente y un rol con permiso. Tus pacientes y expedientes permanecen disponibles en NERVE Inicio.</p>
    <Link href={navURL("planes")} className="mt-6 inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold hover:bg-teal-500">Consultar planes <ChevronRight size={16}/></Link>
  </div>;
}
