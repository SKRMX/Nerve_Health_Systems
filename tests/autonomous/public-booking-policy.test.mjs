import assert from "node:assert/strict";
import { test } from "node:test";
import { createRequire } from "node:module";
import { createContext, Script } from "node:vm";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const require=createRequire(import.meta.url);
const ts=require("typescript");
const compiled=ts.transpileModule(readFileSync(resolve(process.cwd(),"src/lib/autonomous/public-booking-policy.ts"),"utf8"),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},
}).outputText;
const module={exports:{}};
const ctx=createContext({module,exports:module.exports,require:(name)=>{
  if(name==="server-only")return {};
  if(name==="node:crypto")return require("node:crypto");
  throw new Error("Unexpected import: "+name);
}});
new Script(compiled).runInContext(ctx);
const policy=module.exports;
test("public booking policy requires both normalized contact channels",()=>{
  assert.deepEqual({...policy.normalizeBookingIdentity("  PACIENTE@Example.COM  ","+52 (921) 123-4567")},
    {email:"paciente@example.com",phone:"9211234567"});
  assert.equal(policy.normalizeBookingIdentity("A@B.mx","5219211234567").phone,"9211234567");
  assert.throws(()=>policy.normalizeBookingIdentity("","9211234567"));
  assert.throws(()=>policy.normalizeBookingIdentity("test@example.com","123"));
  assert.throws(()=>policy.normalizeBookingIdentity(null,"9211234567"));
});
test("hashes are secret-bound and channel separated without raw PII",()=>{
  const secret="A".repeat(64);
  const email=policy.fingerprintBooking(secret,"email","hello@example.com");
  const phone=policy.fingerprintBooking(secret,"phone","9211234567");
  assert.equal(email.length,64);
  assert.equal(phone.length,64);
  assert.notEqual(email,phone);
  assert.notEqual(email,policy.fingerprintBooking("B".repeat(64),"email","hello@example.com"));
  assert.ok(!email.includes("hello@example.com"));
});
test("two bookings per day limit remains exactly two",()=>{
  assert.equal(policy.PUBLIC_BOOKING_MAX_PER_DAY,2);
  assert.equal(policy.PUBLIC_BOOKING_RATE_MAX,5);
});

const bookingHtml = readFileSync(resolve(process.cwd(), "src/app/api/nerve/public/booking-page/route.ts"), "utf8");
test("public booking form requires the same email and phone channels as the API", () => {
  assert.match(bookingHtml, /Correo electrónico/);
  assert.match(bookingHtml, /name=\\\"email\\\" required/);
  assert.doesNotMatch(bookingHtml, /Correo \(opcional\)/);
});
