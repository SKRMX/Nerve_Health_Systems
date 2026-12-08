import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
const bill=readFileSync("src/components/autonomous/web-checkout.tsx","utf8");
const plan=readFileSync("src/components/autonomous/administration.tsx","utf8");
test("web billing requires explicit production flag and a configured public API key",()=>{
  const backend=readFileSync("src/app/api/nerve/billing/config/route.ts","utf8");
  assert.match(backend,/NERVE_WEB_BILLING_ENABLED === "true"/);
  assert.match(backend,/NERVE_WEB_CONFIG_VERIFIED === "true"/);
  assert.match(backend,/NERVE_REVENUECAT_HMAC_SECRET/);
  assert.match(bill,/if \(!config\?\.enabled/);
  assert.match(bill,/identity.profile.role !== "admin"/);
});
test("web purchase uses verified user id and native shared offering/entitlements",()=>{
  assert.match(bill,/appUserId: userId/);
  assert.match(bill,/getOfferings\(\{ currency: "MXN" \}\)/);
  assert.match(bill,/sdk.getAppUserId\(\) !== userId/);
  assert.match(bill,/await sdk.purchase\(\{/);
  assert.match(bill,/htmlTarget,/);
  assert.match(bill,/brandingAppearanceOverride:/);
  assert.match(bill,/selectedLocale: "es"/);
  assert.match(bill,/await refresh\(\)/);
  assert.match(bill,/\/api\/nerve\/plan/);
  for(const key of ["$rc_custom_nerve_solo_monthly","$rc_custom_nerve_solo_annual","$rc_custom_nerve_clinic_monthly","$rc_custom_nerve_clinic_annual"])assert.ok(bill.includes(key));
});
test("paywall shows annual and monthly cycles without enabling checkout prematurely",()=>{
  assert.match(plan,/const \[period,setPeriod\]=useState<WebPeriod>\("monthly"\)/);
  assert.match(plan,/NerveWebCheckout tier=/);
  assert.match(plan,/\$249 MXN\/mes/);
  assert.match(plan,/\$19,990 MXN\/año/);
});

test("embedded checkout mounts a visible target before starting purchases",()=>{
  assert.ok(bill.includes('flushSync(() => setStage("checkout"))'));
  assert.match(bill,/stage === "checkout" && <div className="relative mt-4/);
  assert.match(bill,/const htmlTarget = checkoutTargetRef.current/);
  assert.match(bill,/htmlTarget,/);
  assert.match(bill,/new MutationObserver/);
  assert.match(bill,/Preparando el formulario de pago seguro/);
});

test("secure payment target has explicit height and visible 2-column contrast",()=>{
  assert.ok(bill.includes('height: "min(78dvh, 850px)"'));
  assert.ok(bill.includes('minHeight: "560px"'));
  assert.ok(bill.includes('"max-w-7xl p-3 sm:p-5"'));
  assert.ok(bill.includes('color_product_info_bg: "#E6F5F2"'));
  assert.ok(bill.includes('color_form_bg: "#101F31"'));
  assert.ok(bill.includes("panel.getBoundingClientRect().height > 200"));
});
