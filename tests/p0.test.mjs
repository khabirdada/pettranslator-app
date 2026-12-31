import test from "node:test";
import assert from "node:assert/strict";
import { allowanceWindow } from "../src/lib/allowance.ts";
import { reviewedResult, runGuardrails } from "../src/lib/ai/guardrails.ts";
import ts from "typescript";
import { readFileSync } from "node:fs";
import {NextResponse} from "next/server.js";

test("annual plans reset every month on the UTC billing anniversary",()=>{
  for(const day of [29,30,31]){
    const anchor = "2024-01-"+day+"T10:30:00Z";
    const expiry = "2025-01-"+day+"T10:30:00Z";
    const window = now=>allowanceWindow(anchor,expiry,new Date(now));
    assert.equal(window("2024-02-29T10:29:59Z").start,new Date(anchor).toISOString());
    assert.deepEqual(window("2024-02-29T10:30:00Z"),{start:"2024-02-29T10:30:00.000Z",end:"2024-03-"+day+"T10:30:00.000Z"});
    assert.equal(window("2025-01-01").end,new Date(expiry).toISOString());
  }
  assert.equal(allowanceWindow("2025-01-31","2026-01-31",new Date("2025-02-28")).end,"2025-03-31T00:00:00.000Z");
});
test("actual Stripe monthly dates and missing legacy anchors",()=>{
  assert.equal(allowanceWindow("2025-02-28","2025-03-31",new Date("2025-03-30")).start,"2025-02-28T00:00:00.000Z");
  assert.equal(allowanceWindow(null,null,new Date("2025-12-31")).end,"2026-01-01T00:00:00.000Z");
});
const valid = {result_type:"analysis",species:"dog",observed_markers:["ears","chin","tail","eyes"],
  emotional_state:"alert",confidence_score:95,confidence_rationale:"partial view",translation:"The dog appears alert.",
  action_plan_do:["Pause","Give space"],action_plan_avoid:["Loud noises"],owner_action_plan:"Let the dog move away.",refer_to_professional:false};
test("confidence correction cannot bypass safety checks, including existing reports",()=>{
  assert.equal(reviewedResult(valid,true).confidence_score,85);
  for (const patch of [{action_plan_do:["Use a shock-collar"]},{action_plan_avoid:["prong collar"]},
    {owner_action_plan:"Do an alpha roll"},{notes:"Pack leader"},{translation:"Woof"},{observed_markers:null}]){
    const result = reviewedResult({...valid,...patch});
    assert.equal(result.result_type,"refusal");
    assert.equal(result.owner_action_plan,undefined);
  }
  const older = {...valid,action_plan_do:undefined,action_plan_avoid:undefined};
  assert.equal(runGuardrails(older,true).ok,false);
  assert.equal(runGuardrails(older).ok,true);
  const vet = {result_type:"refusal",refusal_code:"veterinary_referral_required",user_message:"See a vet.",recommended_next_step:"Call now."};
  assert.deepEqual(reviewedResult(vet),vet);
});
test("portal requires an authenticated owner and explicit period-end configuration",async()=>{
  const src=readFileSync(new URL("../src/app/api/billing/portal/route.ts",import.meta.url),"utf8");
  const js=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  let user=null,owner="other",configs=[],sent;
  const db={from(){return this},select(){return this},eq(){return this},maybeSingle(){return {data:{stripe_customer_id:"cus_owner"}}}};
  const stripe={customers:{retrieve:async()=>({id:"cus_owner",metadata:{supabase_user_id:owner}})},billingPortal:{
    configurations:{list:async()=>({data:configs})},sessions:{create:async args=>{sent=args;return {url:"https://billing.stripe.com/example"}}}}};
  const adapters={"next/server":{NextResponse},"@/lib/supabase/server":{createClient:()=>({auth:{getUser:async()=>({data:{user}})}}),createServiceClient:()=>db},"@/lib/stripe":{getStripe:()=>stripe}};
  const api={};
  new Function("exports","require",js)(api,key=>adapters[key]);
  const submit=async(origin="https://app.pettranslator.ai")=>(await api.POST(new Request("https://app.pettranslator.ai/api/billing/portal",{headers:{origin}}))).status;
  assert.equal(await submit(),401);
  user={id:"owner"};
  assert.equal(await submit("https://other.example"),403);
  assert.equal(await submit(),403);
  owner=user.id;
  assert.equal(await submit(),503);
  assert.equal(sent,undefined);
  configs=[{id:"bpc",metadata:{purpose:"pettranslator_billing_v1"},features:{subscription_cancel:{enabled:true,mode:"at_period_end"}}}];
  assert.equal(await submit(),200);
  assert.equal(sent.configuration,"bpc");
  assert.equal(sent.customer,"cus_owner");
});
