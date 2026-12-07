"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  Plus, Search, UserRound, Mail, Phone, ArrowLeft, Save, X, CalendarDays,
  FileText, ClipboardList, Paperclip, Pill, ChevronRight, Upload, CheckCircle2,
  Clock3, Pencil, ArrowRight,
} from "lucide-react";
import { usePortal, SectionHeader, ErrorNotice, EmptyState, navURL } from "./portal-layout";
import {
  api, bodyJson, cardClass, inputClass, labelClass, primaryButton, secondaryButton,
  prettyDate, prettyDateTime, patientName,
  type Patient, type MedicalRecord, type Prescription, type Attachment,
} from "./portal-api";

type PatientForm = { first_name: string; last_name: string; email: string; phone: string; birth_date: string };
const emptyPatient: PatientForm = { first_name:"",last_name:"",email:"",phone:"",birth_date:"" };
type Medication = { medication: string; dosage: string; instructions: string };
const blankMedicine = (): Medication => ({medication:"",dosage:"",instructions:""});
type PatientTab = "historial" | "recetas" | "archivos";

export function PatientDirectory() {
  const { identity } = usePortal();
  const [patients,setPatients]=useState<Patient[]>([]);
  const [search,setSearch]=useState("");
  const [selected,setSelected]=useState<Patient|null>(null);
  const [showNew,setShowNew]=useState(false);
  const [form,setForm]=useState<PatientForm>(emptyPatient);
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [tab,setTab]=useState<PatientTab>("historial");

  const load=useCallback(async(q:string)=>{
    const response=await api<Patient[]>("/api/nerve/patients?limit=250&q="+encodeURIComponent(q));
    setPatients(response);
    return response;
  },[]);
  useEffect(()=>{
    let active=true;
    setLoading(true);
    const timer=setTimeout(()=>{
      load(search).catch(e=>{if(active)setError(e instanceof Error?e.message:"No se pudo cargar pacientes");})
        .finally(()=>{if(active)setLoading(false);});
    },search?280:0);
    return()=>{active=false;clearTimeout(timer);};
  },[search,load]);
  useEffect(()=>{
    const p=new URLSearchParams(window.location.search).get("paciente");
    if(!p) return;
    const requestedTab=new URLSearchParams(window.location.search).get("tab");
    if(requestedTab==="recetas"||requestedTab==="archivos")setTab(requestedTab);
    if(!/^[a-f0-9-]{36}$/i.test(p)) return;
    api<Patient>("/api/nerve/patients/"+encodeURIComponent(p))
      .then(result=>{setSelected(result);setShowNew(false);})
      .catch(()=>{});
  },[]);
  const open=(patient:Patient, tab:PatientTab="historial")=>{
    setSelected(patient);setTab(tab);setShowNew(false);setError("");setNotice("");
    window.history.replaceState(null,"",navURL("pacientes")+"?paciente="+encodeURIComponent(patient.id));
  };
  const back=()=>{
    setSelected(null);setNotice("");setError("");
    window.history.replaceState(null,"",navURL("pacientes"));
  };
  const create=async(e:FormEvent)=>{
    e.preventDefault();setSaving(true);setError("");setNotice("");
    try{
      const created=await api<Patient>("/api/nerve/patients",{
        method:"POST",body:bodyJson({
          ...form,
          email:form.email||null,phone:form.phone||null,birth_date:form.birth_date||null,
        }),
      });
      setForm(emptyPatient);setSearch("");setShowNew(false);
      await load("");open(created);
      setNotice("Paciente registrado correctamente en tu cuenta.");
    }catch(e){setError(e instanceof Error?e.message:"No fue posible guardar el paciente");}
    finally{setSaving(false);}
  };
  return <div>
    <SectionHeader eyebrow="Gestión de pacientes"
      title={selected?"Expediente del paciente":"Pacientes"}
      description={selected?"Información personal e historial clínico vinculados a tu cuenta.":"Directorio y expedientes clínicos de tu consultorio."}
      action={selected?<button type="button" onClick={back} className={secondaryButton}><ArrowLeft size={17}/> Volver al directorio</button>
      :<button type="button" onClick={()=>{setShowNew(x=>!x);setError("");}} className={primaryButton}>
        <Plus size={17}/> Nuevo paciente</button>}/>
    {error&&<div className="mb-5"><ErrorNotice message={error}/></div>}
    {notice&&<div role="status" className="mb-5 flex items-center gap-2 rounded-xl border border-teal-500/20 bg-teal-500/10 p-3 text-sm text-teal-200"><CheckCircle2 size={17}/>{notice}</div>}
    {selected?<PatientDetails patient={selected} canWriteRecords={identity.profile.role!=="receptionist"}
      initialTab={tab} onUpdate={updated=>{setSelected(updated);void load(search);}}/>:<>
      {showNew&&<form onSubmit={create} className={cardClass+" mb-6 p-5 sm:p-6"}>
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Registrar paciente</h2>
          <button aria-label="Cerrar formulario" type="button" onClick={()=>setShowNew(false)} className="text-slate-400 hover:text-white"><X size={19}/></button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {([
            ["first_name","Nombre",true],["last_name","Apellidos",true],
            ["phone","Teléfono",false],["email","Correo electrónico",false],
            ["birth_date","Fecha de nacimiento",false],
          ] as const).map(([key,label,required])=><label key={key} className={labelClass}>
            <span>{label}</span>
            <input required={required} type={key==="birth_date"?"date":key==="email"?"email":key==="phone"?"tel":"text"}
              maxLength={key==="phone"?35:150} value={form[key]}
              onChange={e=>setForm({...form,[key]:e.target.value})} className={inputClass}/>
          </label>)}
        </div>
        <div className="mt-5 flex flex-wrap gap-3">
          <button disabled={saving} className={primaryButton} type="submit"><Save size={17}/>{saving?"Guardando…":"Guardar paciente"}</button>
          <button type="button" onClick={()=>setShowNew(false)} className={secondaryButton}>Cancelar</button>
        </div>
      </form>}
      <div className={cardClass+" p-5 sm:p-6"}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Directorio <span className="ml-1 text-sm font-normal text-slate-500">({patients.length})</span></h2>
          <div className="relative w-full sm:w-80">
            <Search size={17} className="pointer-events-none absolute left-3.5 top-3.5 text-slate-500"/>
            <input type="search" aria-label="Buscar paciente" placeholder="Buscar por nombre o correo…"
              value={search} onChange={e=>setSearch(e.target.value)} className={inputClass+" pl-10"}/>
          </div>
        </div>
        {loading?<p className="py-12 text-center text-sm text-slate-400">Buscando pacientes…</p>:
          patients.length?<div className="mt-5 divide-y divide-white/[0.06]">
            {patients.map(patient=><button type="button" onClick={()=>open(patient)} key={patient.id}
              className="flex w-full items-center gap-4 rounded-lg px-2 py-3.5 text-left transition hover:bg-white/[0.035]">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-500/10 text-teal-300"><UserRound size={20}/></div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-white">{patientName(patient)}</p>
                <p className="mt-0.5 truncate text-xs text-slate-500">{patient.phone||patient.email||"Sin datos de contacto"}</p>
              </div><ChevronRight size={17} className="text-slate-600"/>
            </button>)}
          </div>:<div className="mt-5"><EmptyState title={search?"Sin coincidencias":"No hay pacientes registrados"}
            description={search?"Prueba con otro nombre o correo.":"Crea tu primer paciente para abrir su expediente y programar consultas."}>
              {!search&&<button type="button" className={primaryButton} onClick={()=>setShowNew(true)}><Plus size={16}/> Registrar paciente</button>}
            </EmptyState></div>}
      </div>
    </>}
  </div>;
}

export function PatientDetails({patient,canWriteRecords,initialTab,onUpdate}:{
  patient:Patient;canWriteRecords:boolean;initialTab?:PatientTab;onUpdate?:(patient:Patient)=>void;
}) {
  const {allowed}=usePortal();
  const uploadAllowed=allowed("files.upload");
  const [tab,setTab]=useState<PatientTab>(initialTab||"historial");
  const [records,setRecords]=useState<MedicalRecord[]>([]);
  const [prescriptions,setPrescriptions]=useState<Prescription[]>([]);
  const [attachments,setAttachments]=useState<Attachment[]>([]);
  const [editing,setEditing]=useState(false);
  const [editForm,setEditForm]=useState<PatientForm>({
    first_name:patient.first_name,last_name:patient.last_name,
    phone:patient.phone||"",email:patient.email||"",birth_date:patient.birth_date?.slice(0,10)||"",
  });
  const [diagnosis,setDiagnosis]=useState("");
  const [notes,setNotes]=useState("");
  const [medicine,setMedicine]=useState<Medication[]>([]);
  const [rxMedicine,setRxMedicine]=useState<Medication[]>([blankMedicine()]);
  const [newNote,setNewNote]=useState(false);
  const [newRx,setNewRx]=useState(false);
  const [uploading,setUploading]=useState(false);
  const [saving,setSaving]=useState(false);
  const [busy,setBusy]=useState(true);
  const [error,setError]=useState("");
  const [success,setSuccess]=useState("");
  const loadDetails=useCallback(async()=>{
    if(!canWriteRecords){setBusy(false);return;}
    const [clinical,rx,files]=await Promise.all([
      api<MedicalRecord[]>("/api/nerve/records?patient_id="+encodeURIComponent(patient.id)),
      api<Prescription[]>("/api/nerve/prescriptions?patient_id="+encodeURIComponent(patient.id)),
      api<Attachment[]>("/api/nerve/attachments?patient_id="+encodeURIComponent(patient.id)),
    ]);
    setRecords(clinical);setPrescriptions(rx);setAttachments(files);
  },[patient.id,canWriteRecords]);
  useEffect(()=>{
    setBusy(true);
    loadDetails().catch(e=>setError(e instanceof Error?e.message:"Error al cargar expediente"))
      .finally(()=>setBusy(false));
  },[loadDetails]);
  const saveEdit=async(e:FormEvent)=>{
    e.preventDefault();setSaving(true);setError("");setSuccess("");
    try {
      const updated=await api<Patient>("/api/nerve/patients/"+encodeURIComponent(patient.id),{
        method:"PATCH",body:bodyJson({...editForm,email:editForm.email||null,
          phone:editForm.phone||null,birth_date:editForm.birth_date||null}),
      });
      onUpdate?.(updated);setEditing(false);setSuccess("Datos actualizados.");
    }catch(e){setError(e instanceof Error?e.message:"No se pudo actualizar");}
    finally{setSaving(false);}
  };
  const saveNote=async(e:FormEvent)=>{
    e.preventDefault();setSaving(true);setError("");setSuccess("");
    try{
      const meds=medicine.filter(x=>x.medication.trim()||x.dosage.trim());
      if(meds.some(x=>!x.medication.trim()||!x.dosage.trim()))
        throw Error("Cada medicamento necesita nombre y dosis.");
      await api<MedicalRecord>("/api/nerve/records",{
        method:"POST",body:bodyJson({patient_id:patient.id,diagnosis,clinical_notes:notes,
          ...(meds.length?{prescription_details:meds}:{})}),
      });
      setDiagnosis("");setNotes("");setMedicine([]);setNewNote(false);
      await loadDetails();setSuccess("Nota clínica guardada en el expediente.");
    }catch(e){setError(e instanceof Error?e.message:"No se pudo guardar la nota");}
    finally{setSaving(false);}
  };
  const saveRx=async(e:FormEvent)=>{
    e.preventDefault();setSaving(true);setError("");setSuccess("");
    try{
      await api<Prescription>("/api/nerve/prescriptions",{
        method:"POST",body:bodyJson({patient_id:patient.id,
          details:{medications:rxMedicine}}),
      });
      setNewRx(false);setRxMedicine([blankMedicine()]);
      await loadDetails();setSuccess("Receta registrada correctamente.");
    }catch(e){setError(e instanceof Error?e.message:"No se pudo crear la receta");}
    finally{setSaving(false);}
  };
  const upload=async(e:FormEvent<HTMLFormElement>)=>{
    e.preventDefault();setUploading(true);setError("");setSuccess("");
    try {
      const formElement=e.currentTarget;
      const form=new FormData(formElement);
      form.set("patient_id",patient.id);
      await api<Attachment>("/api/nerve/attachments",{method:"POST",body:form});
      await loadDetails();setSuccess("Archivo agregado al expediente.");
      formElement.reset();
    }catch(e){setError(e instanceof Error?e.message:"No se pudo adjuntar archivo");}
    finally{setUploading(false);}
  };
  return <div className="space-y-5">
    <div className={cardClass+" p-5 sm:p-6"}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-500/10 text-teal-300"><UserRound size={27}/></div>
          <div><h2 className="text-xl font-bold">{patientName(patient)}</h2><p className="mt-1 text-xs text-slate-500">Paciente desde {prettyDate(patient.created_at)}</p></div>
        </div>
        <button type="button" onClick={()=>setEditing(!editing)} className={secondaryButton}>
          {editing?<X size={16}/>:<Pencil size={16}/>} {editing?"Cancelar":"Editar datos"}
        </button>
      </div>
      {editing?<form onSubmit={saveEdit} className="mt-6 grid gap-4 border-t border-white/[0.06] pt-6 sm:grid-cols-2">
        {(["first_name","last_name","phone","email","birth_date"] as const).map(key=>
          <label key={key} className={labelClass}><span>{({first_name:"Nombre",last_name:"Apellidos",phone:"Teléfono",email:"Correo electrónico",birth_date:"Fecha de nacimiento"})[key]}</span>
            <input required={key==="first_name"||key==="last_name"} value={editForm[key]}
              type={key==="birth_date"?"date":key==="email"?"email":"text"} className={inputClass}
              onChange={e=>setEditForm({...editForm,[key]:e.target.value})}/>
          </label>)}
        <div className="sm:col-span-2"><button disabled={saving} type="submit" className={primaryButton}><Save size={16}/> Guardar cambios</button></div>
      </form>:<div className="mt-5 flex flex-wrap gap-x-8 gap-y-3 border-t border-white/[0.06] pt-5 text-sm text-slate-400">
        <span className="inline-flex items-center gap-2"><Phone size={15}/>{patient.phone||"Sin teléfono"}</span>
        <span className="inline-flex items-center gap-2"><Mail size={15}/>{patient.email||"Sin correo"}</span>
        <span className="inline-flex items-center gap-2"><CalendarDays size={15}/>{patient.birth_date?prettyDate(patient.birth_date+"T12:00:00"):"Sin fecha de nacimiento"}</span>
      </div>}
    </div>
    {error&&<ErrorNotice message={error}/>}
    {success&&<p role="status" className="rounded-xl border border-teal-500/25 bg-teal-500/10 p-3 text-sm text-teal-200">{success}</p>}
    {!canWriteRecords?<div className={cardClass+" p-6 text-sm text-slate-400"}>La recepción puede actualizar los datos de contacto; solo personal médico autorizado accede a notas clínicas y recetas.</div>:<>
      <div className="flex flex-wrap gap-2 border-b border-white/[0.07] pb-3">
        {([
          ["historial","Notas clínicas",ClipboardList],
          ["recetas","Recetas",Pill],
          ["archivos","Archivos",Paperclip],
        ] as const).map(([id,label,Icon])=><button key={id} type="button" onClick={()=>{setTab(id);setError("");setSuccess("");}}
          className={"inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition "+(tab===id?"bg-teal-500/15 text-teal-200":"text-slate-400 hover:bg-white/5 hover:text-white")}>
          <Icon size={17}/>{label}</button>)}
      </div>
      {busy?<p className="p-8 text-center text-sm text-slate-400">Cargando información clínica…</p>:
      tab==="historial"?<section className={cardClass+" p-5 sm:p-6"}>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div><h3 className="text-lg font-semibold">Historial clínico</h3><p className="mt-1 text-xs text-slate-500">{records.length} notas registradas</p></div>
          <button className={primaryButton} type="button" onClick={()=>setNewNote(!newNote)}><Plus size={16}/> Nueva nota</button>
        </div>
        {newNote&&<form onSubmit={saveNote} className="mb-6 space-y-4 rounded-2xl border border-teal-500/20 bg-[#0c1829] p-5">
          <h4 className="font-semibold">Registrar atención</h4>
          <label className={labelClass}><span>Diagnóstico / motivo de consulta</span>
            <input className={inputClass} value={diagnosis} onChange={e=>setDiagnosis(e.target.value)} maxLength={1500}/></label>
          <label className={labelClass}><span>Notas clínicas *</span>
            <textarea required rows={6} value={notes} onChange={e=>setNotes(e.target.value)}
              placeholder="Antecedentes, síntomas, exploración, evolución, indicaciones…" className={inputClass}/></label>
          <p className="text-xs text-slate-400">Puedes agregar medicamentos y se guardarán junto con la nota en una sola operación.</p>
          <MedicationFields value={medicine} onChange={setMedicine}/>
          <div className="flex flex-wrap gap-3"><button disabled={saving} type="submit" className={primaryButton}>
            <Save size={16}/>{saving?"Guardando…":"Guardar nota clínica"}</button>
            <button type="button" onClick={()=>setNewNote(false)} className={secondaryButton}>Cancelar</button></div>
        </form>}
        {records.length?<div className="space-y-3">{records.map(record=><article key={record.id}
          className="rounded-xl border border-white/[0.07] bg-[#0b1627] p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold text-slate-100">{record.diagnosis||"Nota de evolución"}</p>
            <time className="text-xs text-slate-500">{prettyDateTime(record.created_at)}</time>
          </div>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-300">{record.clinical_notes}</p>
          {record.treatment&&<p className="mt-3 text-sm text-slate-400">{record.treatment}</p>}
        </article>)}</div>:<EmptyState title="Aún no hay notas clínicas"
          description="Cuando atiendas a este paciente, sus notas se conservarán aquí."/>}
      </section>:
      tab==="recetas"?<section className={cardClass+" p-5 sm:p-6"}>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div><h3 className="text-lg font-semibold">Recetas registradas</h3><p className="mt-1 text-xs text-slate-500">Indicaciones y medicamentos por fecha</p></div>
          <button type="button" onClick={()=>setNewRx(!newRx)} className={primaryButton}><Plus size={16}/> Nueva receta</button>
        </div>
        {newRx&&<form onSubmit={saveRx} className="mb-6 space-y-4 rounded-xl border border-teal-500/20 bg-[#0c1829] p-5">
          <MedicationFields value={rxMedicine} onChange={setRxMedicine} minimum={1}/>
          <button type="submit" disabled={saving} className={primaryButton}><Save size={16}/>{saving?"Guardando…":"Guardar receta"}</button>
        </form>}
        {prescriptions.length?<div className="space-y-3">{prescriptions.map(rx=><article key={rx.id}
          className="rounded-xl border border-white/[0.07] bg-[#0b1627] p-4">
          <div className="mb-3 flex items-center justify-between gap-3"><strong className="text-sm">Receta médica</strong>
            <time className="text-xs text-slate-500">{prettyDateTime(rx.created_at)}</time></div>
          <div className="space-y-2">{(rx.details?.medications||[]).map((m,i)=>
            <div key={i} className="rounded-lg bg-white/[0.025] px-3 py-2 text-sm">
              <p className="font-semibold text-white">{m.medication} <span className="font-normal text-slate-400">· {m.dosage}</span></p>
              {m.instructions&&<p className="mt-1 text-xs text-slate-400">{m.instructions}</p>}
            </div>)}</div>
        </article>)}</div>:<EmptyState title="Sin recetas" description="Las recetas guardadas aparecerán aquí."/>}
      </section>:<section className={cardClass+" p-5 sm:p-6"}>
        <h3 className="mb-2 text-lg font-semibold">Archivos clínicos</h3>
        <p className="mb-5 text-xs text-slate-500">Adjunta imágenes o documentos relacionados con la atención. Solo personal autorizado podrá consultarlos.</p>
        {uploadAllowed?<form onSubmit={upload} className="mb-6 grid gap-3 rounded-xl border border-white/[0.07] bg-[#0b1627] p-4">
          <label className={labelClass}><span>Seleccionar archivo</span>
            <input type="file" name="file" required accept="image/jpeg,image/png,image/webp,application/pdf"
              className={inputClass+" file:mr-4 file:rounded-lg file:border-0 file:bg-teal-600/15 file:px-3 file:py-1 file:text-teal-200"}/></label>
          <label className={labelClass}><span>Descripción (opcional)</span>
            <input name="description" maxLength={500} placeholder="Estudio, resultado o referencia" className={inputClass}/></label>
          <button type="submit" disabled={uploading} className={primaryButton+" w-fit"}><Upload size={16}/>{uploading?"Subiendo…":"Adjuntar archivo"}</button>
        </form>:<p className="mb-5 rounded-xl border border-teal-500/20 bg-teal-500/5 p-4 text-sm text-slate-300">
          Puedes consultar archivos anteriores. Para subir nuevos documentos, activa Profesional o Clínica.
        </p>}
        {attachments.length?<div className="divide-y divide-white/[0.06]">{attachments.map(f=>
          <a key={f.id} target="_blank" rel="noopener noreferrer" href={f.url}
            className="flex items-center gap-3 py-3 text-sm hover:text-teal-200">
            <Paperclip size={17} className="text-teal-300"/><span className="flex-1">
              <strong className="block">{f.file_name}</strong><span className="text-xs text-slate-500">{f.description||prettyDate(f.created_at)}</span>
            </span><ArrowRight size={16}/></a>)}</div>:
          <EmptyState title="No hay archivos adjuntos" description="Agrega estudios, fotografías o documentos relacionados con el paciente."/>}
      </section>}
    </>}
  </div>;
}

export function MedicationFields({value,onChange,minimum=0}:{
  value:Medication[];onChange:(items:Medication[])=>void;minimum?:number;
}) {
  return <div className="space-y-3">
    {value.map((m,i)=><div className="rounded-xl border border-white/[0.08] bg-[#0b1627] p-4" key={i}>
      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm font-semibold">Medicamento {i+1}</p>
        {value.length>minimum&&<button type="button" aria-label="Quitar medicamento" onClick={()=>onChange(value.filter((_,index)=>index!==i))} className="text-slate-500 hover:text-red-300"><X size={17}/></button>}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {(["medication","dosage","instructions"] as const).map(key=><label key={key} className={labelClass}>
          <span>{({medication:"Medicamento",dosage:"Dosis",instructions:"Indicaciones"})[key]}</span>
          <input className={inputClass} required={key!=="instructions"} maxLength={key==="instructions"?1000:200} value={m[key]}
            onChange={e=>onChange(value.map((item,index)=>index===i?{...item,[key]:e.target.value}:item))}/>
        </label>)}
      </div>
    </div>)}
    {value.length<30&&<button type="button" className={secondaryButton} onClick={()=>onChange([...value,blankMedicine()])}>
      <Plus size={15}/> Añadir medicamento</button>}
  </div>;
}

export function RecordsDirectory({mode}:{mode:"expedientes"|"recetas"}) {
  const [patients,setPatients]=useState<Patient[]>([]);
  const [records,setRecords]=useState<MedicalRecord[]>([]);
  const [selected,setSelected]=useState("");
  const {identity}=usePortal();
  const [loading,setLoading]=useState(()=>identity.profile.role!=="receptionist");
  const [error,setError]=useState("");
  useEffect(()=>{
    if(identity.profile.role==="receptionist")return;
    Promise.all([
      api<Patient[]>("/api/nerve/patients?limit=250"),
      api<MedicalRecord[]>("/api/nerve/records"),
    ]).then(([p,r])=>{setPatients(p);setRecords(r);})
      .catch(e=>setError(e instanceof Error?e.message:"Error al consultar historial"))
      .finally(()=>setLoading(false));
  },[identity.profile.role]);
  return <div>
    <SectionHeader eyebrow="Atención médica" title={mode==="expedientes"?"Expedientes clínicos":"Recetas médicas"}
      description={mode==="expedientes"?"Consulta notas de evolución y abre el historial del paciente.":"Selecciona un paciente para consultar o registrar sus recetas."}
      action={<Link href={navURL("pacientes")} className={primaryButton}><Plus size={16}/> Ir a pacientes</Link>}/>
    {error&&<ErrorNotice message={error}/>}
    {identity.profile.role==="receptionist"?<ErrorNotice message="Las notas clínicas y recetas están reservadas a personal médico autorizado."/>:
      <div className={cardClass+" p-5 sm:p-6"}>
        <label className={labelClass}><span>Filtrar por paciente</span>
          <select className={inputClass+" mt-2 sm:max-w-sm"} value={selected} onChange={e=>setSelected(e.target.value)}>
            <option value="">Todos los pacientes</option>
            {patients.map(p=><option value={p.id} key={p.id}>{patientName(p)}</option>)}
          </select></label>
        {loading?<p className="py-9 text-sm text-slate-400">Cargando información…</p>:
        mode==="expedientes"?
          <div className="mt-5 space-y-3">
            {records.filter(r=>!selected||r.patient_id===selected).map(r=>{
              const patient=patients.find(p=>p.id===r.patient_id);
              return <Link key={r.id} href={navURL("pacientes")+"?paciente="+encodeURIComponent(r.patient_id)}
                className="block rounded-xl border border-white/[0.07] bg-[#0b1627] p-4 transition hover:border-teal-500/30">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-white">{patient?patientName(patient):"Paciente"}</span>
                  <span className="text-xs text-slate-500">{prettyDateTime(r.created_at)}</span>
                </div>
                <p className="mt-2 text-sm font-medium text-teal-200">{r.diagnosis||"Nota clínica"}</p>
                <p className="mt-1 line-clamp-2 whitespace-pre-wrap text-xs text-slate-400">{r.clinical_notes}</p>
              </Link>;
            })}
            {!records.filter(r=>!selected||r.patient_id===selected).length&&
              <EmptyState title="Sin notas clínicas" description="Abre un paciente y registra su primera atención."/>}
          </div>:
          <div className="mt-5 space-y-3">
            {patients.filter(p=>!selected||p.id===selected).map(p=><Link key={p.id}
              href={navURL("pacientes")+"?paciente="+encodeURIComponent(p.id)+"&tab=recetas"}
              className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-[#0b1627] p-4 hover:border-teal-500/30">
              <Pill size={20} className="text-teal-300"/><span className="flex-1 text-sm font-semibold">{patientName(p)}</span>
              <span className="text-xs text-slate-400">Consultar recetas</span><ChevronRight size={16}/>
            </Link>)}
            {!patients.length&&<EmptyState title="Sin pacientes" description="Registra un paciente para crear su primera receta."/>}
          </div>}
      </div>}
  </div>;
}
