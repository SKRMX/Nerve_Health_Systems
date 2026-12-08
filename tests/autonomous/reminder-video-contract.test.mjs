import assert from "node:assert/strict";
import { test } from "node:test";
import { createRequire } from "node:module";
import { createContext, Script } from "node:vm";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const read = path => readFileSync(resolve(process.cwd(),path),"utf8");
const route = read("src/app/api/nerve/jobs/reminders/route.ts");
const migration = read("db/migrations/009_autonomous_reminder_dispatches.sql");
const bookingForm = read("src/app/api/nerve/public/booking-page/route.ts");
const bookingRoute = read("src/app/api/nerve/public/book/route.ts");
const compiled = ts.transpileModule(route,{compilerOptions:{
  module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,
}}).outputText;

function harness({secret="a".repeat(36), enabled=false, eligible=[], claim=true, emailSuccess=true}={}) {
  let emails=0, writes=0;
  const pool={query:async(sql,args)=>{
    if(sql.includes("FROM public.appointments a"))return {rows:eligible,rowCount:eligible.length};
    if(sql.includes("INSERT INTO nerve.reminder_dispatches")) {writes++;return {rowCount:claim?1:0};}
    if(sql.includes("UPDATE nerve.reminder_dispatches")){writes++;return {rowCount:1};}
    throw Error("Unexpected SQL: "+sql);
  }};
  const module={exports:{}};
  const env={NERVE_AUTONOMOUS_CRON_SECRET:secret,
    NERVE_AUTONOMOUS_REMINDERS_ENABLED:enabled?"true":"false",
    RESEND_API_KEY:"test_mock_key"};
  const ctx=createContext({
    module,exports:module.exports,process:{env},Buffer,URL,console,
    require:(name)=>{
      if(name==="node:crypto")return require("node:crypto");
      if(name==="next/server")return {NextResponse:{json:(data,opts={})=>({data,status:opts.status??200})}};
      if(name==="@/lib/autonomous/db")return {getPool:()=>pool};
      if(name==="@/lib/notifications/email")return {sendEmail:async()=>{emails++;return {success:emailSuccess};}};
      if(name==="@/lib/notifications/templates")return {emailReminder:()=>({subject:"Recordatorio",html:"Mensaje seguro"})};
      throw Error("Unexpected module "+name);
    },
  });
  new Script(compiled).runInContext(ctx);
  const post=(path,token=secret)=>module.exports.POST(new Request("https://test.invalid"+path,{
    method:"POST",headers:{authorization:"Bearer "+token},
  }));
  return {post,stats:()=>({emails,writes})};
}
test("reminders require strong cron auth, fail closed and never leak contacts",async()=>{
  const h=harness();
  assert.equal((await h.post("/api/nerve/jobs/reminders","wrong")).status,401);
  assert.equal((await h.post("/api/nerve/jobs/reminders")).status,503);
  assert.deepEqual(h.stats(),{emails:0,writes:0});
});
test("dry-run counts eligible appointments without side effects",async()=>{
  const h=harness({eligible:[{id:"example"}]});
  const result=await h.post("/api/nerve/jobs/reminders?dry_run=1");
  assert.equal(result.status,200);
  assert.equal(result.data.eligible,1);
  assert.equal(result.data.dry_run,true);
  assert.deepEqual(h.stats(),{emails:0,writes:0});
});
test("deduplication claims before send and cannot send twice",async()=>{
  const booking={id:"a",clinic_id:"b",start_time:new Date(Date.now()+24*3600000),
    offset_hours:24,patient_name:"Test Patient",email:"sandbox@example.invalid",
    doctor_name:"Doctor Prueba",clinic_name:"Consultorio",timezone:"America/Mexico_City",
    appointment_type:"presencial",teleconsulta_url:null};
  const h=harness({enabled:true,eligible:[booking]});
  const result=await h.post("/api/nerve/jobs/reminders");
  assert.equal(result.data.sent,1);
  assert.deepEqual(h.stats(),{emails:1,writes:2});
  const already=harness({enabled:true,eligible:[booking],claim:false});
  assert.equal((await already.post("/api/nerve/jobs/reminders")).data.alreadyClaimed,1);
  assert.deepEqual(already.stats(),{emails:0,writes:1});
});
test("premium + explicit patient consent required, and all existing bookings default opt-out",()=>{
  assert.match(migration,/reminder_consent boolean NOT NULL DEFAULT false/);
  assert.match(migration,/PRIMARY KEY \(appointment_id,offset_hours,channel\)/);
  for (const text of ["a.reminder_consent=true","rc.subscription_status='active'",
    "rc.period_end>now()","rc.entitlement_key IN ('nerve_solo','nerve_clinic')",
    "d.email_reminders_enabled=true"]) assert.ok(route.includes(text));
  assert.match(bookingForm,/name=\\\"reminder_consent\\\"/);
  assert.match(bookingRoute,/reminder_consent,?\)/);
  assert.match(bookingRoute,/const reminderConsent=input.reminder_consent===true/);
});
test("video room links are random and require reviewed HTTPS origin",()=>{
  const video=read("src/lib/autonomous/video.ts");
  assert.match(video,/randomBytes\(24\)/);
  assert.match(video,/url.protocol !== "https:"/);
  assert.match(video,/NERVE_VIDEO_BASE_URL/);
  const appointments=read("src/app/api/nerve/appointments/route.ts");
  assert.match(appointments,/requirePlanFeature\(actor, "video.consultation"\)/);
  assert.match(appointments,/NERVE_VIDEO_ENABLED/);
});

test("video function creates different opaque HTTPS URLs and rejects unsafe providers",()=>{
  const source=read("src/lib/autonomous/video.ts");
  const compiled=ts.transpileModule(source,{compilerOptions:{
    module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,
  }}).outputText;
  function create(base){
    const module={exports:{}};
    new Script(compiled).runInContext(createContext({
      module,exports:module.exports,URL,process:{env:{NERVE_VIDEO_BASE_URL:base}},
      require:name=>name==="server-only"?{}:name==="node:crypto"?require("node:crypto"):(()=>{throw Error(name)})(),
    }));
    return module.exports.createVideoRoom();
  }
  const one=create("https://video.example.invalid/rooms"),two=create("https://video.example.invalid/rooms");
  assert.match(one,/^https:\/\/video\.example\.invalid\/rooms\/NERVE-[a-f0-9]{48}$/);
  assert.notEqual(one,two);
  assert.throws(()=>create("http://video.example.invalid"));
  assert.throws(()=>create("https://bad:pass@video.example.invalid"));
  assert.throws(()=>create("https://video.example.invalid/?insecure=1"));
});

test("internal appointments only opt into premium reminders with verified consent",()=>{
  const source=read("src/app/api/nerve/appointments/route.ts");
  const ui=read("src/components/autonomous/agenda.tsx");
  assert.match(source,/body.reminder_consent === true/);
  assert.match(source,/if \(reminderConsent\) await requirePlanFeature\(actor, "reminders.automated"\)/);
  assert.match(source,/reminder_consent\) /);
  assert.match(ui,/El paciente aceptó recibir recordatorios por correo/);
  assert.match(ui,/reminder_consent:reminderConsent/);
  assert.match(ui,/setReminderConsent\(false\)/);
});
