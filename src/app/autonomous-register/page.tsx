"use client";
import { useEffect,useState } from "react";
import { authClient } from "@/lib/autonomous/auth-client";

type ResponseData = { onboarding_required?:boolean; profile?:{id:string}; error?:string };
export default function AutonomousRegister() {
  const [loading,setLoading]=useState(true);
  const [submitting,setSubmitting]=useState(false);
  const [error,setError]=useState("");
  const [clinicName,setClinicName]=useState("");
  const [fullName,setFullName]=useState("");
  const [specialty,setSpecialty]=useState("");
  const [license,setLicense]=useState("");
  useEffect(()=>{
    fetch("/api/nerve/me",{credentials:"include",cache:"no-store"})
      .then(async r=>{
        if(r.status===401) {window.location.replace("/autonomous-login");return null;}
        return await r.json() as ResponseData;
      }).then(data=>{
        if(data?.profile){window.location.replace("/autonomous-dashboard");return;}
        if(data?.error)setError(data.error);
      }).catch(()=>setError("No pudimos verificar tu sesión")).finally(()=>setLoading(false));
  },[]);
  const register=async(e:React.FormEvent)=>{
    e.preventDefault();setSubmitting(true);setError("");
    try{
      const response=await fetch("/api/nerve/clinics/register",{
        method:"POST",credentials:"include",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({clinic_name:clinicName,full_name:fullName,
          specialty,license_number:license}),
      });
      const data=await response.json();
      if(!response.ok) throw new Error(data.error||"No se pudo crear la clínica");
      window.location.replace("/autonomous-dashboard");
    }catch(e) {
      setError(e instanceof Error?e.message:"No fue posible registrar la clínica");
      setSubmitting(false);
    }
  };
  const logout=async()=>{await authClient.signOut();window.location.replace("/autonomous-login");};
  return (
    <main className="min-h-screen bg-[#050b14] text-white flex items-center justify-center p-5">
      <form onSubmit={register} className="w-full max-w-xl border border-slate-700 bg-slate-900 p-7 rounded-3xl space-y-5">
        <h1 className="text-2xl font-semibold">Configurar mi clínica</h1>
        <p className="text-sm text-slate-400">Tu identidad ya está verificada. Creamos una clínica nueva en el sistema autónomo de NERVE.</p>
        {loading?<p>Verificando sesión…</p>:<>
          {[
            {name:"Nombre de la clínica",value:clinicName,action:setClinicName,required:true},
            {name:"Nombre del profesional",value:fullName,action:setFullName,required:true},
            {name:"Especialidad",value:specialty,action:setSpecialty,required:false},
            {name:"Cédula profesional",value:license,action:setLicense,required:false},
          ].map(item=>(
            <label key={item.name} className="block">
              <span className="text-sm text-slate-300">{item.name}</span>
              <input required={item.required} value={item.value}
                onChange={e=>item.action(e.target.value)} maxLength={160}
                className="block w-full mt-2 bg-slate-950 border border-slate-700 rounded-xl px-4 py-3"/>
            </label>
          ))}
          {error&&<p role="alert" className="text-red-300 text-sm">{error}</p>}
          <button disabled={submitting} className="w-full py-3 rounded-xl bg-teal-600 font-semibold disabled:opacity-60">
            {submitting?"Creando clínica…":"Crear clínica y continuar"}
          </button>
          <button type="button" onClick={logout} className="w-full py-2 text-sm text-slate-400">Cambiar cuenta</button>
        </>}
      </form>
    </main>
  );
}
