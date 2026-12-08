"use client";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";

type Doctor={ id:string; name:string; specialty:string|null;active:boolean;
  appointments:number;completed:number;cancelled:number;patients:number;
  recorded_payments:number;attendance_rate:number|null };
type Summary={appointments:number;completed:number;cancelled:number;recorded_payments:number;
  recorded_expenses:number;total_patients:number;doctors:number;
  active_doctors:number;active_receptionists:number};
type Report={from:string;to:string;summary:Summary;doctors:Doctor[]};
type TeamMember={id:string;first_name:string;last_name:string;email:string;
  role:"admin"|"doctor"|"receptionist"|"superadmin";active:boolean};
type TeamInvite={id:string;invited_email:string;role:"doctor"|"receptionist";
 expires_at:string;accepted_at:string|null;revoked_at:string|null};
const iso=(date:Date)=>date.toISOString().slice(0,10);
const mxn=(n:number)=>new Intl.NumberFormat("es-MX",{style:"currency",currency:"MXN"}).format(n);
export default function ClinicDashboard() {
  const [from,setFrom]=useState(()=>iso(new Date(Date.now()-30*86400000)));
  const [to,setTo]=useState(()=>iso(new Date(Date.now()+86400000)));
  const [report,setReport]=useState<Report|null>(null);
  const [error,setError]=useState("");
  const [loading,setLoading]=useState(true);
  const [staff,setStaff]=useState<TeamMember[]>([]);
  const [staffError,setStaffError]=useState("");
  const [savingMember,setSavingMember]=useState<string|null>(null);
  const [inviteEmail,setInviteEmail]=useState("");
  const [inviteRole,setInviteRole]=useState<"doctor"|"receptionist">("doctor");
  const [inviteLink,setInviteLink]=useState("");
  const [invites,setInvites]=useState<TeamInvite[]>([]);
  const [inviteError,setInviteError]=useState("");
  const [inviteLoading,setInviteLoading]=useState(false);
  const [revoking,setRevoking]=useState<string|null>(null);
  useEffect(()=>{
    const ac=new AbortController();
    async function load() {
      setLoading(true);setError("");setReport(null);
      try {
        const r=await fetch("/api/nerve/clinic/dashboard?from="+encodeURIComponent(from)+"&to="+encodeURIComponent(to),
          {credentials:"include",cache:"no-store",signal:ac.signal});
        if(r.status===401){window.location.replace("/autonomous-login");return;}
        const data=await r.json();
        if(!r.ok)throw new Error(data.error||"No se pudo cargar el reporte");
        setReport(data.data);
      }catch(e){if(!ac.signal.aborted)setError(e instanceof Error?e.message:"Error de conexión");}
      finally{if(!ac.signal.aborted)setLoading(false);}
    }
    void load();return()=>ac.abort();
  },[from,to]);
  useEffect(()=>{
    const abort=new AbortController();
    fetch("/api/nerve/team",{credentials:"include",cache:"no-store",signal:abort.signal})
      .then(async r=>{const payload=await r.json();if(!r.ok)throw new Error(payload.error||"No se pudo cargar el equipo");return payload;})
      .then(payload=>setStaff(payload.data||[]))
      .catch(e=>{if(!abort.signal.aborted)setStaffError(e instanceof Error?e.message:"Error al consultar personal");});
    return()=>abort.abort();
  },[]);
  async function refreshInvites(){
    const r=await fetch("/api/nerve/team/invitations",{credentials:"include",cache:"no-store"});
    const data=await r.json();
    if(!r.ok)throw new Error(data.error||"No se pudieron consultar las invitaciones");
    setInvites(data.data||[]);
  }
  useEffect(()=>{
    const ac=new AbortController();
    fetch("/api/nerve/team/invitations",{credentials:"include",cache:"no-store",signal:ac.signal})
      .then(async r=>{const data=await r.json();if(!r.ok)throw new Error(data.error||"Error al consultar invitaciones");return data;})
      .then(data=>setInvites(data.data||[]))
      .catch(e=>{if(!ac.signal.aborted)setInviteError(e instanceof Error?e.message:"Error de invitaciones");});
    return()=>ac.abort();
  },[]);
  async function inviteMember(e:FormEvent){
    e.preventDefault();setInviteLoading(true);setInviteError("");setInviteLink("");
    try{
      const r=await fetch("/api/nerve/team/invitations",{
        method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({email:inviteEmail,role:inviteRole}),
      });
      const data=await r.json();
      if(!r.ok)throw new Error(data.error||"No fue posible crear la invitación");
      setInviteLink(data.data.invite_url);setInviteEmail("");
      await refreshInvites();
    }catch(e){setInviteError(e instanceof Error?e.message:"Error al invitar");}
    finally{setInviteLoading(false);}
  }
  async function revokeInvite(id:string){
    setRevoking(id);setInviteError("");setInviteLink("");
    try{
      const r=await fetch("/api/nerve/team/invitations/"+encodeURIComponent(id),{
        method:"DELETE",credentials:"include",
      });
      const data=await r.json();
      if(!r.ok)throw new Error(data.error||"No se pudo revocar la invitación");
      await refreshInvites();
    }catch(e){setInviteError(e instanceof Error?e.message:"Error al revocar");}
    finally{setRevoking(null);}
  }
  async function changeMember(member:TeamMember) {
    if(savingMember || member.role==="admin" || member.role==="superadmin")return;
    setSavingMember(member.id);setStaffError("");
    try {
      const response=await fetch("/api/nerve/team/"+encodeURIComponent(member.id),{
        method:"PATCH",credentials:"include",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({active:!member.active}),
      });
      const payload=await response.json();
      if(!response.ok)throw new Error(payload.error||"No se pudo cambiar el estado");
      setStaff(previous=>previous.map(m=>m.id===member.id?{...m,active:!member.active}:m));
      // Aggregate totals update after state changes, never claim changes before a server ACK.
      const r=await fetch("/api/nerve/clinic/dashboard?from="+encodeURIComponent(from)+
        "&to="+encodeURIComponent(to),{credentials:"include",cache:"no-store"});
      if(r.ok)setReport((await r.json()).data);
    } catch(e) {
      setStaffError(e instanceof Error?e.message:"No se pudo actualizar el personal");
    } finally {setSavingMember(null);}
  }
  const values=report?[
    ["Citas",report.summary.appointments],["Completadas",report.summary.completed],
    ["Canceladas",report.summary.cancelled],["Médicos activos",report.summary.active_doctors],
    ["Pacientes",report.summary.total_patients],["Recepcionistas",report.summary.active_receptionists],
    ["Pagos registrados",mxn(report.summary.recorded_payments)],
    ["Gastos registrados",mxn(report.summary.recorded_expenses)]
  ]:[];
  return <main className="min-h-screen bg-[#07121d] px-5 py-10 text-white">
    <div className="mx-auto max-w-6xl space-y-7">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div><p className="text-sm font-semibold tracking-widest text-teal-300">NERVE · CLÍNICA</p>
          <h1 className="mt-2 text-3xl font-bold">Administración clínica</h1>
          <p className="mt-2 text-slate-400">Operación general y productividad por médico</p></div>
        <Link href="/autonomous-dashboard" className="rounded-xl border border-slate-600 px-4 py-2">Volver a inicio</Link>
      </header>
      <section className="flex flex-wrap items-end gap-4 rounded-2xl border border-white/10 bg-slate-900 p-5">
        <label className="text-sm">Desde
          <input type="date" value={from} max={to} onChange={e=>setFrom(e.target.value)}
            className="mt-2 block rounded-lg border border-slate-600 bg-slate-950 p-2 text-white"/></label>
        <label className="text-sm">Hasta (exclusivo)
          <input type="date" value={to} min={from} onChange={e=>setTo(e.target.value)}
            className="mt-2 block rounded-lg border border-slate-600 bg-slate-950 p-2 text-white"/></label>
        <p className="text-xs text-slate-400">Solo administración con plan Clínica verificado</p>
      </section>
      {loading&&<p role="status">Consultando información…</p>}
      {error&&<p role="alert" className="rounded-xl border border-amber-500/40 bg-amber-950/30 p-4 text-amber-200">{error}</p>}
      {report&&<>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {values.map(([name,value])=><div key={name} className="rounded-2xl border border-white/10 bg-slate-900 p-5">
            <p className="text-sm text-slate-400">{name}</p><p className="mt-3 text-2xl font-semibold">{value}</p>
          </div>)}
        </div>
        <section className="overflow-x-auto rounded-2xl border border-white/10 bg-slate-900">
          <h2 className="p-5 text-xl font-semibold">Resultados por médico</h2>
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-slate-800 text-slate-300"><tr>
              {["Médico","Estado","Citas","Atendidas","Canceladas","Pacientes únicos","Pagos registrados","Atención"].map(x=>
                <th key={x} className="px-4 py-3">{x}</th>)}
            </tr></thead>
            <tbody>{report.doctors.map(d=><tr key={d.id} className="border-t border-white/10">
              <td className="px-4 py-4"><strong>{d.name}</strong><p className="text-xs text-slate-400">{d.specialty||"Especialidad pendiente"}</p></td>
              <td className="px-4 py-4">{d.active?"Activo":"Inactivo"}</td>
              <td className="px-4 py-4">{d.appointments}</td>
              <td className="px-4 py-4">{d.completed}</td>
              <td className="px-4 py-4">{d.cancelled}</td>
              <td className="px-4 py-4">{d.patients}</td>
              <td className="px-4 py-4">{mxn(d.recorded_payments)}</td>
              <td className="px-4 py-4">{d.attendance_rate===null?"—":d.attendance_rate+"%"}</td>
            </tr>)}</tbody>
          </table>
          {!report.doctors.length&&<p className="p-5 text-slate-400">Sin profesionales vinculados.</p>}
        </section>
        <section className="rounded-2xl border border-white/10 bg-slate-900 p-5">
          <h2 className="text-xl font-semibold">Personal contratado y accesos</h2>
          <p className="mt-2 text-sm text-slate-400">Invita, activa o suspende colaboradores. Máximo 10 médicos activos contando al administrador.</p>
          <form onSubmit={e=>void inviteMember(e)} className="mt-5 space-y-3 rounded-xl border border-teal-500/20 bg-teal-950/10 p-4">
            <h3 className="font-semibold">Invitar a un colaborador</h3>
            <div className="grid gap-3 sm:grid-cols-[1fr_180px_auto] sm:items-end">
              <label className="text-sm">Correo verificado del invitado
                <input type="email" required maxLength={240} value={inviteEmail}
                  onChange={e=>setInviteEmail(e.target.value)} placeholder="doctor@clinica.com"
                  className="mt-1 block w-full rounded-lg border border-white/20 bg-slate-950 p-3 text-white"/>
              </label>
              <label className="text-sm">Rol
                <select value={inviteRole} onChange={e=>setInviteRole(e.target.value as "doctor"|"receptionist")}
                  className="mt-1 block w-full rounded-lg border border-white/20 bg-slate-950 p-3 text-white">
                  <option value="doctor">Médico</option><option value="receptionist">Recepción</option>
                </select>
              </label>
              <button disabled={inviteLoading} className="rounded-lg bg-teal-600 px-4 py-3 font-semibold disabled:opacity-60">
                {inviteLoading?"Creando…":"Crear enlace"}
              </button>
            </div>
            <p className="text-xs text-slate-400">Comparte el enlace directamente con el invitado. Solo su cuenta Google o Apple con correo verificado podrá aceptarlo. Caduca en 7 días y se utiliza una sola vez.</p>
            {inviteError&&<p role="alert" className="text-sm text-amber-300">{inviteError}</p>}
            {inviteLink&&<div className="space-y-2 rounded-lg border border-teal-500/30 p-3">
              <label className="block text-xs text-teal-300">Enlace privado (cópialo ahora; por seguridad no vuelve a mostrarse)
                <input readOnly value={inviteLink} onFocus={e=>e.target.select()}
                  className="mt-1 w-full rounded-lg border border-white/20 bg-slate-950 p-2 text-xs text-white"/>
              </label>
              <button type="button" className="rounded-lg border border-teal-400/50 px-3 py-2 text-sm text-teal-200"
                onClick={()=>void navigator.clipboard.writeText(inviteLink).catch(()=>setInviteError("Selecciona y copia el enlace manualmente."))}>Copiar enlace</button>
            </div>}
          </form>
          {invites.some(i=>!i.accepted_at&&!i.revoked_at)&&
            <div className="mt-5 space-y-2">
              <h3 className="font-semibold">Invitaciones pendientes</h3>
              {invites.filter(i=>!i.accepted_at&&!i.revoked_at).map(i=>
                <div key={i.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 py-2 text-sm">
                  <span>{i.invited_email} · {i.role==="doctor"?"Médico":"Recepción"} · Expira {new Date(i.expires_at).toLocaleDateString("es-MX")}</span>
                  <button type="button" disabled={revoking!==null} onClick={()=>void revokeInvite(i.id)}
                    className="text-rose-300 disabled:opacity-50">{revoking===i.id?"Revocando…":"Revocar"}</button>
                </div>)}
            </div>}
          {staffError&&<p role="alert" className="mt-4 text-amber-300">{staffError}</p>}
          <div className="mt-4 space-y-3">
            {staff.map(member=><div key={member.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 py-3">
              <div>
                <p className="font-medium">{member.first_name} {member.last_name}</p>
                <p className="text-sm text-slate-400">{member.email}</p>
                <p className="text-xs text-slate-400">{member.role==="admin"?"Administrador":member.role==="doctor"?"Médico":"Recepción"} · {member.active?"Activo":"Suspendido"}</p>
              </div>
              {(member.role==="doctor"||member.role==="receptionist")&&
                <button type="button" disabled={savingMember!==null}
                  onClick={()=>void changeMember(member)}
                  className="rounded-xl border border-teal-500/40 px-4 py-2 text-sm font-semibold text-teal-200 disabled:opacity-50">
                  {savingMember===member.id?"Guardando…":member.active?"Suspender acceso":"Activar acceso"}
                </button>}
            </div>)}
            {!staff.length&&!staffError&&<p className="text-sm text-slate-400">Sin integrantes para administrar.</p>}
          </div>
        </section>
        <p className="text-xs text-slate-400">Los pagos son registros internos; no equivalen a depósitos bancarios conciliados.</p>
      </>}
    </div>
  </main>;
}
