"use client";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  Save, ExternalLink, CalendarDays, Globe, Settings2, Clock, CheckCircle2,
  Copy, Info, UserRound, BriefcaseMedical, MapPin,
} from "lucide-react";
import { SectionHeader, ErrorNotice, EmptyState, usePortal, PremiumExplainer } from "./portal-layout";
import {
  api, bodyJson, inputClass, labelClass, cardClass, primaryButton,
  secondaryButton, type DoctorProfile,
} from "./portal-api";

type SettingsFields = {
  clinic_name:string;full_name:string;specialty:string;license_number:string;
  university:string;bio:string;clinic_address:string;clinic_city:string;
  clinic_state:string;clinic_phone:string;clinic_email:string;slug:string;
  presencial_price:string;booking_enabled:boolean;email_reminders_enabled:boolean;duration:number;
  days:Record<string,{active:boolean;start:string;end:string}>;
};
const week=["Domingo","Lunes","Martes","Miércoles","Jueves","Viernes","Sábado"];
const defaultDays=Object.fromEntries(week.map((_,i)=>[
  String(i),{active:i>0&&i<6,start:"09:00",end:"18:00"},
])) as SettingsFields["days"];
function makeForm(profile:DoctorProfile):SettingsFields{
  const schedule=profile.schedule_settings||{};
  return {
    clinic_name:profile.clinic_name||"",full_name:profile.full_name||"",
    specialty:profile.specialty||"",license_number:profile.license_number||"",
    university:profile.university||"",bio:profile.bio||"",
    clinic_address:profile.clinic_address||"",clinic_city:profile.clinic_city||"",
    clinic_state:profile.clinic_state||"",clinic_phone:profile.clinic_phone||"",
    clinic_email:profile.clinic_email||"",slug:profile.slug||"",
    presencial_price:String(profile.presencial_price||0),booking_enabled:Boolean(profile.booking_enabled),
    email_reminders_enabled:Boolean(profile.email_reminders_enabled),
    duration:schedule.duration||30,
    days:Object.fromEntries(week.map((_,i)=>[String(i),{
      ...(defaultDays[String(i)]),
      ...(schedule.days?.[String(i)]||{}),
    }])) as SettingsFields["days"],
  };
}
export function ConfigurationPage() {
  const {identity,refresh,allowed}=usePortal();
  const [initial,setInitial]=useState<DoctorProfile|null>(null);
  const [form,setForm]=useState<SettingsFields|null>(null);
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const [success,setSuccess]=useState("");
  const [premiumPreview,setPremiumPreview]=useState<string|null>(null);
  const admin=identity.profile.role==="admin";
  useEffect(()=>{
    if(identity.profile.role==="receptionist"){
      void Promise.resolve().then(()=>setLoading(false));
      return;
    }
    api<DoctorProfile>("/api/nerve/doctor/profile").then(profile=>{
      setInitial(profile);setForm(makeForm(profile));
    }).catch(e=>setError(e instanceof Error?e.message:"No se pudo cargar la configuración"))
      .finally(()=>setLoading(false));
  },[identity.profile.role]);
  async function save(e:FormEvent) {
    e.preventDefault();
    if(!form) return;
    setSaving(true);setError("");setSuccess("");
    try {
      const payload={
        ...(admin?{clinic_name:form.clinic_name}:{}),
        full_name:form.full_name,specialty:form.specialty,
        license_number:form.license_number,university:form.university,
        bio:form.bio,clinic_address:form.clinic_address,
        clinic_city:form.clinic_city,clinic_state:form.clinic_state,
        clinic_phone:form.clinic_phone,clinic_email:form.clinic_email,
        slug:form.slug.trim().toLowerCase()||null,
        presencial_price:Number(form.presencial_price),
        schedule_settings:{...(initial?.schedule_settings||{}),duration:Number(form.duration),days:form.days},
        booking_enabled:form.booking_enabled && allowed("public.booking"),
        email_reminders_enabled:form.email_reminders_enabled && allowed("reminders.automated"),
      };
      const updated=await api<DoctorProfile>("/api/nerve/doctor/profile",{
        method:"PATCH",body:bodyJson(payload),
      });
      setInitial(updated);setForm(makeForm(updated));
      await refresh();
      setSuccess("Configuración guardada correctamente en tu cuenta.");
    }catch(e){setError(e instanceof Error?e.message:"No fue posible guardar la configuración");}
    finally{setSaving(false);}
  }
  if(identity.profile.role==="receptionist") return <div>
    <SectionHeader eyebrow="Cuenta y consultorio" title="Configuración"
      description="La edición del perfil médico está reservada a profesionales autorizados."/>
    <div className={cardClass+" p-6 text-sm text-slate-400"}>
      Tu cuenta de recepción puede gestionar pacientes y citas. Solicita al administrador
      del consultorio cualquier cambio en los datos profesionales o la agenda pública.
    </div>
  </div>;
  const bookingURL=form?.slug?"https://app.nervehealthsystems.com/autonomous-doctor/"+form.slug:"";
  return <div>
    <SectionHeader eyebrow="Preferencias del consultorio" title="Configuración"
      description="Completa tu información profesional, horarios y enlace de reservas. Los cambios quedan vinculados a tu cuenta."/>
    {loading?<p className="text-sm text-slate-400">Cargando tu perfil médico…</p>:
      error&&!form?<ErrorNotice message={error}/>:form&&<form onSubmit={save} className="space-y-5">
        {error&&<ErrorNotice message={error}/>}
        {success&&<p role="status" className="flex items-center gap-2 rounded-xl border border-teal-500/20 bg-teal-500/10 px-4 py-3 text-sm text-teal-200"><CheckCircle2 size={18}/>{success}</p>}
        <section className={cardClass+" p-5 sm:p-6"}>
          <h2 className="mb-1 flex items-center gap-2 text-lg font-semibold"><UserRound size={20} className="text-teal-300"/> Datos profesionales</h2>
          <p className="mb-5 text-xs text-slate-500">Información que podrás usar para identificar tu consulta.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            {([
              ["full_name","Nombre profesional",true],["specialty","Especialidad",true],
              ["license_number","Cédula profesional",true],["university","Universidad",false],
              ["clinic_phone","Teléfono del consultorio",false],["clinic_email","Correo del consultorio",false],
              ["clinic_address","Dirección",false],["clinic_city","Ciudad",false],
              ["clinic_state","Estado",false],
            ] as const).map(([key,label,required])=><label key={key} className={labelClass}>
              <span>{label}{required?" *":""}</span>
              <input required={form.booking_enabled&&required} className={inputClass}
                value={form[key]} maxLength={500} onChange={e=>setForm({...form,[key]:e.target.value})}/>
            </label>)}
            {admin&&<label className={labelClass}><span>Nombre del consultorio</span>
              <input required className={inputClass} value={form.clinic_name} maxLength={160}
                onChange={e=>setForm({...form,clinic_name:e.target.value})}/></label>}
          </div>
          <label className={labelClass+" mt-4"}><span>Descripción profesional</span>
            <textarea rows={3} maxLength={2500} className={inputClass} value={form.bio}
              onChange={e=>setForm({...form,bio:e.target.value})}/></label>
        </section>
        <section className={cardClass+" p-5 sm:p-6"}>
          <h2 className="mb-1 flex items-center gap-2 text-lg font-semibold"><CalendarDays size={20} className="text-blue-300"/> Horarios de atención</h2>
          <p className="mb-5 text-xs text-slate-500">Define los días y horas disponibles para reservas en línea.</p>
          <label className={labelClass+" mb-5 max-w-xs"}><span>Duración de las citas</span>
            <select className={inputClass} value={form.duration} onChange={e=>setForm({...form,duration:Number(e.target.value)})}>
              {[15,20,30,45,60,90,120].map(m=><option key={m} value={m}>{m} minutos</option>)}
            </select>
          </label>
          <div className="space-y-2">{week.map((name,i)=>{
            const day=form.days[String(i)];
            const setDay=(part:Partial<typeof day>)=>setForm({...form,days:{
              ...form.days,[String(i)]:{...day,...part},
            }});
            return <div key={i} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.055] bg-[#0b1627] px-4 py-3">
              <label className="flex min-w-[130px] items-center gap-3 text-sm font-medium">
                <input type="checkbox" className="h-4 w-4 accent-teal-500" checked={day.active}
                  onChange={e=>setDay({active:e.target.checked})}/>{name}
              </label>
              {day.active?<div className="flex flex-wrap items-center gap-2">
                <input aria-label={"Inicio "+name} type="time" required value={day.start} className={inputClass+" w-32"}
                  onChange={e=>setDay({start:e.target.value})}/>
                <span className="text-xs text-slate-500">a</span>
                <input aria-label={"Fin "+name} type="time" required value={day.end} className={inputClass+" w-32"}
                  onChange={e=>setDay({end:e.target.value})}/>
              </div>:<span className="text-xs text-slate-500">Sin atención</span>}
            </div>;
          })}</div>
        </section>
        <section className={cardClass+" p-5 sm:p-6"}>
          <h2 className="mb-1 flex items-center gap-2 text-lg font-semibold"><Globe size={20} className="text-teal-300"/> Página pública de reservas</h2>
          <p className="mb-5 text-xs leading-relaxed text-slate-500">Tu enlace estará visible cuando completes tus datos profesionales y actives las reservas.</p>
          <label className={labelClass+" max-w-lg"}><span>Enlace personalizado</span>
            <div className="flex items-stretch overflow-hidden rounded-xl border border-white/10 bg-[#0c1727]">
              <span className="hidden items-center border-r border-white/10 px-3 text-xs text-slate-500 md:flex">app.nervehealthsystems.com/autonomous-doctor/</span>
              <input className="min-w-0 flex-1 bg-transparent px-3 py-3 text-sm text-white outline-none" placeholder="doctor-apellido"
                pattern="[a-z0-9-]{3,100}" title="Letras minúsculas, números o guiones (3-100)"
                value={form.slug} onChange={e=>setForm({...form,slug:e.target.value.toLowerCase().replace(/[^a-z0-9-]/g,"")})}/>
            </div>
          </label>
          {!allowed("public.booking")&&<button type="button" onClick={()=>setPremiumPreview("public.booking")} className="mt-4 rounded-xl border border-teal-500/25 bg-teal-500/10 px-4 py-3 text-left text-sm text-teal-200 hover:bg-teal-500/20">🔒 Descubre cómo funcionan las reservas públicas Premium</button>}
          <div className="mt-3 flex flex-wrap gap-2">{([ ["video.consultation","Videoconsultas"], ["reminders.automated","Recordatorios automáticos"] ] as const).filter(([feature])=>!allowed(feature)).map(([feature,label])=><button key={feature} type="button" onClick={()=>setPremiumPreview(feature)} className="rounded-xl border border-white/10 px-3 py-2 text-xs text-slate-300 hover:bg-white/10">🔒 {label}</button>)}</div>
          <label className="mt-5 flex items-center gap-3 text-sm font-medium text-slate-300">
            <input type="checkbox" className="h-4 w-4 accent-teal-500" checked={form.booking_enabled && allowed("public.booking")} disabled={!allowed("public.booking")}
              onChange={e=>setForm({...form,booking_enabled:e.target.checked})}/>
            Publicar página de reservas (Profesional o Clínica)
          </label>
          <div className="mt-5 rounded-xl border border-white/10 bg-white/[0.025] p-4">
            <label className="flex items-center gap-3 text-sm font-medium text-slate-200">
              <input type="checkbox" className="h-4 w-4 accent-teal-500"
                disabled={!allowed("reminders.automated")}
                checked={form.email_reminders_enabled && allowed("reminders.automated")}
                onChange={e=>setForm({...form,email_reminders_enabled:e.target.checked})}/>
              Activar recordatorios por correo (Premium)
            </label>
            <p className="mt-2 text-xs leading-relaxed text-slate-400">Se enviarán únicamente si el paciente da su consentimiento al reservar. Disponible cuando el servicio esté habilitado. Nunca enviamos recordatorios retroactivos.</p>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            {bookingURL&&allowed("public.booking")&&<a href={bookingURL} target="_blank" rel="noopener noreferrer" className={secondaryButton}>
              <ExternalLink size={16}/> Ver página de reservas</a>}
            {bookingURL&&allowed("public.booking")&&<button type="button" className={secondaryButton} onClick={async()=>{
              try {await navigator.clipboard.writeText(bookingURL);setSuccess("Enlace copiado al portapapeles.");}
              catch {setError("Copia manualmente el enlace de reservas.");}
            }}><Copy size={16}/> Copiar enlace</button>}
          </div>
          <p className="mt-4 flex items-center gap-2 text-xs text-slate-500"><Info size={15}/>
            Las reservas públicas requieren plan Premium. Tus pacientes podrán reservar gratuitamente con correo y teléfono, hasta dos reservas por día. No se cobran anticipos ni comisiones por reservar.
          </p>
        </section>
        {premiumPreview&&<PremiumExplainer feature={premiumPreview} close={()=>setPremiumPreview(null)}/>}
        <div className="sticky bottom-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-teal-500/20 bg-[#091725]/95 p-4 shadow-xl backdrop-blur-xl">
          <span className="text-xs text-slate-400">Los cambios se guardan cuando pulsas el botón.</span>
          <button type="submit" disabled={saving} className={primaryButton}><Save size={17}/>{saving?"Guardando…":"Guardar configuración"}</button>
        </div>
      </form>}
  </div>;
}
