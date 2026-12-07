"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  UsersRound, CalendarDays, CheckCircle2, Clock3, ArrowRight, Plus, ClipboardList,
  Activity, TrendingUp, CalendarClock, ExternalLink,
} from "lucide-react";
import { usePortal, SectionHeader, ErrorNotice, EmptyState, navURL } from "@/components/autonomous/portal-layout";
import { api, type Patient, type Appointment, cardClass, prettyDateTime, primaryButton } from "@/components/autonomous/portal-api";

const DAYS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const dayStart=(d: Date)=>{ const o=new Date(d);o.setHours(0,0,0,0);return o; };
export default function AutonomousDashboard() {
  const { identity } = usePortal();
  const [patients,setPatients]=useState<Patient[]>([]);
  const [appointments,setAppointments]=useState<Appointment[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [renderReference]=useState(()=>Date.now());
  useEffect(()=>{
    const from=new Date();from.setDate(from.getDate()-7);from.setHours(0,0,0,0);
    const until=new Date();until.setDate(until.getDate()+31);until.setHours(0,0,0,0);
    Promise.all([
      api<Patient[]>("/api/nerve/patients?limit=250"),
      api<Appointment[]>("/api/nerve/appointments?from="+encodeURIComponent(from.toISOString())+
        "&to="+encodeURIComponent(until.toISOString())),
    ]).then(([p,a])=>{setPatients(p);setAppointments(a);})
      .catch(e=>setError(e instanceof Error?e.message:"No fue posible cargar el resumen"))
      .finally(()=>setLoading(false));
  },[]);
  const metrics=useMemo(()=>{
    const today=dayStart(new Date()).getTime();
    const todayA=appointments.filter(a=>dayStart(new Date(a.start_time)).getTime()===today);
    const completed=todayA.filter(a=>a.status==="completed"||a.status==="Completado").length;
    const pending=todayA.filter(a=>a.status==="scheduled"||a.status==="checked_in").length;
    return [
      {label:"Pacientes registrados",value:patients.length,caption:"En tu consultorio",icon:UsersRound,color:"text-teal-300",bg:"bg-teal-500/10"},
      {label:"Citas de hoy",value:todayA.length,caption:"Total del día",icon:CalendarDays,color:"text-blue-300",bg:"bg-blue-500/10"},
      {label:"Atendidas",value:completed,caption:"Consultas completadas",icon:CheckCircle2,color:"text-emerald-300",bg:"bg-emerald-500/10"},
      {label:"Por atender",value:pending,caption:"Programadas / en sala",icon:Clock3,color:"text-amber-300",bg:"bg-amber-500/10"},
    ];
  },[appointments,patients]);
  const upcoming=appointments.filter(a=>new Date(a.start_time).getTime()>=renderReference &&
    a.status!=="cancelled" && a.status!=="completed")
    .sort((a,b)=>new Date(a.start_time).getTime()-new Date(b.start_time).getTime()).slice(0,5);
  const activity=Array.from({length:7},(_,i)=>{
    const date=dayStart(new Date());date.setDate(date.getDate()-6+i);
    return {key:date.getTime(),day:DAYS[date.getDay()],
      count:appointments.filter(a=>dayStart(new Date(a.start_time)).getTime()===date.getTime()).length};
  });
  const top=Math.max(1,...activity.map(a=>a.count));
  const doctor=identity.profile.first_name || "doctor";
  return <div>
    <SectionHeader eyebrow="Resumen de actividad" title={"Hola, "+doctor+" 👋"}
      description="Tu consultorio al día. Gestiona citas, pacientes y expedientes desde un solo lugar."
      action={<Link href={navURL("agenda")+"?new=1"} className={primaryButton}><Plus size={17}/> Nueva cita</Link>} />
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {metrics.map(m=><div key={m.label} className={cardClass+" p-4 sm:p-5"}>
        <div className="mb-5 flex items-start justify-between gap-3">
          <p className="text-xs font-medium text-slate-400 sm:text-sm">{m.label}</p>
          <div className={"rounded-xl p-2.5 "+m.bg+" "+m.color}><m.icon size={20}/></div>
        </div>
        <p className="text-3xl font-bold tracking-tight text-white">{loading?"—":m.value}</p>
        <p className="mt-1 text-xs text-slate-500">{m.caption}</p>
      </div>)}
    </div>
    {error&&<div className="mt-5"><ErrorNotice message={error}/></div>}
    <div className="mt-6 grid gap-5 xl:grid-cols-[1.45fr_1fr]">
      <section className={cardClass+" p-5 sm:p-6"}>
        <div className="mb-6 flex items-center justify-between gap-2">
          <div><h2 className="text-lg font-semibold">Actividad semanal</h2>
            <p className="mt-1 text-xs text-slate-500">Citas programadas y atendidas por día</p></div>
          <TrendingUp size={20} className="text-teal-300"/>
        </div>
        <div className="flex h-48 items-end justify-between gap-3 border-b border-white/10 pb-3">
          {activity.map(a=><div key={a.key} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2">
            <p className="text-xs text-slate-400">{a.count||""}</p>
            <div className="flex h-[138px] w-full max-w-14 items-end rounded-t-lg bg-white/[0.025]">
              <div style={{height:Math.max(a.count>0?7:0,(a.count/top)*100)+"%"}}
                className={"w-full rounded-t-lg "+(a.key===dayStart(new Date()).getTime()?"bg-teal-400":"bg-teal-600/50")} />
            </div>
            <p className="text-xs font-medium text-slate-400">{a.day}</p>
          </div>)}
        </div>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <Link href={navURL("pacientes")} className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.025] p-3 hover:bg-white/[0.06]">
            <div className="rounded-lg bg-teal-500/10 p-2.5 text-teal-300"><UsersRound size={19}/></div>
            <span className="flex-1"><strong className="block text-sm">Directorio de pacientes</strong>
              <span className="text-xs text-slate-500">Registrar y consultar</span></span>
            <ArrowRight size={17} className="text-slate-500"/>
          </Link>
          <Link href={navURL("expedientes")} className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.025] p-3 hover:bg-white/[0.06]">
            <div className="rounded-lg bg-blue-500/10 p-2.5 text-blue-300"><ClipboardList size={19}/></div>
            <span className="flex-1"><strong className="block text-sm">Expedientes clínicos</strong>
              <span className="text-xs text-slate-500">Historial y notas médicas</span></span>
            <ArrowRight size={17} className="text-slate-500"/>
          </Link>
        </div>
      </section>
      <section className={cardClass+" p-5 sm:p-6"}>
        <div className="mb-5 flex items-center justify-between">
          <div><h2 className="text-lg font-semibold">Próximas consultas</h2>
            <p className="mt-1 text-xs text-slate-500">Tu agenda más cercana</p></div>
          <CalendarClock size={20} className="text-blue-300"/>
        </div>
        {loading?<p className="text-sm text-slate-500">Cargando agenda…</p>:
        upcoming.length?
          <div className="space-y-1">{upcoming.map(a=><Link key={a.id} href={navURL("agenda")}
            className="flex items-center gap-3 rounded-xl border-b border-white/[0.05] px-2 py-3.5 hover:bg-white/[0.04]">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 text-blue-300">
              <CalendarDays size={20}/>
            </div>
            <span className="min-w-0 flex-1">
              <strong className="block truncate text-sm font-semibold">{a.public_patient_name||"Consulta programada"}</strong>
              <span className="block text-xs text-slate-500">{prettyDateTime(a.start_time)}</span>
            </span><ArrowRight size={15} className="text-slate-600"/>
          </Link>)}</div>
        :<EmptyState title="Sin próximas consultas" description="Agenda una cita para comenzar a organizar tu jornada.">
          <Link className="text-sm font-medium text-teal-300 hover:underline" href={navURL("agenda")+"?new=1"}>Programar cita</Link>
        </EmptyState>}
        <Link href={navURL("agenda")} className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-teal-300 hover:text-teal-200">
          Ver agenda completa <ArrowRight size={16}/>
        </Link>
      </section>
    </div>
    <section className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-teal-500/15 bg-teal-500/[0.05] px-5 py-4">
      <div className="flex items-center gap-3">
        <Activity className="text-teal-300" size={22}/>
        <div><p className="text-sm font-semibold">Tu consultorio está conectado</p>
          <p className="text-xs text-slate-400">Tus pacientes y consultas se guardan en tu cuenta NERVE.</p></div>
      </div>
      <Link href={navURL("configuracion")} className="inline-flex items-center gap-2 text-sm font-semibold text-teal-200 hover:underline">
        Configurar consultorio <ExternalLink size={15}/>
      </Link>
    </section>
  </div>;
}
