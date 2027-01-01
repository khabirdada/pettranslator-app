import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import ts from "typescript";
import {NextRequest,NextResponse} from "next/server.js";

test("subscription checkout keeps Stripe Tax on and preserves the selected plan", async()=>{
 const source=readFileSync("src/app/api/billing/checkout/route.ts","utf8");
 const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 let owner="owner", existing=null, calls=0;
 const requests=[],attempts=[];
 const db={from(){return this},update(){return this},select(){return this},eq(){return this},throwOnError(){return this},
   maybeSingle(){return {data:{stripe_customer_id:existing}}},abortSignal(){return this},upsert(row){attempts.push(row);return {error:null}}};
 const stripe={customers:{create:()=>({id:"cus1"}),retrieve:()=>({id:"cus1",metadata:{supabase_user_id:owner}})},
   checkout:{sessions:{create(args){requests.push(args);return {id:"cs_test_demo",url:"https://checkout.stripe.com/",created:1800000000,expires_at:1800086400}}}}};
 const dependencies={"next/server":{NextResponse},"@/lib/stripe":{getStripe:()=>stripe,tierToPriceId:()=>"price_demo"},
   "@/lib/supabase/server":{createServiceClient:()=>db,createClient:()=>({auth:{getUser:()=>({data:{user:{id:"owner"}}})}})}};
 const route={};
 new Function("exports","require",js)(route,key=>dependencies[key]);
 const send=()=>route.POST(new NextRequest("https://app.pettranslator.ai/api/billing/checkout",{method:"POST",body:JSON.stringify({tier:"premium",interval:"monthly"})}));
 for (const id of [null,"cus1"]) {
   existing=id;
   assert.equal((await send()).status,200);
   const args=requests[calls++];
   assert.equal(args.customer,"cus1");
   assert.equal(args.customer_update.address,"auto");
   assert.equal(args.automatic_tax.enabled,true);
   assert.match(args.cancel_url,/intent=premium&interval=monthly/);
 }
 owner="other";
 assert.equal((await send()).status,409);
 assert.equal(requests.length,2);
 assert.equal(attempts.length,2);
 assert.equal(attempts[0].session_id,"cs_test_demo");
 assert.equal(attempts[0].user_id,"owner");
});
