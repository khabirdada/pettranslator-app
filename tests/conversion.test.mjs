import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { destination } from "../src/lib/destination.ts";

// Load the production logic with in-memory Stripe and Supabase adapters only.
function load(file, adapters) {
  const src = readFileSync(new URL("../src/lib/"+file+".ts",import.meta.url),"utf8");
  const js = ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const exports = {};
  new Function("exports","require",js)(exports, name=>adapters[name]);
  return exports;
}
test("preserves four plan choices but rejects external redirects",()=>{
  for (const tier of ["premium","pro"]) for (const period of ["monthly","annual"]) {
    assert.equal(destination(destination(null,tier,period)),"/pricing?intent="+tier+"&interval="+period);
  }
  for (const bad of ["//other","/../other","https://example.org","/dashboard?next=other"]) assert.equal(destination(bad),"/dashboard");
});
test("a paid checkout must match the price, currency, user, report, session and attempt",async()=>{
  const order = {user_id:"owner",analysis_id:"one",session_id:"cs",attempt:"attempt",refunded_at:null};
  const db = {from() {
    const filters = {};
    return {update(){return this},eq(k,v){filters[k]=v;return this},is(k,v){return this.eq(k,v)},select(){return this},
      single(){return {error:Object.entries(filters).every(([k,v])=>order[k]===v)?null:new Error("no match")}}};
  }};
  const {fulfillPdf} = load("pdf-order",{"@/lib/supabase/server":{createServiceClient:()=>db}});
  const s = {payment_status:"paid",mode:"payment",currency:"usd",amount_total:321,amount_subtotal:299,
    payment_intent:"pi",id:"cs",client_reference_id:"owner",metadata:{kind:"single_pdf",analysis_id:"one",attempt:"attempt"}};
  assert.equal(await fulfillPdf(s),true);
  assert.equal(await fulfillPdf({...s,payment_status:"unpaid"}),false);
  for(const patch of [{amount_subtotal:199},{currency:"cad"},{mode:"subscription"},{client_reference_id:"other"},{id:"bad"},
    {metadata:{...s.metadata,analysis_id:"other"}},{metadata:{...s.metadata,attempt:"old"}}]) {
    await assert.rejects(fulfillPdf({...s,...patch}));
  }
  order.refunded_at="now";
  await assert.rejects(fulfillPdf(s));
});
