import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {randomUUID} from "node:crypto";
import ts from "typescript";
import next from "next/server.js";
import * as attribution from "../src/lib/blog-click.ts";
import {reportRows,canReadBlog} from "../src/lib/blog-report.ts";
import {destination} from "../src/lib/destination.ts";
import inventory from "../src/lib/blog-articles.json" with {type:"json"};

const slug=inventory[0].slug;
const origin="https://app.pettranslator.ai";
const headers={"sec-fetch-mode":"navigate","sec-fetch-site":"same-site","sec-fetch-dest":"document"};
const account={id:randomUUID(),created_at:new Date().toISOString(),email_confirmed_at:new Date().toISOString()};
function load(path,extras){
  const src=readFileSync(new URL("../src/"+path+".ts",import.meta.url),"utf8");
  const js=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const api={};
  const modules={"next/server":next,"@/lib/blog-click":attribution,"@/lib/blog-articles.json":{default:inventory},...extras};
  new Function("exports","require",js)(api,key=>modules[key]);
  return api;
}

test("only a known same-site sticky navigation issues the latest private cookie",async()=>{
  const ids=[];
  const db={from:()=>({insert(){return this},select(){return this},abortSignal(){return this},single(){
    ids.push(randomUUID());return {data:{id:ids.at(-1)}};}})};
  const {GET}=load("app/api/blog-click/route",{"@/lib/supabase/server":{createServiceClient:()=>db}});
  const visit=(article,more={})=>GET(new next.NextRequest(origin+"/api/blog-click?article="+article,{headers:{...headers,...more}}));
  for(const extra of [{"sec-gpc":"1"},{dnt:"1"},{purpose:"prefetch"},{"sec-fetch-site":"cross-site"},{"user-agent":"Googlebot"}]){
    assert.equal((await visit(slug,extra)).headers.get("location"),origin+"/analyze");
  }
  await visit("invalid");
  assert.equal(ids.length,0);
  for(const a of inventory.slice(0,2)){
    const result=await visit(a.slug);
    const cookie=result.cookies.get(attribution.CLICK_COOKIE);
    assert.equal(cookie.value,ids.at(-1));
    assert.equal(cookie.maxAge,2592000);
    assert.ok(cookie.httpOnly && cookie.secure);
    assert.equal(result.status,303);
  }
  assert.equal(new Set(ids).size,2);
});

test("verified signup claims the last click only within the pre-creation window",async()=>{
  const click=randomUUID(),calls=[];
  const db={from(){return this},update(v){calls.push(v);return this},eq(k,v){calls.push(v);return this},is(k,v){calls.push([k,v]);return this},
    gte(k,v){calls.push(v);return this},lte(k,v){calls.push(v);return this},abortSignal(){return {error:null}}};
  const {refreshSession}=load("lib/supabase/proxy",{"./server":{createServiceClient:()=>db},
    "@supabase/ssr":{createServerClient:()=>({auth:{getUser:()=>({data:{user:account}})}})}});
  const req=new next.NextRequest(origin+"/dashboard",{headers:{cookie:attribution.CLICK_COOKIE+"="+click}});
  const response=await refreshSession(req);
  assert.deepEqual(calls,[{user_id:account.id,signup_at:account.created_at},click,["signup_at",null],
    new Date(Date.parse(account.created_at)-2592000000).toISOString(),account.created_at]);
  assert.equal(response.cookies.get(attribution.CLICK_COOKIE).value,"");
  assert.equal(attribution.signupWindow({...account,email_confirmed_at:null},click),null);
  assert.equal(attribution.signupWindow({...account,created_at:"2021-01-01"},click),null);
});

test("private owner gate rejects visitors and ordinary verified users; windows keep zero rows",()=>{
  assert.equal(canReadBlog(null),false);
  assert.equal(canReadBlog(account),false);
  assert.equal(destination("/dashboard/blog-conversions"),"/dashboard/blog-conversions");
  const a={article_slug:slug,variant:"a",views:4,clicked_views:2,clicks:5,signups:2,analyzed:1,checkouts:2,abandoned:1,paid:1};
  const b={...a,variant:"b",views:6,paid:0};
  const all=reportRows(inventory,[a,b]);
  assert.equal(all[0].paid,1);
  assert.equal(all[0].views,10);
  assert.equal(all[0].clicked_views,4);
  assert.equal(all[0].clicks,10);
  assert.equal(all[0].a.paid,1);
  assert.equal(all[0].b.paid,0);
  assert.equal(all[1].clicks,0);
  assert.equal(all.length,new Set(inventory.map(r=>r.slug)).size);
});

test("article views require the blog origin, a known article, UUID, valid arm and no opt-out",async()=>{
  const writes=[];
  const db={from:()=>({upsert(r,options){writes.push([r,options]);return this},abortSignal:()=>({})})};
  const {POST}=load("app/api/blog-view/route",{"@/lib/supabase/server":{createServiceClient:()=>db}});
  const view=randomUUID();
  const send=(params={},more={})=>POST(new next.NextRequest(origin+"/api/blog-view?"+new URLSearchParams({article:slug,view,variant:"b",...params}),
    {method:"POST",headers:{origin:"https://pettranslator.ai",...more}}));
  for(const extra of [{origin:"null"},{dnt:"1"},{"sec-gpc":"1"},{"user-agent":"Googlebot"}]) await send({},extra);
  for(const params of [{variant:"c"},{view:"123"},{article:"fake"}]) await send(params);
  assert.equal(writes.length,0);
  assert.equal((await send()).status,204);
  assert.deepEqual(writes,[[{id:view,article_slug:slug,variant:"b"},{onConflict:"id",ignoreDuplicates:true}]]);
});
