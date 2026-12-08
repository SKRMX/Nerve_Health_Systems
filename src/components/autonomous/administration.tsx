"use client";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  Boxes, Plus, Save, PackageOpen, AlertTriangle, Wallet, TrendingUp, ChartNoAxesCombined,
  ShieldCheck, CheckCircle2, LockKeyhole, ArrowRight, UsersRound, CalendarDays, Info,
} from "lucide-react";
import { SectionHeader, FeatureGate, EmptyState, ErrorNotice, navURL, usePortal } from "./portal-layout";
import { NerveWebCheckout, type WebPeriod } from "./web-checkout";
import {
  api, bodyJson, inputClass, labelClass, cardClass, primaryButton, secondaryButton,
  mxn, prettyDate, type Inventory, type Expense, type Report,
} from "./portal-api";

export function InventoryPage() {
  const { allowed, identity }=usePortal();
  const [items,setItems]=useState<Inventory[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [success,setSuccess]=useState("");
  const [formOpen,setFormOpen]=useState(false);
  const [saving,setSaving]=useState(false);
  const [editingId,setEditingId]=useState<string|null>(null);
  const [name,setName]=useState("");
  const [sku,setSku]=useState("");
  const [stock,setStock]=useState("0");
  const [minimum,setMinimum]=useState("5");
  const [buy,setBuy]=useState("0");
  const [sell,setSell]=useState("0");
  async function refresh() { setItems(await api<Inventory[]>("/api/nerve/inventory")); }
  useEffect(()=>{void Promise.resolve().then(()=>refresh()).catch(e=>setError(e instanceof Error?e.message:"Error al cargar inventario")).finally(()=>setLoading(false));},[]);
  const save=async(e:FormEvent)=>{
    e.preventDefault();setSaving(true);setError("");setSuccess("");
    try {
      await api<Inventory>(editingId?"/api/nerve/inventory/"+encodeURIComponent(editingId):"/api/nerve/inventory",{
        method:editingId?"PATCH":"POST",body:bodyJson({name,sku,stock:Number(stock),min_stock_alert:Number(minimum),
          purchase_price:Number(buy),sale_price:Number(sell)}),
      });
      setFormOpen(false);setEditingId(null);setName("");setSku("");setStock("0");setBuy("0");setSell("0");
      await refresh();setSuccess("Producto guardado.");
    }catch(e){setError(e instanceof Error?e.message:"No se pudo guardar");}
    finally{setSaving(false);}
  };
  const low=items.filter(i=>i.stock<=i.min_stock_alert);
  const edit=(item:Inventory)=>{
    setEditingId(item.id);setName(item.name);setSku(item.sku||"");
    setStock(String(item.stock));setMinimum(String(item.min_stock_alert));
    setBuy(String(item.purchase_price));setSell(String(item.sale_price));
    setFormOpen(true);setError("");setSuccess("");
    window.scrollTo({top:0,behavior:"smooth"});
  };
  return <div>
    <SectionHeader eyebrow="Control de insumos" title="Inventario"
      description="Consulta existencias, alerta de mínimos y precios de tus productos clínicos."
      action={allowed("inventory.write")?<button onClick={()=>{setEditingId(null);setName("");setSku("");setStock("0");setMinimum("5");setBuy("0");setSell("0");setFormOpen(!formOpen);}} className={primaryButton}><Plus size={17}/> Nuevo producto</button>:undefined}/>
    {error&&<div className="mb-5"><ErrorNotice message={error}/></div>}
    {success&&<p className="mb-5 rounded-xl bg-teal-500/10 p-3 text-sm text-teal-200">{success}</p>}
    <div className="mb-5 grid gap-3 sm:grid-cols-3">
      {[
        ["Productos",items.length],["Unidades en existencia",items.reduce((n,item)=>n+item.stock,0)],
        ["Existencia baja",low.length],
      ].map(([name,value])=><div key={name} className={cardClass+" p-4"}>
        <p className="text-xs text-slate-400">{name}</p><p className="mt-2 text-2xl font-bold">{loading?"—":value}</p></div>)}
    </div>
    {formOpen&&allowed("inventory.write")&&<form onSubmit={save} className={cardClass+" mb-5 p-5 sm:p-6"}>
      <h3 className="mb-4 font-semibold">{editingId?"Editar producto":"Registrar producto"}</h3>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {([
          ["Producto",name,setName,"text",true],["Código / SKU",sku,setSku,"text",false],
          ["Existencias",stock,setStock,"number",true],["Stock mínimo",minimum,setMinimum,"number",true],
          ["Costo de compra",buy,setBuy,"number",true],["Precio de venta",sell,setSell,"number",true],
        ] as const).map(([label,value,setValue,type,required])=>
          <label className={labelClass} key={label}><span>{label}</span>
            <input className={inputClass} type={type} step={type==="number"?label.includes("Precio")||label.includes("Costo")?"0.01":"1":undefined}
              min={type==="number"?"0":undefined} required={required} value={value} onChange={e=>setValue(e.target.value)}/></label>)}
      </div>
      <div className="mt-5 flex gap-3"><button className={primaryButton} disabled={saving}><Save size={16}/>{saving?"Guardando…":editingId?"Guardar cambios":"Guardar producto"}</button>
        <button type="button" className={secondaryButton} onClick={()=>{setFormOpen(false);setEditingId(null);}}>Cancelar</button></div>
    </form>}
    <div className={cardClass+" overflow-hidden p-5 sm:p-6"}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Productos registrados</h2>
        {!allowed("inventory.write")&&<Link href={navURL("planes")} className="flex items-center gap-1.5 text-xs text-teal-300"><LockKeyhole size={13}/> Edición en Pro</Link>}
      </div>
      {loading?<p className="py-10 text-sm text-slate-400">Consultando inventario…</p>:
        items.length?<div className="overflow-x-auto"><table className="w-full min-w-[550px] text-left text-sm">
          <thead><tr className="border-b border-white/[0.09] text-xs text-slate-500">
            {["Producto","Código","Existencias","Precio",...(allowed("inventory.write")?["Acciones"]:[])].map(v=><th key={v} className="px-2 py-3 font-medium">{v}</th>)}
          </tr></thead>
          <tbody>{items.map(item=><tr className="border-b border-white/[0.06]" key={item.id}>
            <td className="px-2 py-4 font-semibold">{item.name}</td>
            <td className="px-2 py-4 text-slate-400">{item.sku||"—"}</td>
            <td className="px-2 py-4"><span className={item.stock<=item.min_stock_alert?"text-amber-300":"text-slate-200"}>
              {item.stock} {item.stock<=item.min_stock_alert&&<AlertTriangle size={14} className="inline"/>}</span></td>
            <td className="px-2 py-4 text-slate-300">{mxn(item.sale_price)}</td>
            {allowed("inventory.write")&&<td className="px-2 py-4">
              <button type="button" className="text-xs font-semibold text-teal-300 hover:underline" onClick={()=>edit(item)}>Editar</button>
            </td>}
          </tr>)}</tbody>
        </table></div>:<EmptyState title="Inventario sin registros" description="Los productos e insumos que agregues aparecerán en este directorio."/>}
    </div>
  </div>;
}

export function FinancePage() {
  const [expenses,setExpenses]=useState<Expense[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [message,setMessage]=useState("");
  const [saving,setSaving]=useState(false);
  const [formOpen,setFormOpen]=useState(false);
  const [concept,setConcept]=useState("");
  const [category,setCategory]=useState("Material");
  const [amount,setAmount]=useState("");
  const [date,setDate]=useState(()=>new Date().toISOString().slice(0,10));
  async function refresh(){setExpenses(await api<Expense[]>("/api/nerve/expenses"));}
  useEffect(()=>{void Promise.resolve().then(()=>refresh()).catch(e=>setError(e instanceof Error?e.message:"Error al cargar finanzas")).finally(()=>setLoading(false));},[]);
  async function save(e:FormEvent){
    e.preventDefault();setSaving(true);setError("");setMessage("");
    try {
      await api<Expense>("/api/nerve/expenses",{method:"POST",
        body:bodyJson({concept,category,amount:Number(amount),expense_date:date})});
      setConcept("");setAmount("");setFormOpen(false);await refresh();
      setMessage("Gasto registrado.");
    }catch(e){setError(e instanceof Error?e.message:"No se pudo guardar");}
    finally{setSaving(false);}
  }
  return <div>
    <SectionHeader eyebrow="Administración financiera" title="Finanzas" description="Registro interno de egresos y gastos de la clínica."
      action={<button type="button" className={primaryButton} onClick={()=>setFormOpen(!formOpen)}><Plus size={17}/> Registrar gasto</button>}/>
    {error&&<ErrorNotice message={error}/>}
    {message&&<p role="status" className="mt-3 rounded-xl bg-teal-500/10 p-3 text-sm text-teal-200">{message}</p>}
    <div className="mt-5 grid gap-4 sm:grid-cols-2">
      <div className={cardClass+" p-5"}><Wallet className="mb-4 text-teal-300" size={21}/>
        <p className="text-xs text-slate-400">Gastos registrados</p><p className="mt-2 text-3xl font-bold">{loading?"—":mxn(expenses.reduce((a,e)=>a+Number(e.amount),0))}</p></div>
      <div className={cardClass+" p-5"}><TrendingUp className="mb-4 text-blue-300" size={21}/>
        <p className="text-xs text-slate-400">Movimientos</p><p className="mt-2 text-3xl font-bold">{expenses.length}</p></div>
    </div>
    {formOpen&&<form onSubmit={save} className={cardClass+" mt-5 p-5"}>
      <h2 className="mb-4 font-semibold">Nuevo gasto</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={labelClass}><span>Concepto *</span><input required className={inputClass} value={concept} onChange={e=>setConcept(e.target.value)}/></label>
        <label className={labelClass}><span>Categoría *</span><input required className={inputClass} value={category} onChange={e=>setCategory(e.target.value)}/></label>
        <label className={labelClass}><span>Importe MXN *</span><input required type="number" min="0" step="0.01" className={inputClass} value={amount} onChange={e=>setAmount(e.target.value)}/></label>
        <label className={labelClass}><span>Fecha *</span><input required type="date" className={inputClass} value={date} onChange={e=>setDate(e.target.value)}/></label>
      </div>
      <div className="mt-5 flex gap-3"><button className={primaryButton} disabled={saving}><Save size={16}/>{saving?"Guardando…":"Guardar gasto"}</button>
        <button type="button" className={secondaryButton} onClick={()=>setFormOpen(false)}>Cancelar</button></div>
    </form>}
    <div className={cardClass+" mt-5 p-5"}>
      <h2 className="mb-4 text-lg font-semibold">Historial de egresos</h2>
      {loading?<p className="text-sm text-slate-400">Cargando…</p>:expenses.length?
        <div className="divide-y divide-white/[0.07]">{expenses.map(e=><div key={e.id} className="flex items-center justify-between gap-4 py-4">
          <div><p className="text-sm font-semibold">{e.concept}</p><p className="mt-1 text-xs text-slate-500">{e.category} · {prettyDate(e.expense_date+"T12:00:00")}</p></div>
          <p className="text-sm font-semibold text-white">{mxn(e.amount)}</p>
        </div>)}</div>:<EmptyState title="Sin movimientos" description="Los gastos que registres aparecerán aquí."/>}
      <p className="mt-5 flex items-center gap-2 text-xs leading-relaxed text-slate-500"><Info size={15}/> Los importes son registros internos, no movimientos bancarios conciliados ni pagos procesados por NERVE.</p>
    </div>
  </div>;
}

export function ReportsPage() {
  const [from,setFrom]=useState(()=>new Date(Date.now()-30*86400000).toISOString().slice(0,10));
  const [to,setTo]=useState(()=>new Date(Date.now()+86400000).toISOString().slice(0,10));
  const [report,setReport]=useState<Report|null>(null);
  const [error,setError]=useState("");
  const [loading,setLoading]=useState(true);
  useEffect(()=>{
    const start=new Date(from+"T00:00:00").toISOString();
    const end=new Date(to+"T00:00:00").toISOString();
    api<Report>("/api/nerve/reports/summary?from="+encodeURIComponent(start)+"&to="+encodeURIComponent(end))
      .then(setReport).catch(e=>setError(e instanceof Error?e.message:"No se pudo generar reporte"))
      .finally(()=>setLoading(false));
  },[from,to]);
  const {identity}=usePortal();
  return <div>
    <SectionHeader eyebrow="Inteligencia de consultorio" title="Reportes"
      description="Indicadores de atención y productividad basados en los registros de tu consulta."/>
    <div className={cardClass+" mb-5 flex flex-wrap gap-4 p-5"}>
      <label className={labelClass}><span>Desde</span><input type="date" value={from} max={to} onChange={e=>{setLoading(true);setError("");setFrom(e.target.value);}} className={inputClass}/></label>
      <label className={labelClass}><span>Hasta (exclusivo)</span><input type="date" value={to} min={from} onChange={e=>{setLoading(true);setError("");setTo(e.target.value);}} className={inputClass}/></label>
    </div>
    {error&&<ErrorNotice message={error}/>}
    {loading?<p className="text-sm text-slate-400">Calculando indicadores…</p>:report&&<>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {([
          ["Citas",report.total_appointments],
          ["Completadas",report.completed_appointments],
          ["Canceladas",report.cancelled_appointments],
          ["Pacientes atendidos",report.total_patients],
        ] as const).map(([label,val])=><div className={cardClass+" p-5"} key={label}>
          <p className="text-sm text-slate-400">{label}</p><p className="mt-4 text-3xl font-bold">{val}</p>
        </div>)}
      </div>
      <div className={cardClass+" mt-5 p-6"}>
        <h2 className="mb-4 text-lg font-semibold">Rendimiento de consultas</h2>
        <div className="mb-3 flex justify-between text-sm text-slate-400"><span>Tasa de atención</span><strong className="text-teal-200">{report.completion_rate===null?"Sin datos":report.completion_rate+"%"}</strong></div>
        <div className="h-3 overflow-hidden rounded-full bg-slate-800"><div className="h-full rounded-full bg-teal-500 transition-all" style={{width:(report.completion_rate||0)+"%"}}/></div>
        {report.doctors.map(d=><div className="mt-5 border-t border-white/[0.07] pt-4" key={d.id}>
          <div className="flex justify-between text-sm"><span>{d.name}</span><span className="text-slate-400">{d.completed}/{d.total} atendidas</span></div>
        </div>)}
        <p className="mt-5 text-xs text-slate-500">{identity.plan.tier==="clinic"?"El administrador de Clínica dispone además de un panel consolidado por médico.":"Los datos se limitan al médico de esta cuenta."}</p>
        {identity.plan.tier==="clinic"&&identity.profile.role==="admin"&&
          <Link href="/autonomous-clinic" className={primaryButton+" mt-4"}>Abrir administración de clínica <ArrowRight size={16}/></Link>}
      </div>
    </>}
  </div>;
}

export function PlanPage() {
  const {identity}=usePortal();
  const [period,setPeriod]=useState<WebPeriod>("monthly");
  const tiers=[
    {title:"NERVE Inicio",tier:"free",subtitle:"Esenciales para tu consulta",features:["Agenda y pacientes","Expedientes e historia clínica","Recetas básicas","Sin costes por cita interna"]},
    {title:"NERVE Profesional",tier:"professional",subtitle:"Herramientas para crecer",features:["Todo lo de Inicio","Página y reservas públicas gratuitas para pacientes","Videoconsulta y recordatorios cuando estén integrados","Inventario, archivos, finanzas y reportes"]},
    {title:"NERVE Clínica",tier:"clinic",subtitle:"Administración de equipos",features:["Todo lo de Profesional","Dashboard por médico","Gestión de colaboradores","Hasta 10 médicos activos"]},
  ];
  return <div>
    <SectionHeader eyebrow="Suscripciones" title="Tu plan NERVE"
      description="Elige el nivel de herramientas que necesita tu consultorio. Tu plan se activa automáticamente cuando NERVE verifica la suscripción."/>
    <div className="relative mb-7 overflow-hidden rounded-3xl border border-teal-500/20 bg-gradient-to-br from-[#142b3d] via-[#0e2234] to-[#091422] p-6 shadow-[0_16px_50px_-24px_rgba(0,180,160,0.25)] sm:p-7">
      <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-teal-400/[0.08] blur-3xl"/>
      <div className="relative flex flex-wrap items-center gap-4">
        <div className="rounded-2xl border border-teal-400/20 bg-teal-400/10 p-3.5 text-teal-300"><ShieldCheck size={26}/></div>
        <div><p className="text-xs font-semibold uppercase tracking-[0.15em] text-teal-300">Tu suscripción</p>
          <p className="mt-1 text-2xl font-bold text-white">{identity.plan.name}</p>
          <p className="mt-1 text-xs text-slate-400">Tus datos y expedientes permanecen contigo, independientemente del plan.</p>
        </div>
        <span className="ml-auto inline-flex items-center gap-2 rounded-full border border-teal-400/25 bg-teal-400/10 px-3.5 py-2 text-xs font-semibold text-teal-200">
          <CheckCircle2 size={15}/> Acceso verificado
        </span>
      </div>
    </div>
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 text-sm">
      <div className="flex items-center gap-3"><span className="font-semibold text-slate-200">Tu frecuencia de pago</span>
      <div className="inline-flex rounded-xl border border-white/10 bg-white/[0.035] p-1" role="group" aria-label="Periodicidad de suscripción">
        <button type="button" aria-pressed={period==="monthly"} onClick={()=>setPeriod("monthly")} className={"rounded-lg px-3 py-2 "+(period==="monthly"?"bg-teal-600 text-white":"text-slate-300 hover:text-white")}>Mensual</button>
        <button type="button" aria-pressed={period==="annual"} onClick={()=>setPeriod("annual")} className={"rounded-lg px-3 py-2 "+(period==="annual"?"bg-teal-600 text-white":"text-slate-300 hover:text-white")}>Anual</button>
      </div></div>
      <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-500/20 bg-teal-500/[0.08] px-3 py-2 text-xs font-medium text-teal-200">
        <CheckCircle2 size={13}/> Ahorra al elegir un plan anual
      </span>
    </div>
    <div className="grid gap-4 lg:grid-cols-3">
      {tiers.map(t=><article key={t.tier} className={
        cardClass+" relative flex flex-col overflow-hidden p-6 transition-colors "+
        (identity.plan.tier===t.tier?"border-teal-400/50 bg-teal-500/[0.055]":
          t.tier==="professional"?"border-teal-500/20 hover:border-teal-500/35":"hover:border-white/15")
      }>
        {t.tier==="professional"&&<div className="-mx-6 -mt-6 mb-5 border-b border-teal-400/15 bg-gradient-to-r from-teal-500/20 to-cyan-500/10 px-6 py-2 text-xs font-bold tracking-wide text-teal-200">
          Recomendado para consultorios
        </div>}
        <div className="flex items-start justify-between gap-3"><div>
          <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.14em] text-teal-300">
            {t.tier==="free"?"Para empezar":t.tier==="professional"?"Para tu crecimiento":"Para tu equipo"}
          </p>
          <h2 className="text-lg font-bold">{t.title}</h2><p className="mt-1 text-xs text-slate-400">{t.subtitle}</p></div>
          {identity.plan.tier===t.tier&&<CheckCircle2 size={20} className="text-teal-400"/>}</div>
        <p className="mt-4 text-2xl font-bold">{t.tier==="free"?"Gratis":t.tier==="professional"?(period==="monthly"?"$249 MXN/mes":"$2,490 MXN/año"):(period==="monthly"?"$1,999 MXN/mes":"$19,990 MXN/año")}</p>
        <p className="mt-1 text-xs text-slate-400">{t.tier==="professional"?(period==="monthly"?"O $2,490 MXN/año":"Equivale a $207.50 MXN al mes"):t.tier==="clinic"?(period==="monthly"?"O $19,990 MXN/año":"Equivale a $1,665.83 MXN al mes"):"Sin tarjeta ni periodo de prueba"}</p>
        {period==="annual"&&t.tier!=="free"&&<p className="mt-3 inline-flex w-fit items-center rounded-full border border-teal-500/20 bg-teal-500/10 px-2.5 py-1 text-[11px] font-semibold text-teal-200">
          {t.tier==="professional"?"Ahorra $498 MXN al año":"Ahorra $3,998 MXN al año"}
        </p>}
        <ul className="my-7 flex-1 space-y-3">{t.features.map(f=><li key={f} className="flex gap-2.5 text-sm text-slate-300">
          <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-teal-400"/>{f}</li>)}</ul>
        {t.tier==="free"?
          <p className="text-xs leading-relaxed text-slate-400">{identity.plan.tier==="free"?"Tu plan actual, sin tarjeta ni cargos.":"Las funciones gratuitas permanecen incluidas."}</p>:
          <NerveWebCheckout tier={t.tier as "professional"|"clinic"} period={period}/>}
        {identity.plan.tier===t.tier&&t.tier!=="free"&&<p className="mt-2 text-xs text-teal-200">Tu plan actual está verificado por el servidor.</p>}
      </article>)}
    </div>
    <div className="mt-6 rounded-xl border border-amber-500/15 bg-amber-500/[0.05] p-4 text-sm text-amber-200">
      <div className="flex gap-3"><Info size={20} className="shrink-0"/>
        <p>La contratación pública se habilitará cuando concluyan las pruebas del pago y la activación automática. La selección de planes se realiza aquí, en NERVE; los datos de tarjeta se procesan exclusivamente en el checkout seguro. Las funciones de Inicio y las citas internas siguen siendo gratuitas.</p>
      </div>
    </div>
  </div>;
}
