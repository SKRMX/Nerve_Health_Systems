"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  CalendarDays, ChevronLeft, ChevronRight, Clock, Plus, UserRound, CheckCircle2,
  XCircle, ClipboardCheck, Video, MapPin, Save, ListChecks,
} from "lucide-react";
import { SectionHeader, ErrorNotice, EmptyState, navURL, usePortal } from "./portal-layout";
import {
  api, bodyJson, type Appointment, type Patient, type Doctor, inputClass,
  labelClass, cardClass, primaryButton, secondaryButton, prettyDateTime, patientName,
} from "./portal-api";

const dayKey = (d:Date) => [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
const localValue = (date:Date)=>dayKey(date)+"T"+String(date.getHours()).padStart(2,"0")+":"+String(date.getMinutes()).padStart(2,"0");
function addDays(date:Date,amount:number) {
  const d = new Date(date); d.setDate(d.getDate()+amount); return d;
}
const DAYS=["domingo","lunes","martes","miércoles","jueves","viernes","sábado"];
const statusLabel: Record<string,string> = {
  scheduled:"Programada",checked_in:"En sala",completed:"Completada",cancelled:"Cancelada",
  "Programado":"Programada","En sala":"En sala","Completado":"Completada","Cancelado":"Cancelada",
};
export function Agenda() {
  const { identity }=usePortal();
  const [date,setDate]=useState(()=>dayKey(new Date()));
  const [appointments,setAppointments]=useState<Appointment[]>([]);
  const [patients,setPatients]=useState<Patient[]>([]);
  const [doctors,setDoctors]=useState<Doctor[]>([]);
  const [newOpen,setNewOpen]=useState(false);
  const [patientId,setPatientId]=useState("");
  const [doctorId,setDoctorId]=useState(identity.user.id);
  const [localStart,setLocalStart]=useState(()=>localValue(addDays(new Date(Date.now()+3600000),0)));
  const [duration,setDuration]=useState(30);
  const [title,setTitle]=useState("");
  const [notes,setNotes]=useState("");
  const [type,setType]=useState<"presencial"|"teleconsulta">("presencial");
  const [reminderConsent,setReminderConsent]=useState(false);
  const [saving,setSaving]=useState(false);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [success,setSuccess]=useState("");
  const [busyId,setBusyId]=useState<string|null>(null);

  const refresh=useCallback(async()=>{
    const d=new Date(date+"T00:00:00");
    const start=addDays(d,-7),end=addDays(d,33);
    const [appointments,patients,doctors]=await Promise.all([
      api<Appointment[]>("/api/nerve/appointments?from="+encodeURIComponent(start.toISOString())+
        "&to="+encodeURIComponent(end.toISOString())),
      api<Patient[]>("/api/nerve/patients?limit=250"),
      api<Doctor[]>("/api/nerve/doctors"),
    ]);
    setAppointments(appointments);setPatients(patients);setDoctors(doctors);
    setDoctorId(current=>doctors.some(doctor=>doctor.id===current)?current:(doctors[0]?.id||""));
  },[date]);
  useEffect(()=>{
    void Promise.resolve().then(()=>{setLoading(true);return refresh();}).catch(e=>setError(e instanceof Error?e.message:"Error al consultar agenda"))
      .finally(()=>setLoading(false));
  },[refresh]);
  useEffect(()=>{
    if(new URLSearchParams(window.location.search).get("new")==="1") {
      void Promise.resolve().then(()=>setNewOpen(true));
    }
  },[]);
  const selected=new Date(date+"T12:00:00");
  const monday=addDays(selected,-(selected.getDay()+6)%7);
  const week=Array.from({length:7},(_,i)=>addDays(monday,i));
  const forDay=(key:string)=>appointments.filter(a=>dayKey(new Date(a.start_time))===key)
    .sort((a,b)=>new Date(a.start_time).getTime()-new Date(b.start_time).getTime());
  const onDate=(value:string)=>{setDate(value);setError("");};
  const setStatus=async(a:Appointment,status:string)=>{
    setBusyId(a.id);setError("");setSuccess("");
    try {
      await api<Appointment>("/api/nerve/appointments/"+encodeURIComponent(a.id),{
        method:"PATCH",body:bodyJson({status}),
      });
      await refresh();
      setSuccess("Estado de la cita actualizado.");
    } catch(e){setError(e instanceof Error?e.message:"No fue posible actualizar la cita");}
    finally{setBusyId(null);}
  };
  const create=async(e:FormEvent)=>{
    e.preventDefault();setError("");setSuccess("");setSaving(true);
    try {
      const start=new Date(localStart);
      if(!Number.isFinite(start.getTime())||start.getTime()<Date.now()-60000)
        throw Error("Selecciona una fecha y hora futura.");
      if(!patientId) throw Error("Selecciona un paciente.");
      const end=new Date(start.getTime()+duration*60000);
      await api<Appointment>("/api/nerve/appointments",{
        method:"POST",
        body:bodyJson({patient_id:patientId,doctor_id:doctorId,
          start_time:start.toISOString(),end_time:end.toISOString(),
          appointment_type:type,notes,title,reminder_consent:reminderConsent}),
      });
      setDate(dayKey(start));setNewOpen(false);setNotes("");setTitle("");setReminderConsent(false);
      setSuccess("Cita programada correctamente.");
      await refresh();
    }catch(e){setError(e instanceof Error?e.message:"No se pudo registrar la cita");}
    finally{setSaving(false);}
  };
  const dayAppointments=forDay(date);
  const dateRange=week.map(d=>dayKey(d));
  const totals=appointments.filter(a=>dateRange.includes(dayKey(new Date(a.start_time))));
  return <div>
    <SectionHeader eyebrow="Organización clínica" title="Agenda de consultas"
      description="Gestiona las citas de tus pacientes y actualiza su estado en tiempo real."
      action={<button type="button" className={primaryButton} onClick={()=>setNewOpen(!newOpen)}>
        <Plus size={17}/> Nueva cita</button>}/>
    {error&&<div className="mb-5"><ErrorNotice message={error}/></div>}
    {success&&<p role="status" className="mb-5 rounded-xl border border-teal-500/20 bg-teal-500/10 p-3 text-sm text-teal-200">{success}</p>}
    <div className="mb-6 grid gap-3 sm:grid-cols-3">
      {[
        ["Esta semana",totals.length],
        ["Por atender",totals.filter(a=>["scheduled","checked_in"].includes(a.status)).length],
        ["Completadas",totals.filter(a=>a.status==="completed").length],
      ].map(([name,value])=><div key={name} className={cardClass+" p-4"}>
        <p className="text-xs text-slate-400">{name}</p>
        <p className="mt-2 text-2xl font-bold">{loading?"—":value}</p>
      </div>)}
    </div>
    {newOpen&&<form onSubmit={create} className={cardClass+" mb-6 p-5 sm:p-6"}>
      <h2 className="mb-5 text-lg font-semibold">Programar una cita</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <label className={labelClass}><span>Paciente *</span>
          <select className={inputClass} value={patientId} onChange={e=>setPatientId(e.target.value)} required>
            <option value="">Seleccionar paciente</option>
            {patients.map(p=><option key={p.id} value={p.id}>{patientName(p)}</option>)}
          </select>
          {!patients.length&&<Link className="text-teal-300 hover:underline" href={navURL("pacientes")}>Registrar paciente primero</Link>}
        </label>
        <label className={labelClass}><span>Médico *</span>
          <select className={inputClass} required value={doctorId} onChange={e=>setDoctorId(e.target.value)}>
            {doctors.map(d=><option key={d.id} value={d.id}>{d.first_name} {d.last_name}</option>)}
          </select>
        </label>
        <label className={labelClass}><span>Fecha y hora *</span>
          <input required type="datetime-local" className={inputClass} value={localStart}
            onChange={e=>setLocalStart(e.target.value)}/></label>
        <label className={labelClass}><span>Duración</span>
          <select className={inputClass} value={duration} onChange={e=>setDuration(Number(e.target.value))}>
            {[15,20,30,45,60,90,120].map(m=><option value={m} key={m}>{m} minutos</option>)}
          </select></label>
        <label className={labelClass}><span>Modalidad</span>
          <select className={inputClass} value={type} onChange={e=>setType(e.target.value as typeof type)}>
            <option value="presencial">Presencial</option>
            {identity.plan.capabilities["video.consultation"]&&<option value="teleconsulta">Teleconsulta (Premium)</option>}
          </select></label>
        <label className={labelClass}><span>Motivo de consulta</span>
          <input className={inputClass} maxLength={200} placeholder="Consulta general…" value={title}
            onChange={e=>setTitle(e.target.value)}/></label>
      </div>
      <label className={labelClass+" mt-4"}><span>Notas internas</span>
        <textarea rows={2} maxLength={3000} className={inputClass} value={notes} onChange={e=>setNotes(e.target.value)}/></label>
      {identity.plan.capabilities["reminders.automated"]&&<label className="mt-4 flex items-start gap-3 rounded-xl border border-teal-500/20 bg-teal-500/5 p-4 text-sm text-slate-200">
        <input type="checkbox" className="mt-1 h-4 w-4 accent-teal-500" checked={reminderConsent} onChange={e=>setReminderConsent(e.target.checked)}/>
        <span><strong>El paciente aceptó recibir recordatorios por correo.</strong><span className="mt-1 block text-xs text-slate-400">Marca esta casilla solo si cuentas con su consentimiento. El sistema enviará los avisos únicamente cuando la función esté habilitada.</span></span>
      </label>}
      <p className="mt-3 text-xs text-slate-500">Las citas se registran en NERVE. El envío de recordatorios externos requiere configurar su integración.</p>
      <div className="mt-5 flex gap-3">
        <button type="submit" disabled={saving||!patients.length||!doctors.length} className={primaryButton}>
          <Save size={16}/>{saving?"Guardando…":"Guardar cita"}</button>
        <button type="button" className={secondaryButton} onClick={()=>setNewOpen(false)}>Cancelar</button>
      </div>
    </form>}
    <section className={cardClass+" p-5 sm:p-6"}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Calendario semanal</h2>
        <div className="flex items-center gap-2">
          <button aria-label="Semana anterior" type="button" className={secondaryButton} onClick={()=>onDate(dayKey(addDays(selected,-7)))}><ChevronLeft size={17}/></button>
          <input type="date" className={inputClass+" max-w-43"} value={date} onChange={e=>onDate(e.target.value)}/>
          <button aria-label="Semana siguiente" type="button" className={secondaryButton} onClick={()=>onDate(dayKey(addDays(selected,7)))}><ChevronRight size={17}/></button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {week.map(day=>{
          const key=dayKey(day),today=dayKey(new Date()),active=key===date;
          return <button type="button" key={key} onClick={()=>onDate(key)}
            className={"flex flex-col items-center gap-1 rounded-xl border px-1 py-3 transition "+(active?"border-teal-500/40 bg-teal-500/15 text-teal-100":"border-white/[0.06] bg-[#0b1627] hover:bg-white/[0.06]")}>
            <span className="text-[10px] uppercase text-slate-500">{DAYS[day.getDay()].slice(0,3)}</span>
            <span className={"text-base font-bold "+(key===today?"text-teal-300":"")}>{day.getDate()}</span>
            <span className="text-[10px] text-slate-500">{forDay(key).length} citas</span>
          </button>;
        })}
      </div>
      <div className="mt-6 flex items-center gap-2 border-b border-white/[0.07] pb-4">
        <CalendarDays size={18} className="text-teal-300"/>
        <h3 className="font-semibold capitalize">{DAYS[selected.getDay()]} {selected.toLocaleDateString("es-MX",{day:"numeric",month:"long",year:"numeric"})}</h3>
      </div>
      {loading?<p className="py-8 text-sm text-slate-400">Cargando agenda…</p>:
        dayAppointments.length?<div className="divide-y divide-white/[0.065]">{dayAppointments.map(a=><article key={a.id}
          className="flex flex-wrap items-start justify-between gap-4 py-4">
          <div className="flex gap-3">
            <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-teal-500/10 text-teal-200">
              <Clock size={16}/><span className="mt-0.5 text-[10px] font-semibold">{new Date(a.start_time).toLocaleTimeString("es-MX",{hour:"2-digit",minute:"2-digit"})}</span>
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-semibold">{a.public_patient_name||a.patient_first_name+" "+a.patient_last_name||"Paciente"}</h4>
              <p className="text-xs text-slate-400">{a.title||"Consulta general"}</p>
              <p className="flex items-center gap-1 text-xs text-slate-500">
                {a.appointment_type==="teleconsulta"?<Video size={13}/>:<MapPin size={13}/>}
                {a.appointment_type==="teleconsulta"?"Teleconsulta":"Presencial"} · {statusLabel[a.status]||a.status}
              </p>
              <Link className="inline-block pt-1 text-xs font-semibold text-teal-300 hover:underline" href={navURL("pacientes")+"?paciente="+encodeURIComponent(a.patient_id)}>
                Abrir expediente
              </Link>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {["scheduled","checked_in"].includes(a.status)&&<>
              {a.status==="scheduled"&&<button type="button" disabled={busyId===a.id}
                onClick={()=>void setStatus(a,"checked_in")} className={secondaryButton}><ListChecks size={15}/> En sala</button>}
              <button type="button" disabled={busyId===a.id}
                onClick={()=>void setStatus(a,"completed")} className={secondaryButton}><CheckCircle2 size={15}/> Completar</button>
              <button type="button" disabled={busyId===a.id}
                onClick={()=>{if(window.confirm("¿Cancelar esta cita?"))void setStatus(a,"cancelled");}}
                className={secondaryButton+" text-red-300"}><XCircle size={15}/> Cancelar</button>
            </>}
          </div>
        </article>)}</div>:
        <div className="mt-5"><EmptyState title="No hay consultas este día" description="Selecciona otra fecha o programa una nueva cita.">
          <button type="button" className={primaryButton} onClick={()=>setNewOpen(true)}><Plus size={16}/> Nueva cita</button>
        </EmptyState></div>}
    </section>
  </div>;
}
