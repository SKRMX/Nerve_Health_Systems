"use client";
import { use, useEffect, useState } from "react";
import Link from "next/link";

type Doctor = {
  user_id:string;full_name:string;specialty:string;clinic_name:string;
  teleconsulta_enabled:boolean;payment_mode:string;payment_required:boolean;
};
type Availability = {
  doctor:Doctor;timezone:string;duration:number;
  availableSlotsByDay:Record<string,string[]>;
};
export default function PublicMedicalBooking({params}:{params:Promise<{slug:string}>}){
  const {slug}=use(params);
  const [data,setData]=useState<Availability|null>(null);
  const [selectedSlot,setSelectedSlot]=useState("");
  const [visitType,setVisitType]=useState("presencial");
  const [name,setName]=useState("");
  const [phone,setPhone]=useState("");
  const [email,setEmail]=useState("");
  const [loading,setLoading]=useState(true);
  const [submitting,setSubmitting]=useState(false);
  const [error,setError]=useState("");
  const [booking,setBooking]=useState<{booking_id:string;start_time:string}|null>(null);
  useEffect(()=>{
    setLoading(true);
    fetch("/api/nerve/public/availability?slug="+encodeURIComponent(slug),
      {cache:"no-store"})
      .then(async r=>{
        const result=await r.json();
        if(!r.ok)throw new Error(result.error||"No encontramos a este médico");
        setData(result);setError("");
      }).catch(e=>setError(e.message)).finally(()=>setLoading(false));
  },[slug]);
  const formatted=(iso:string,fmt:Intl.DateTimeFormatOptions)=>{
    try{return new Intl.DateTimeFormat("es-MX",{
      ...fmt,timeZone:data?.timezone||"America/Mexico_City",
    }).format(new Date(iso));}
    catch{return iso;}
  };
  const submit=async(e:React.FormEvent)=>{
    e.preventDefault();setError("");
    if(!selectedSlot){setError("Selecciona un horario disponible");return;}
    setSubmitting(true);
    try{
      const response=await fetch("/api/nerve/public/book",{
        method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({slug,start_time:selectedSlot,name,phone,email,
          appointment_type:visitType}),
      });
      const result=await response.json();
      if(!response.ok)throw new Error(result.error||"No se pudo reservar la cita");
      setBooking(result);
    }catch(e){
      setError(e instanceof Error?e.message:"Ocurrió un error");
      setSubmitting(false);
    }
  };
  return (
    <main className="min-h-screen bg-[#050b14] text-white px-4 py-12">
      <div className="max-w-4xl mx-auto">
        <header className="flex justify-between items-center mb-9">
          <Link href="/" className="text-xl tracking-[0.15em] font-bold">NERVE</Link>
          <span className="text-xs text-slate-400">Reserva médica en línea</span>
        </header>
        {loading&&<p className="py-20 text-center text-slate-400">Consultando disponibilidad…</p>}
        {error&&<p className="border border-red-400/20 bg-red-900/10 p-4 rounded-xl text-red-300 mb-6" role="alert">{error}</p>}
        {data&&<div className="space-y-5">
          <section className="rounded-3xl p-6 md:p-8 border border-white/10 bg-slate-900/70">
            <p className="text-sm text-teal-300 mb-2">{data.doctor.clinic_name}</p>
            <h1 className="text-3xl font-semibold">{data.doctor.full_name}</h1>
            <p className="text-slate-400 mt-2">{data.doctor.specialty||"Atención médica"}</p>
          </section>
          {booking?<section className="rounded-3xl bg-slate-900 p-8 border border-teal-500/30">
            <h2 className="text-2xl font-semibold">Tu cita está registrada</h2>
            <p className="mt-3 text-slate-300">Fecha: {formatted(booking.start_time,
              {dateStyle:"full",timeStyle:"short"})}</p>
            <p className="mt-3 text-xs text-slate-400">
              Identificador de reserva: {booking.booking_id}
            </p>
            <p className="text-sm text-slate-400 mt-5">
              Guarda esta confirmación. Las instrucciones adicionales se enviarán a tus medios de contacto
              cuando la clínica tenga configuradas las notificaciones.
            </p>
          </section>:<form onSubmit={submit} className="grid md:grid-cols-2 gap-5">
            <div className="bg-slate-900 border border-white/10 rounded-3xl p-6">
              <h2 className="text-xl font-semibold mb-5">Elige una fecha y horario</h2>
              {Object.entries(data.availableSlotsByDay).length===0?
              <p className="text-slate-400">No encontramos horarios disponibles en los próximos 14 días.</p>:
              <div className="max-h-[520px] overflow-y-auto space-y-6">
                {Object.entries(data.availableSlotsByDay).map(([day,slots])=><section key={day}>
                  <h3 className="mb-3 capitalize text-slate-300">{formatted(slots[0],{dateStyle:"full"})}</h3>
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {slots.map(slot=><button key={slot} type="button"
                      onClick={()=>setSelectedSlot(slot)}
                      aria-pressed={slot===selectedSlot}
                      className={`rounded-lg text-sm p-2 border ${slot===selectedSlot?
                        "bg-teal-700 border-teal-500":"border-slate-700 hover:border-teal-600"}`}>
                      {formatted(slot,{hour:"2-digit",minute:"2-digit"})}
                    </button>)}
                  </div>
                </section>)}
              </div>}
            </div>
            <div className="bg-slate-900 border border-white/10 rounded-3xl p-6 space-y-4">
              <h2 className="text-xl font-semibold">Datos para tu reserva</h2>
              {data.doctor.teleconsulta_enabled&&<fieldset className="flex gap-5">
                <legend className="text-sm text-slate-400 mb-3">Modalidad</legend>
                <label><input type="radio" name="type" checked={visitType==="presencial"}
                  onChange={()=>setVisitType("presencial")}/> Presencial</label>
                <label><input type="radio" name="type" checked={visitType==="teleconsulta"}
                  onChange={()=>setVisitType("teleconsulta")}/> Videollamada</label>
              </fieldset>}
              {[
                {label:"Nombre completo",value:name,change:setName,type:"text"},
                {label:"Teléfono",value:phone,change:setPhone,type:"tel"},
                {label:"Correo electrónico (opcional)",value:email,change:setEmail,type:"email"},
              ].map((field,i)=><label key={field.label} className="block">
                <span className="text-sm text-slate-300">{field.label}</span>
                <input type={field.type} value={field.value} required={i<2}
                  onChange={e=>field.change(e.target.value)}
                  maxLength={200}
                  className="mt-1 block w-full rounded-xl border border-slate-700 bg-slate-950 p-3"/>
              </label>)}
              <p className="text-xs text-slate-400">
                Tu información se utilizará para gestionar esta cita en la clínica.
              </p>
              {data.doctor.payment_required||data.doctor.payment_mode!=="ninguno"?
                <p className="text-amber-300 text-sm">Las reservas con pago se habilitarán cuando termine la migración.</p>:null}
              <button type="submit" disabled={!selectedSlot||submitting||data.doctor.payment_required
                ||data.doctor.payment_mode!=="ninguno"}
                className="bg-teal-600 hover:bg-teal-500 disabled:opacity-50 py-3 w-full rounded-xl font-semibold">
                {submitting?"Registrando cita…":"Confirmar reserva"}
              </button>
            </div>
          </form>}
        </div>}
      </div>
    </main>
  );
}
