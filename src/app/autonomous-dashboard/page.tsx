"use client";
import { useCallback,useEffect,useState } from "react";
import { authClient } from "@/lib/autonomous/auth-client";
import Link from "next/link";

type Clinic={id:string;name:string;subscription_tier:string};
type Plan={name:string;tier:"free"|"professional"|"clinic"};
type Profile={id:string;first_name:string;last_name:string;role:string};
type Patient={id:string;first_name:string;last_name:string;phone:string|null;created_at:string};

export default function AutonomousDashboard(){
  const [profile,setProfile]=useState<Profile|null>(null);
  const [clinic,setClinic]=useState<Clinic|null>(null);
  const [plan,setPlan]=useState<Plan|null>(null);
  const [patients,setPatients]=useState<Patient[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [name,setName]=useState("");
  const [lastName,setLastName]=useState("");
  const [phone,setPhone]=useState("");
  const load=useCallback(async()=>{
    const me=await fetch("/api/nerve/me",{credentials:"include",cache:"no-store"});
    if(me.status===401){window.location.replace("/autonomous-login");return;}
    if(!me.ok)throw new Error("No se pudo verificar la sesión");
    const user=await me.json();
    if(user.onboarding_required){window.location.replace("/autonomous-register");return;}
    setProfile(user.profile);setClinic(user.clinic);setPlan(user.plan??null);
    const r=await fetch("/api/nerve/patients",{credentials:"include",cache:"no-store"});
    if(!r.ok)throw new Error("No se pudieron cargar pacientes");
    const data=await r.json();setPatients(data.data||[]);
  },[]);
  useEffect(()=>{load().catch(e=>setError(e.message)).finally(()=>setLoading(false));},[load]);
  const add=async(e:React.FormEvent)=>{
    e.preventDefault();setError("");
    try{
      const r=await fetch("/api/nerve/patients",{method:"POST",credentials:"include",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({first_name:name,last_name:lastName,phone})});
      const data=await r.json();
      if(!r.ok)throw new Error(data.error||"No se pudo crear el paciente");
      setName("");setLastName("");setPhone("");await load();
    }catch(e){setError(e instanceof Error?e.message:"Error de registro");}
  };
  const logout=async()=>{
    await authClient.signOut();window.location.replace("/autonomous-login");
  };
  return (
    <main className="min-h-screen bg-[#050b14] text-white px-5 py-10">
      <div className="mx-auto max-w-4xl">
        <div className="flex flex-wrap justify-between gap-4 items-start">
          <div>
            <h1 className="text-3xl font-bold">NERVE · Backend autónomo</h1>
            <p className="text-slate-400 mt-2">{clinic?.name||"Clínica"} · {profile?.first_name} {profile?.last_name}</p>
            <p className="text-teal-300 mt-2 text-sm">Plan verificado: {plan?.name||"NERVE Inicio"}</p>
            {plan?.tier==="clinic"&&profile?.role==="admin"&&
              <Link href="/autonomous-clinic" className="inline-block mt-4 rounded-xl bg-teal-700 px-4 py-2 font-semibold">Dashboard de Clínica</Link>}
          </div>
          <button onClick={logout} className="border border-slate-700 px-4 py-2 rounded-lg">Cerrar sesión</button>
        </div>
        {loading&&<p className="mt-10">Cargando datos…</p>}
        {error&&<p role="alert" className="text-red-300 mt-5">{error}</p>}
        {!loading&&profile&&<div className="grid md:grid-cols-2 gap-5 mt-10">
          <form onSubmit={add} className="rounded-2xl p-6 bg-slate-900 space-y-4">
            <h2 className="text-xl font-semibold">Registrar paciente</h2>
            {[
              {label:"Nombre",value:name,change:setName,req:true},
              {label:"Apellidos",value:lastName,change:setLastName,req:true},
              {label:"Teléfono",value:phone,change:setPhone,req:false},
            ].map(f=><label className="block" key={f.label}>
              <span className="text-sm text-slate-400">{f.label}</span>
              <input required={f.req} value={f.value} onChange={e=>f.change(e.target.value)}
                className="mt-1 w-full p-3 rounded-xl bg-slate-950 border border-slate-700"/>
            </label>)}
            <button className="w-full bg-teal-700 hover:bg-teal-600 py-3 rounded-xl">Guardar paciente</button>
          </form>
          <section className="rounded-2xl p-6 bg-slate-900">
            <h2 className="text-xl font-semibold mb-3">Pacientes ({patients.length})</h2>
            {!patients.length&&<p className="text-slate-400">No hay pacientes registrados todavía.</p>}
            <ul className="space-y-3">{patients.map(p=>(
              <li className="border-b border-slate-800 pb-3" key={p.id}>
                <strong>{p.first_name} {p.last_name}</strong>
                <p className="text-sm text-slate-400">{p.phone||"Sin teléfono"}</p>
              </li>
            ))}</ul>
          </section>
        </div>}
      </div>
    </main>
  );
}
