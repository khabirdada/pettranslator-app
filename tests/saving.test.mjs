import test from "node:test";
import assert from "node:assert/strict";
import {ticket,readTicket,lifetime} from "../src/lib/preview.ts";
import {destination} from "../src/lib/destination.ts";
import {readFileSync} from "node:fs";
import ts from "typescript";
import {NextResponse} from "next/server.js";

test("guest transfer expires, is signed and does not contain the photo",()=>{
  const result={output:{result_type:"analysis"},duration_ms:15,model:"test",prompt_version:"test",photo:"private"};
  const token=ticket(result,"test",100);
  const data=readTicket(token,"test",101);
  assert.ok(data.id);
  assert.equal(data.photo,undefined);
  assert.equal(readTicket(token,"test",100+lifetime*1000),null);
  assert.equal(readTicket(token,"test",99),null);
  assert.equal(readTicket(token,"wrong",101),null);
  assert.equal(readTicket("a"+token,"test",101),null);
  assert.equal(destination("/save-preview"),"/save-preview");
});
function load(file,adapters) {
  const src=readFileSync(new URL("../src/app/api/"+file+"/route.ts",import.meta.url),"utf8");
  const js=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const api={};
  new Function("exports","require",js)(api,key=>key==="next/server"?{NextResponse}:adapters[key]);
  return api;
}
test("duplicate transfer cannot attach to another account",async()=>{
  process.env.CRON_SECRET="test";
  const token=ticket({output:{result_type:"analysis"}},"test");
  let user={id:"owner"},stored;
  const db={from:()=>db,insert(row){if(stored)return {error:{code:"23505"}};stored=row;return {}},
    select:()=>db,eq:()=>db,maybeSingle(){return {data:stored.user_id===user.id?stored:null}}};
  const api=load("guest/save",{"@/lib/preview":{readTicket,cookie:"pt_guest_result",lifetime},
    "@/lib/ai/guardrails":{reviewedResult:x=>x},"@/lib/supabase/server":{createClient:()=>({auth:{getUser:()=>({data:{user}})}}),createServiceClient:()=>db}});
  const req={headers:new Headers({origin:"https://app.pettranslator.ai"}),nextUrl:{origin:"https://app.pettranslator.ai"},
    cookies:{get:k=>k.endsWith("0")?{value:token}:undefined},json:async()=>({confirm:true})};
  assert.equal((await api.POST(req)).status,200);
  assert.equal(stored.guest_preview,true);
  assert.equal(stored.storage_path,"");
  assert.equal((await api.POST(req)).status,200);
  user={id:"other"};
  assert.equal((await api.POST(req)).status,409);
  assert.equal(stored.user_id,"owner");
});
test("paid starts require a paid subscription, customer match and positive amount",async()=>{
  process.env.STRIPE_WEBHOOK_SECRET="test";
  const writes=new Set();
  const updates=[];
  let session,type="checkout.session.completed";
  const db={from:table=>({update(row){if(table==="blog_checkout_attempts")updates.push(row.outcome);return this},throwOnError(){},select(){return this},eq(){return this},maybeSingle(){return {data:table==="profiles"&&session.customer==="cus"?{id:"user"}:null}},
    upsert(row){if(table==="subscription_checkouts") writes.add(row.session_id);return {throwOnError(){}}}})};
  const api=load("billing/webhook",{"@/lib/supabase/server":{createServiceClient:()=>db},
    "@/lib/stripe":{getStripe:()=>({webhooks:{constructEvent:()=>({id:"evt",type,data:{object:session}})}})}});
  const good={id:"test",mode:"subscription",payment_status:"paid",currency:"usd",customer:"cus",subscription:"sub",amount_total:499,client_reference_id:"user"};
  const run=async patch=>{session={...good,...patch};return (await api.POST({headers:{get:()=>"sig"},text:async()=>"body"})).status};
  for (const patch of [{payment_status:"unpaid"},{amount_total:0},{currency:"eur"},{subscription:null}]) await run(patch);
  assert.equal(await run({customer:"other"}),500);
  assert.equal(writes.size,0);
  assert.equal(await run({}),200);
  await run({});
  assert.equal(writes.size,1);
  updates.length=0;
  type="checkout.session.expired";
  await run({status:"expired"});
  await run({status:"open",payment_status:"unpaid"});
  await run({status:"expired",payment_status:"unpaid",mode:"payment"});
  assert.deepEqual(updates,[]);
  await run({status:"expired",payment_status:"unpaid"});
  assert.deepEqual(updates,["expired"]);
  type="checkout.session.async_payment_succeeded";
  await run({id:"delayed"});
  assert.deepEqual(updates,["expired","complete"]);
  assert.equal(writes.size,2);
});
